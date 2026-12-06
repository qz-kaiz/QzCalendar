// taskList.js: draws the list of assignments in the main area.

import { getData, update } from '../store.js';
import { tasksForView, groupTasks, applyFilters, toggleComplete, deleteTask, restoreTask, isOverdue, isMissing, isPastDue } from '../tasks.js';
import { friendlyDate, friendlyTime, daysFromToday } from '../dates.js';
import { showToast } from './toast.js';
import { openTaskPanel } from './taskPanel.js';

const TYPE_LABELS = { homework: '📝 Homework', test: '🎯 Test', quiz: '❓ Quiz', project: '🛠️ Project', reading: '📖 Reading' };

const area = document.getElementById('task-area');
let currentView = 'all';
// Remember which tasks we've already drawn, so only brand-new ones get the entrance animation
let seenIds = null;

const EMPTY_MESSAGES = {
  all: ['🎉', 'Nothing to do yet', 'Click “Add assignment” at the top (or press N).'],
  today: ['☀️', 'Nothing due today', 'Enjoy it, or get ahead on something upcoming.'],
  upcoming: ['📅', 'Nothing upcoming', 'Assignments with a future due date show up here.'],
  overdue: ['✅', 'Nothing overdue', "You're all caught up. Nice work!"],
  class: ['📚', 'No assignments for this class', 'Click “Add assignment” at the top to add one.'],
  filtered: ['🔍', 'No matches', 'No assignments match these filters. Try clearing them.'],
};

const sortSelect = document.getElementById('sort-by');
const typeSelect = document.getElementById('filter-type');
const prioritySelect = document.getElementById('filter-priority');
const clearBtn = document.getElementById('clear-filters');
const summary = document.getElementById('summary');

sortSelect.addEventListener('change', () => update((d) => { d.settings.sortBy = sortSelect.value; }));
typeSelect.addEventListener('change', () => update((d) => { d.settings.filterType = typeSelect.value; }));
prioritySelect.addEventListener('change', () => update((d) => { d.settings.filterPriority = prioritySelect.value; }));
clearBtn.addEventListener('click', () => {
  update((d) => { d.settings.filterType = ''; d.settings.filterPriority = ''; });
  sortSelect.focus();
});

export function setView(view) {
  currentView = view;
  render();
}

export function render() {
  const { settings } = getData();
  const filtersOn = Boolean(settings.filterType || settings.filterPriority);
  sortSelect.value = settings.sortBy;
  typeSelect.value = settings.filterType;
  prioritySelect.value = settings.filterPriority;
  typeSelect.classList.toggle('is-set', Boolean(settings.filterType));
  prioritySelect.classList.toggle('is-set', Boolean(settings.filterPriority));
  clearBtn.hidden = !filtersOn;
  renderSummary();

  const tasks = applyFilters(tasksForView(currentView), settings);
  // Missing Canvas work is pinned to the very top, whatever the sort
  const missing = tasks.filter(isMissing).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const open = tasks.filter((t) => !t.completed && !isMissing(t));
  const done = tasks.filter((t) => t.completed).sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || ''));

  rememberTasks();

  area.replaceChildren();

  if (missing.length) area.append(missingSection(missing));

  if (!open.length && !missing.length) {
    const kind = filtersOn ? 'filtered' : currentView.startsWith('class:') ? 'class' : currentView;
    area.append(emptyState(kind, done.length > 0));
  }

  for (const group of groupTasks(open, settings.sortBy)) {
    const section = document.createElement('section');
    section.className = `task-group group-${group.key}`;
    const heading = document.createElement('h2');
    heading.className = 'group-title';
    heading.innerHTML = `<span class="class-dot" hidden></span><span></span><span class="group-count">${group.tasks.length}</span>`;
    heading.children[1].textContent = group.label;
    if (group.color) {
      heading.firstChild.hidden = false;
      heading.firstChild.style.background = group.color;
    }
    const list = document.createElement('ul');
    list.className = 'task-list';
    group.tasks.forEach((t) => list.append(taskCard(t)));
    section.append(heading, list);
    area.append(section);
  }

  if (done.length) {
    const section = document.createElement('section');
    section.className = 'task-group group-done';
    const toggle = document.createElement('button');
    toggle.className = 'done-toggle';
    toggle.setAttribute('aria-expanded', String(settings.showCompleted));
    toggle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg> Completed <span class="group-count">${done.length}</span>`;
    toggle.addEventListener('click', () => update((d) => { d.settings.showCompleted = !d.settings.showCompleted; }));
    section.append(toggle);
    if (settings.showCompleted) {
      const list = document.createElement('ul');
      list.className = 'task-list';
      done.forEach((t) => list.append(taskCard(t)));
      section.append(list);
    }
    area.append(section);
  }

  // Assignments that disappeared from Canvas: shown crossed out for 3 days, then deleted
  const removed = getData().tasks.filter((t) => t.removedAt && (!currentView.startsWith('class:') || t.classId === currentView.slice(6)));
  if (removed.length && (currentView === 'all' || currentView.startsWith('class:'))) {
    const section = document.createElement('section');
    section.className = 'task-group group-removed';
    section.innerHTML = '<h2 class="group-title"><span>Removed from Canvas</span><span class="group-count"></span></h2><p class="group-note">These were deleted in Canvas. They’ll disappear from here 3 days after they were removed.</p>';
    section.querySelector('.group-count').textContent = removed.length;
    const list = document.createElement('ul');
    list.className = 'task-list';
    removed.forEach((t) => list.append(taskCard(t)));
    section.append(list);
    area.append(section);
  }
}

function missingSection(missing) {
  const section = document.createElement('section');
  section.className = 'task-group group-missing';
  section.innerHTML = `<h2 class="group-title"><span aria-hidden="true">🚨</span><span>Missing</span><span class="group-count">${missing.length}</span></h2>`;
  const list = document.createElement('ul');
  list.className = 'task-list';
  missing.forEach((t) => list.append(taskCard(t)));
  section.append(list);
  return section;
}

/** One friendly line under the title, like "1 overdue · 2 due today". */
function renderSummary() {
  const open = getData().tasks.filter((t) => !t.completed && !t.removedAt && t.dueDate);
  const missingCount = open.filter(isMissing).length;
  const overdue = open.filter((t) => daysFromToday(t.dueDate) < 0).length - missingCount;
  const today = open.filter((t) => daysFromToday(t.dueDate) === 0).length;
  const tomorrow = open.filter((t) => daysFromToday(t.dueDate) === 1).length;
  const parts = [];
  if (missingCount) parts.push(`<span class="sum-overdue">🚨 ${missingCount} missing</span>`);
  if (overdue) parts.push(`<span class="sum-overdue">${overdue} overdue</span>`);
  if (today) parts.push(`<span class="sum-soon">${today} due today</span>`);
  if (tomorrow) parts.push(`${tomorrow} due tomorrow`);
  summary.innerHTML = parts.length ? parts.join(' · ') : 'Nothing due today or tomorrow 🎉';
}

function rememberTasks() {
  if (seenIds === null) seenIds = new Set(getData().tasks.map((t) => t.id));
}

function emptyState(kind, hasDone) {
  const [emoji, title, text] = EMPTY_MESSAGES[kind];
  const div = document.createElement('div');
  div.className = 'empty-state';
  div.innerHTML = `<div class="empty-emoji" aria-hidden="true">${emoji}</div><h2></h2><p></p>`;
  div.querySelector('h2').textContent = hasDone && kind === 'all' ? 'All done!' : title;
  div.querySelector('p').textContent = hasDone && kind === 'all' ? 'Every assignment is checked off.' : text;
  return div;
}

export function taskCard(task) {
  const { classes } = getData();
  const cls = classes.find((c) => c.id === task.classId);

  const li = document.createElement('li');
  li.className = 'task-card';
  li.dataset.id = task.id;
  if (task.completed) li.classList.add('is-done');
  if (isOverdue(task)) li.classList.add('is-overdue');
  if (isMissing(task)) li.classList.add('is-missing');
  if (isPastDue(task)) li.classList.add('is-pastdue');
  if (task.source === 'canvas') li.classList.add('is-canvas');
  if (task.removedAt) li.classList.add('is-removed');
  if (cls) li.style.setProperty('--class-color', cls.color);
  rememberTasks();
  if (!seenIds.has(task.id)) { li.classList.add('is-new'); seenIds.add(task.id); }

  // Check circle
  const check = document.createElement('button');
  check.className = 'check';
  check.setAttribute('role', 'checkbox');
  check.setAttribute('aria-checked', String(task.completed));
  check.setAttribute('aria-label', `Mark "${task.title}" ${task.completed ? 'not done' : 'done'}`);
  check.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>';
  check.addEventListener('click', () => completeWithAnimation(li, task));

  // Title + details line. The whole area is a button that opens the details panel.
  const body = document.createElement('button');
  body.className = 'task-body';
  body.setAttribute('aria-label', `Open details for "${task.title}"`);
  const title = document.createElement('span');
  title.className = 'task-title';
  title.textContent = task.title;
  const meta = document.createElement('span');
  meta.className = 'task-meta';
  if (task.removedAt) meta.append(chip('Removed from Canvas', 'chip-removed'));
  else if (isMissing(task)) meta.append(chip('MISSING', 'chip-missing'));
  else if (isPastDue(task)) meta.append(chip('Past due · did you submit?', 'chip-pastdue'));
  if (cls) meta.append(chip(cls.name, 'chip-class'));
  if (task.dueDate) meta.append(dueChip(task));
  if (task.type !== 'homework') meta.append(chip(TYPE_LABELS[task.type], `chip-type chip-${task.type}`));
  if (task.priority === 'high') meta.append(chip('High priority', 'chip-high'));
  if (task.estimateMin) meta.append(chip(`⏱ ${formatMinutes(task.estimateMin)}`, 'chip-plain'));
  if (task.subtasks.length) {
    const done = task.subtasks.filter((s) => s.done).length;
    meta.append(chip(`☑ ${done}/${task.subtasks.length}`, 'chip-plain'));
  }
  if (task.notes.trim()) meta.append(chip('🗒 Notes', 'chip-plain'));
  if (task.source === 'canvas') meta.append(chip('🎓 Canvas', 'chip-canvas'));
  body.append(title, meta);
  body.addEventListener('click', () => openTaskPanel(task.id));

  // Delete button
  const del = document.createElement('button');
  del.className = 'icon-btn task-delete';
  del.setAttribute('aria-label', `Delete "${task.title}"`);
  del.title = 'Delete';
  del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  del.addEventListener('click', () => removeWithUndo(li, task));

  li.append(check, body);

  // Canvas work that's past due: a quick "Turned in" button, since Canvas's feed can't tell us
  if (isMissing(task) || isPastDue(task)) {
    const turnedIn = document.createElement('button');
    turnedIn.className = 'turned-in-btn';
    turnedIn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg><span>Turned in</span>';
    turnedIn.setAttribute('aria-label', `I turned in "${task.title}"`);
    turnedIn.addEventListener('click', () => completeWithAnimation(li, task));
    li.append(turnedIn);
  }

  li.append(del);
  return li;
}

function formatMinutes(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

function chip(text, extraClass) {
  const span = document.createElement('span');
  span.className = `chip ${extraClass}`;
  span.textContent = text;
  return span;
}

function dueChip(task) {
  let text = friendlyDate(task.dueDate);
  if (task.dueTime) text += `, ${friendlyTime(task.dueTime)}`;
  const diff = daysFromToday(task.dueDate);
  let cls = 'chip-due';
  if (!task.completed && diff < 0) cls += ' chip-overdue';
  else if (!task.completed && diff <= 1) cls += ' chip-soon';
  return chip(text, cls);
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function completeWithAnimation(li, task) {
  if (task.completed || reduceMotion()) { toggleComplete(task.id); return; }
  // 1) pop the check mark, 2) slide the card away, 3) actually mark it done
  li.classList.add('is-completing');
  let done = false;
  const finish = () => { if (!done) { done = true; toggleComplete(task.id); } };
  setTimeout(() => {
    li.classList.add('is-leaving');
    setTimeout(finish, 300);
  }, 450);
}

function removeWithUndo(li, task) {
  const finish = () => {
    deleteTask(task.id);
    showToast(`Deleted "${task.title}"`, { actionLabel: 'Undo', onAction: () => restoreTask(task) });
  };
  if (reduceMotion()) return finish();
  li.classList.add('is-leaving');
  setTimeout(finish, 250);
}

