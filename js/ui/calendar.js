// calendar.js: draws the calendar (Day, Week and 2-Week views).
// It reads the same saved tasks as the list, so both always match.

import { getData } from '../store.js';
import { CLASS_COLORS } from '../classes.js';
import { todayStr, addDays, startOfWeek, isWeekend, parseDateStr, friendlyTime } from '../dates.js';
import { openTaskPanel } from './taskPanel.js';

const root = document.getElementById('calendar-view');

// The calendar always opens on today's week
let anchor = todayStr();

const VIEW_DAYS = { day: 1, week: 7, '2week': 14 };

/** The first and last day shown for the current view. */
function visibleRange(view) {
  const start = view === 'day' ? anchor : startOfWeek(anchor);
  return { start, days: VIEW_DAYS[view] };
}

/** Tasks that belong on the calendar: not completed and with a due date. */
function calendarTasks() {
  return getData().tasks.filter((t) => !t.completed && t.dueDate);
}

/** Class color, or a cheerful color picked from the task's id so it never changes. */
export function taskColor(task, classes = getData().classes) {
  const cls = classes.find((c) => c.id === task.classId);
  if (cls) return cls.color;
  let hash = 0;
  for (const ch of task.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const cheerful = CLASS_COLORS.filter((c) => c.name !== 'Gray' && c.name !== 'Brown');
  return cheerful[hash % cheerful.length].value;
}

export function renderCalendar() {
  const { settings } = getData();
  const view = settings.calView;
  const { start, days } = visibleRange(view);
  const today = todayStr();

  // Group tasks by due date for quick lookup
  const byDay = new Map();
  for (const t of calendarTasks()) {
    if (!byDay.has(t.dueDate)) byDay.set(t.dueDate, []);
    byDay.get(t.dueDate).push(t);
  }
  for (const list of byDay.values()) {
    list.sort((a, b) => (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99') || a.title.localeCompare(b.title));
  }

  root.replaceChildren();

  // Header: range label
  const header = document.createElement('div');
  header.className = 'cal-header';
  const label = document.createElement('h2');
  label.className = 'cal-range';
  label.textContent = rangeLabel(start, days);
  header.append(label);
  root.append(header);

  // The grid: one or two rows of 7 days (or a single day)
  const grid = document.createElement('div');
  grid.className = `cal-grid view-${view}`;
  grid.setAttribute('role', 'grid');
  grid.setAttribute('aria-label', label.textContent);

  const rows = view === '2week' ? 2 : 1;
  const perRow = view === 'day' ? 1 : 7;
  for (let r = 0; r < rows; r++) {
    const row = document.createElement('div');
    row.className = 'cal-row';
    row.setAttribute('role', 'row');
    for (let c = 0; c < perRow; c++) {
      const date = addDays(start, r * 7 + c);
      row.append(dayCell(date, byDay.get(date) || [], today, view));
    }
    grid.append(row);
  }
  root.append(grid);
}

function dayCell(date, tasks, today, view) {
  const d = parseDateStr(date);
  const cell = document.createElement('div');
  cell.className = 'cal-day';
  cell.setAttribute('role', 'gridcell');
  cell.dataset.date = date;
  if (isWeekend(date)) cell.classList.add('is-weekend');
  if (date === today) cell.classList.add('is-today');
  if (date < today) cell.classList.add('is-past');

  const head = document.createElement('div');
  head.className = 'cal-day-head';
  const weekday = d.toLocaleDateString(undefined, { weekday: view === 'day' ? 'long' : 'short' });
  const num = d.getDate();
  const month = num === 1 || view === 'day' ? d.toLocaleDateString(undefined, { month: 'short' }) + ' ' : '';
  head.innerHTML = `<span class="cal-weekday"></span><span class="cal-num"></span>`;
  head.firstChild.textContent = weekday;
  head.lastChild.textContent = month + num;
  cell.append(head);

  const list = document.createElement('ul');
  list.className = 'cal-tasks';
  for (const task of tasks) list.append(taskBar(task, today));
  cell.append(list);

  const full = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  cell.setAttribute('aria-label', `${full}${date === today ? ' (today)' : ''}, ${tasks.length} task${tasks.length === 1 ? '' : 's'}`);
  return cell;
}

function taskBar(task, today) {
  const li = document.createElement('li');
  const bar = document.createElement('button');
  bar.className = 'cal-bar';
  bar.style.setProperty('--bar-color', taskColor(task));
  if (task.dueDate < today) bar.classList.add('is-overdue');
  else if (task.dueDate === today) bar.classList.add('is-due-today');

  const title = document.createElement('span');
  title.className = 'cal-bar-title';
  title.textContent = task.title;
  bar.append(title);
  if (task.dueTime) {
    const time = document.createElement('span');
    time.className = 'cal-bar-time';
    time.textContent = friendlyTime(task.dueTime);
    bar.append(time);
  }
  bar.setAttribute('aria-label', `${task.title}${task.dueTime ? ', due ' + friendlyTime(task.dueTime) : ''}. Open details`);
  bar.addEventListener('click', (e) => { e.stopPropagation(); openTaskPanel(task.id); });
  li.append(bar);
  return li;
}

function rangeLabel(start, days) {
  const a = parseDateStr(start);
  if (days === 1) return a.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const b = parseDateStr(addDays(start, days - 1));
  const sameMonth = a.getMonth() === b.getMonth();
  const sameYear = a.getFullYear() === b.getFullYear();
  const left = a.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
  const right = b.toLocaleDateString(undefined, sameMonth ? { day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
  return `${left} – ${right}`;
}
