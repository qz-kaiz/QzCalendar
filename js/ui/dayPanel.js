// dayPanel.js: the side panel that opens when you click a day on the calendar.
// Shows that day's assignments and lets you add one due that day.

import { getData } from '../store.js';
import { addTask } from '../tasks.js';
import { parseDateStr, todayStr, daysFromToday } from '../dates.js';
import { taskCard } from './taskList.js';
import { getActiveView } from './sidebar.js';

const panel = document.getElementById('day-panel');
const titleEl = document.getElementById('day-panel-title');
const weekdayEl = document.getElementById('day-panel-weekday');
const list = document.getElementById('day-panel-tasks');
const form = document.getElementById('day-add');
const input = document.getElementById('day-add-title');
const pastNote = document.getElementById('day-past-note');

let date = null;
let returnFocusTo = null;

export function initDayPanel() {
  panel.querySelector('[data-close]').addEventListener('click', closeDayPanel);
  panel.addEventListener('click', (e) => { if (e.target === panel) closeDayPanel(); });
  panel.addEventListener('cancel', (e) => { e.preventDefault(); closeDayPanel(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = input.value.trim();
    if (!title || date < todayStr()) return; // no adding to past days
    const view = getActiveView();
    addTask({ title, dueDate: date, classId: view.startsWith('class:') ? view.slice(6) : null });
    input.value = '';
    input.focus();
  });
}

export function openDayPanel(dateStr) {
  date = dateStr;
  returnFocusTo = document.activeElement;
  renderDayPanel();
  panel.showModal();
  if (!form.hidden) input.focus();
  else panel.querySelector('[data-close]').focus();
}

export function closeDayPanel() {
  if (!panel.open) return;
  panel.classList.add('is-closing');
  const done = () => {
    panel.classList.remove('is-closing');
    panel.close();
    // Focus the same day again (the calendar may have been redrawn)
    const cell = document.querySelector(`.cal-day[data-date="${date}"]`);
    (cell || (returnFocusTo?.isConnected && returnFocusTo))?.focus?.();
  };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) done();
  else setTimeout(done, 200);
}

/** Redraw the panel (called whenever data changes while it's open). */
export function renderDayPanel() {
  if (!date) return;
  const d = parseDateStr(date);
  const diff = daysFromToday(date);
  weekdayEl.textContent = diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : d.toLocaleDateString(undefined, { weekday: 'long' });
  // Past days: you can look at them, but not add to them
  const isPast = date < todayStr();
  form.hidden = isPast;
  pastNote.hidden = !isPast;

  titleEl.textContent = d.toLocaleDateString(undefined, { weekday: diff >= -1 && diff <= 1 ? 'long' : undefined, month: 'long', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });

  const tasks = getData().tasks
    .filter((t) => t.dueDate === date && !t.removedAt)
    .sort((a, b) => Number(a.completed) - Number(b.completed) || (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99'));

  list.replaceChildren();
  if (!tasks.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state small';
    empty.innerHTML = '<div class="empty-emoji" aria-hidden="true">🌤️</div><p></p>';
    empty.querySelector('p').textContent = date < todayStr() ? 'Nothing was due this day.' : 'Nothing due this day yet. Add something above.';
    list.append(empty);
    return;
  }
  const ul = document.createElement('ul');
  ul.className = 'task-list';
  tasks.forEach((t) => ul.append(taskCard(t)));
  list.append(ul);
}

export function isDayPanelOpen() {
  return panel.open;
}
