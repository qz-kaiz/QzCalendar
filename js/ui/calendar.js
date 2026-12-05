// calendar.js: draws the calendar (Day, Week and 2-Week views).
// It reads the same saved tasks as the list, so both always match.

import { getData, update } from '../store.js';
import { applyFilters, isMissing } from '../tasks.js';
import { getActiveView, selectView } from './sidebar.js';
import { CLASS_COLORS } from '../classes.js';
import { todayStr, addDays, startOfWeek, isWeekend, parseDateStr, friendlyTime, dateLimits, inDateRange } from '../dates.js';
import { openTaskPanel } from './taskPanel.js';
import { openDayPanel } from './dayPanel.js';

const root = document.getElementById('calendar-view');

// The calendar always opens on today's week
let anchor = todayStr();

const VIEW_DAYS = { day: 1, week: 7, '2week': 14 };
const VIEW_NAMES = { day: 'Day', week: 'Week', '2week': '2 Weeks' };

// The day that keyboard focus is on (arrow keys move it)
let focusDate = todayStr();

// Which way the next render should slide: 1 = forward (from the right), -1 = back, 0 = no slide
let slideDir = 0;

/** Can the calendar move one period forward (+1) or back (-1) without leaving the allowed dates? */
function canShift(dir) {
  const view = getData().settings.calView;
  const step = VIEW_DAYS[view];
  const next = addDays(anchor, dir * step);
  const start = view === 'day' ? next : startOfWeek(next);
  const end = addDays(start, step - 1);
  const { min, max } = dateLimits();
  return start <= max && end >= min;
}

/** Move forward (+1) or back (-1) by one day, week or two weeks. Returns false at the edge. */
export function shiftPeriod(dir) {
  if (!canShift(dir)) return false;
  const step = VIEW_DAYS[getData().settings.calView];
  anchor = addDays(anchor, dir * step);
  slideDir = dir;
  renderCalendar();
  return true;
}

export function goToToday(focus = false) {
  const before = anchor;
  anchor = todayStr();
  focusDate = anchor;
  slideDir = anchor > before ? 1 : anchor < before ? -1 : 0;
  renderCalendar();
  if (focus) focusCell(focusDate);
}

/** Move keyboard focus by some number of days, changing period if needed. */
function moveFocus(days) {
  const view = getData().settings.calView;
  const { start, days: count } = visibleRange(view);
  const next = addDays(focusDate, days);
  if (!inDateRange(next)) return; // stop at the edge of the allowed dates
  const end = addDays(start, count - 1);
  focusDate = next;
  if (next < start || next > end) {
    anchor = next;
    slideDir = next > end ? 1 : -1;
    renderCalendar();
  }
  focusCell(next);
}

function focusCell(date) {
  root.querySelectorAll('.cal-day').forEach((c) => { c.tabIndex = c.dataset.date === date ? 0 : -1; });
  root.querySelector(`.cal-day[data-date="${date}"]`)?.focus();
}

/** Keyboard controls for the calendar (set up once). */
export function initCalendarKeys() {
  root.addEventListener('keydown', (e) => {
    const cell = e.target.closest('.cal-day');
    if (!cell) return;
    const moves = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in moves) {
      e.preventDefault();
      focusDate = cell.dataset.date;
      const view = getData().settings.calView;
      // In Day view, up/down move one day too
      moveFocus(view === 'day' ? Math.sign(moves[e.key]) : moves[e.key]);
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target === cell && inDateRange(cell.dataset.date)) {
      e.preventDefault();
      openDayPanel(cell.dataset.date);
    } else if (e.key === 'PageDown' || e.key === 'PageUp') {
      e.preventDefault();
      const dir = e.key === 'PageDown' ? 1 : -1;
      if (!shiftPeriod(dir)) return;
      const moved = addDays(focusDate, dir * VIEW_DAYS[getData().settings.calView]);
      const { min, max } = dateLimits();
      focusDate = moved < min ? min : moved > max ? max : moved;
      focusCell(focusDate);
    }
  });
  // Clicking a day also moves the keyboard focus point there
  root.addEventListener('focusin', (e) => {
    const cell = e.target.closest('.cal-day');
    if (cell) focusDate = cell.dataset.date;
  });
}

export function setCalView(view) {
  update((d) => { d.settings.calView = view; }); // the store redraws the calendar
}

/** The first and last day shown for the current view. */
function visibleRange(view) {
  const start = view === 'day' ? anchor : startOfWeek(anchor);
  return { start, days: VIEW_DAYS[view] };
}

/** The class picked in the sidebar (or null for all classes). */
function activeClassId() {
  const view = getActiveView();
  return view.startsWith('class:') ? view.slice(6) : null;
}

/** Tasks that belong on the calendar: not completed, with a due date, and matching the filters. */
function calendarTasks() {
  const { tasks, settings } = getData();
  const classId = activeClassId();
  return applyFilters(tasks, settings).filter((t) => !t.completed && !t.removedAt && t.dueDate && (!classId || t.classId === classId));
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

  // Remember what had keyboard focus, so redrawing doesn't lose your place
  const active = root.contains(document.activeElement) ? document.activeElement : null;
  const hadFocus = active?.classList.contains('cal-day');
  const focusKey = active?.dataset.fk;
  root.replaceChildren();

  // Header: ‹ Today ›, the date range, and the Day / Week / 2 Weeks switch
  const header = document.createElement('div');
  header.className = 'cal-header';
  const nav = document.createElement('div');
  nav.className = 'cal-nav';
  const isTodayVisible = today >= start && today <= addDays(start, days - 1);
  const unit = { day: 'day', week: 'week', '2week': '2 weeks' }[view];
  nav.innerHTML = `
    <button class="icon-btn cal-arrow" data-fk="prev" data-dir="-1" aria-label="Previous ${unit}" title="Previous ${unit}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
    </button>
    <button class="btn btn-secondary cal-today" data-fk="today" ${isTodayVisible ? 'aria-pressed="true"' : ''} title="Jump to today (T)">Today</button>
    <button class="icon-btn cal-arrow" data-fk="next" data-dir="1" aria-label="Next ${unit}" title="Next ${unit}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
    </button>`;
  nav.querySelectorAll('.cal-arrow').forEach((b) => {
    const dir = Number(b.dataset.dir);
    if (!canShift(dir)) {
      b.disabled = true;
      b.title = dir > 0 ? 'The calendar ends here' : 'The calendar starts here';
    }
    b.addEventListener('click', () => shiftPeriod(dir));
  });
  nav.querySelector('.cal-today').addEventListener('click', goToToday);

  const label = document.createElement('h2');
  label.className = 'cal-range';
  label.id = 'cal-range';
  label.setAttribute('aria-live', 'polite');
  label.textContent = rangeLabel(start, days);
  nav.append(label);

  const views = document.createElement('div');
  views.className = 'segmented cal-views';
  views.setAttribute('role', 'radiogroup');
  views.setAttribute('aria-label', 'Calendar view');
  for (const [key, name] of Object.entries(VIEW_NAMES)) {
    const l = document.createElement('label');
    l.innerHTML = `<input type="radio" name="cal-view" value="${key}" data-fk="view-${key}"><span>${name}</span>`;
    const input = l.querySelector('input');
    input.checked = key === view;
    input.addEventListener('change', () => setCalView(key));
    views.append(l);
  }
  header.append(nav, views);
  root.append(header);
  root.append(filterBar());
  root.append(overdueStrip(today));

  // The grid: one or two rows of 7 days (or a single day)
  const grid = document.createElement('div');
  grid.className = `cal-grid view-${view}`;
  grid.setAttribute('role', 'grid');
  grid.setAttribute('aria-labelledby', 'cal-range');
  if (slideDir) grid.classList.add(slideDir > 0 ? 'slide-next' : 'slide-prev');
  slideDir = 0;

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

  // Only one day is in the Tab order; arrow keys move between days
  const end = addDays(start, days - 1);
  if (focusDate < start || focusDate > end || !inDateRange(focusDate)) {
    focusDate = today >= start && today <= end ? today : [...Array(days).keys()].map((i) => addDays(start, i)).find(inDateRange) || start;
  }
  grid.querySelectorAll('.cal-day').forEach((c) => { c.tabIndex = c.dataset.date === focusDate ? 0 : -1; });
  // If the week scrolls sideways (medium screens), make sure today is in view
  if (grid.scrollWidth > grid.clientWidth) {
    const cell = grid.querySelector('.cal-day.is-today') || grid.querySelector(`.cal-day[data-date="${focusDate}"]`);
    if (cell) grid.scrollLeft = Math.max(0, cell.offsetLeft - grid.clientWidth + cell.offsetWidth + 8);
  }

  if (hadFocus) focusCell(focusDate);
  else if (focusKey) root.querySelector(`[data-fk="${focusKey}"]`)?.focus();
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
  const allowed = inDateRange(date);
  if (!allowed) cell.classList.add('is-out-of-range');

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

  // Click anywhere on the day (except a task bar) to open the day panel
  if (allowed) cell.addEventListener('click', () => openDayPanel(date));

  const full = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  cell.setAttribute('aria-label', `${full}${date === today ? ' (today)' : ''}, ${tasks.length} task${tasks.length === 1 ? '' : 's'}`);
  return cell;
}

function taskBar(task, today) {
  const li = document.createElement('li');
  const bar = document.createElement('button');
  bar.className = 'cal-bar';
  bar.style.setProperty('--bar-color', taskColor(task));
  if (task.source === 'canvas') bar.classList.add('is-canvas');
  if (task.dueDate < today) bar.classList.add('is-overdue');
  else if (task.dueDate === today) bar.classList.add('is-due-today');

  const title = document.createElement('span');
  title.className = 'cal-bar-title';
  title.textContent = task.title;
  // An icon as well as color, so urgency doesn't depend on seeing color
  if (task.dueDate <= today) {
    const icon = document.createElement('span');
    icon.className = 'cal-bar-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = task.dueDate < today ? '⚠️' : '⏰';
    title.prepend(icon);
  }
  bar.append(title);
  if (isMissing(task)) {
    const tag = document.createElement('span');
    tag.className = 'cal-bar-missing';
    tag.textContent = 'MISSING';
    bar.append(tag);
  }
  if (task.dueTime) {
    const time = document.createElement('span');
    time.className = 'cal-bar-time';
    time.textContent = friendlyTime(task.dueTime);
    bar.append(time);
  }
  const urgency = isMissing(task) ? ', missing' : task.dueDate < today ? ', overdue' : task.dueDate === today ? ', due today' : '';
  bar.setAttribute('aria-label', `${task.title}${urgency}${task.source === 'canvas' ? ', from Canvas' : ''}${task.dueTime ? ', due ' + friendlyTime(task.dueTime) : ''}. Open details`);
  bar.addEventListener('click', (e) => { e.stopPropagation(); openTaskPanel(task.id); });
  li.append(bar);
  return li;
}

const TYPE_OPTIONS = [['', 'All types'], ['homework', '📝 Homework'], ['test', '🎯 Tests'], ['quiz', '❓ Quizzes'], ['project', '🛠️ Projects'], ['reading', '📖 Reading']];
const PRIORITY_OPTIONS = [['', 'Any priority'], ['high', 'High'], ['normal', 'Normal'], ['low', 'Low']];

/** Class, type and priority filters as colorful pills. They share settings with the list. */
function filterBar() {
  const { settings, classes } = getData();
  const classId = activeClassId();
  const bar = document.createElement('div');
  bar.className = 'cal-filters';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Filter the calendar');

  const classOptions = [['', 'All classes'], ...classes.map((c) => [c.id, c.name])];
  const cls = classes.find((c) => c.id === classId);
  bar.append(
    pillSelect('Class', classOptions, classId || '', (v) => selectView(v ? `class:${v}` : 'all'), cls?.color),
    pillSelect('Type', TYPE_OPTIONS, settings.filterType, (v) => update((d) => { d.settings.filterType = v; })),
    pillSelect('Priority', PRIORITY_OPTIONS, settings.filterPriority, (v) => update((d) => { d.settings.filterPriority = v; })),
  );
  if (classId || settings.filterType || settings.filterPriority) {
    const clear = document.createElement('button');
    clear.className = 'cal-filter-clear';
    clear.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg> Clear';
    clear.addEventListener('click', () => {
      update((d) => { d.settings.filterType = ''; d.settings.filterPriority = ''; });
      if (classId) selectView('all');
    });
    bar.append(clear);
  }
  return bar;
}

function pillSelect(label, options, value, onChange, dotColor) {
  const wrap = document.createElement('label');
  wrap.className = 'cal-pill' + (value ? ' is-set' : '');
  if (dotColor) wrap.style.setProperty('--pill-color', dotColor);
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  select.dataset.fk = `pill-${label}`;
  for (const [v, text] of options) select.append(new Option(text, v));
  select.value = value;
  select.addEventListener('change', () => onChange(select.value));
  if (dotColor) {
    const dot = document.createElement('span');
    dot.className = 'class-dot';
    dot.style.background = dotColor;
    wrap.append(dot);
  }
  wrap.append(select);
  return wrap;
}

// The overdue strip above the calendar: open/closed is remembered while the page is open
let overdueOpen = false;

/** A red strip listing every overdue task, so old ones aren't hidden in past weeks. */
function overdueStrip(today) {
  const overdue = calendarTasks().filter((t) => t.dueDate < today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const wrap = document.createElement('div');
  if (!overdue.length) return wrap;
  wrap.className = 'cal-overdue';
  const toggle = document.createElement('button');
  toggle.className = 'cal-overdue-toggle';
  toggle.dataset.fk = 'overdue';
  toggle.setAttribute('aria-expanded', String(overdueOpen));
  toggle.innerHTML = `<span aria-hidden="true">⚠️</span> <strong>${overdue.length} missing or overdue</strong> <span class="cal-overdue-hint"></span>
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  toggle.querySelector('.cal-overdue-hint').textContent = overdueOpen ? 'Hide' : 'Show';
  toggle.addEventListener('click', () => { overdueOpen = !overdueOpen; renderCalendar(); });
  wrap.append(toggle);
  if (overdueOpen) {
    const list = document.createElement('ul');
    list.className = 'cal-overdue-list';
    for (const t of overdue) {
      const li = taskBar(t, today);
      const when = document.createElement('span');
      when.className = 'cal-bar-time';
      when.textContent = `Was due ${parseDateStr(t.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
      li.querySelector('.cal-bar').append(when);
      list.append(li);
    }
    wrap.append(list);
  }
  return wrap;
}

function rangeLabel(start, days) {
  const a = parseDateStr(start);
  if (days === 1) return a.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const b = parseDateStr(addDays(start, days - 1));
  const sameMonth = a.getMonth() === b.getMonth();
  const sameYear = a.getFullYear() === b.getFullYear();
  const left = a.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
  const right = sameMonth ? `${b.getDate()}, ${b.getFullYear()}` : b.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return `${left} – ${right}`;
}
