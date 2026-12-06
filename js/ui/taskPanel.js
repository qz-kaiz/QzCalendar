// taskPanel.js: the details panel that slides in when you click an assignment.
// Every change is saved right away, so there's no Save button to forget.

import { getData, newId } from '../store.js';
import { editTask, deleteTask, restoreTask } from '../tasks.js';
import { showToast } from './toast.js';
import { openClassDialog } from './classDialog.js';
import { applyDateLimits, inDateRange, dateLimits, parseDateStr } from '../dates.js';

const panel = document.getElementById('task-panel');
const form = document.getElementById('task-form');
const f = {
  title: document.getElementById('f-title'),
  cls: document.getElementById('f-class'),
  type: document.getElementById('f-type'),
  date: document.getElementById('f-date'),
  time: document.getElementById('f-time'),
  estimate: document.getElementById('f-estimate'),
  notes: document.getElementById('f-notes'),
};
const subtaskList = document.getElementById('subtasks');
const subtaskInput = document.getElementById('subtask-input');

let taskId = null;
let returnFocusTo = null;

const currentTask = () => getData().tasks.find((t) => t.id === taskId);
const save = (changes) => taskId && editTask(taskId, changes);

export function initTaskPanel() {
  panel.querySelector('[data-close]').addEventListener('click', closeTaskPanel);
  panel.addEventListener('click', (e) => { if (e.target === panel) closeTaskPanel(); });
  panel.addEventListener('cancel', (e) => { e.preventDefault(); closeTaskPanel(); }); // Esc key
  form.addEventListener('submit', (e) => e.preventDefault());

  // Title: grows as you type, saves as you type
  f.title.addEventListener('input', () => {
    autoGrow(f.title);
    const title = f.title.value.replace(/\n/g, ' ').trim();
    if (title) save({ title });
  });
  f.title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); f.title.blur(); } });
  f.title.addEventListener('blur', () => { if (!f.title.value.trim()) f.title.value = currentTask()?.title || ''; });

  f.cls.addEventListener('change', () => {
    if (f.cls.value === '__new') {
      f.cls.value = currentTask()?.classId || '';
      openClassDialog();
      document.getElementById('class-dialog').addEventListener('close', fillClassOptions, { once: true });
      return;
    }
    save({ classId: f.cls.value || null });
  });
  f.type.addEventListener('change', () => save({ type: f.type.value }));
  f.date.addEventListener('change', () => {
    if (f.date.value && !inDateRange(f.date.value)) {
      const { min, max } = dateLimits();
      const fmt = (d) => parseDateStr(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      showToast(`Pick a date between ${fmt(min)} and ${fmt(max)}`);
      f.date.value = currentTask()?.dueDate || '';
      return;
    }
    save({ dueDate: f.date.value || null });
  });
  f.time.addEventListener('change', () => save({ dueTime: f.time.value || null }));
  f.estimate.addEventListener('change', () => save({ estimateMin: f.estimate.value ? Number(f.estimate.value) : null }));
  f.notes.addEventListener('input', () => save({ notes: f.notes.value }));
  form.querySelectorAll('input[name="priority"]').forEach((radio) =>
    radio.addEventListener('change', () => save({ priority: radio.value }))
  );

  // Subtasks
  subtaskInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const text = subtaskInput.value.trim();
    if (!text) return;
    save({ subtasks: [...currentTask().subtasks, { id: newId(), text, done: false }] });
    subtaskInput.value = '';
    renderSubtasks(true);
  });

  document.getElementById('panel-delete').addEventListener('click', () => {
    const task = currentTask();
    closeTaskPanel();
    deleteTask(task.id);
    showToast(`Deleted "${task.title}"`, { actionLabel: 'Undo', onAction: () => restoreTask(task) });
  });
}

export function openTaskPanel(id) {
  const task = getData().tasks.find((t) => t.id === id);
  if (!task) return;
  taskId = id;
  returnFocusTo = document.activeElement;

  fillClassOptions();
  applyDateLimits(panel);
  f.title.value = task.title;
  f.type.value = task.type;
  f.date.value = task.dueDate || '';
  f.time.value = task.dueTime || '';
  f.estimate.value = task.estimateMin ? String(task.estimateMin) : '';
  f.notes.value = task.notes;
  form.querySelector(`input[name="priority"][value="${task.priority}"]`).checked = true;
  renderSubtasks();

  // Canvas tasks: a note and a link back to the assignment in Canvas
  const note = document.getElementById('panel-canvas-note');
  const link = document.getElementById('panel-canvas-link');
  note.hidden = task.source !== 'canvas';
  link.hidden = !task.canvasUrl;
  if (task.canvasUrl) link.href = task.canvasUrl;
  const desc = document.getElementById('panel-canvas-desc');
  desc.hidden = !task.canvasDescription;
  document.getElementById('panel-canvas-desc-text').textContent = task.canvasDescription || '';

  panel.showModal();
  autoGrow(f.title);
  f.title.focus();
  f.title.setSelectionRange(f.title.value.length, f.title.value.length);
}

export function closeTaskPanel() {
  if (!panel.open) return;
  panel.classList.add('is-closing');
  const done = () => {
    panel.classList.remove('is-closing');
    panel.close();
    taskId = null;
    // Put keyboard focus back where it was (if that element still exists)
    if (returnFocusTo?.isConnected) returnFocusTo.focus();
  };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) done();
  else setTimeout(done, 200);
}

function fillClassOptions() {
  const { classes } = getData();
  const selected = currentTask()?.classId || '';
  f.cls.replaceChildren(new Option('No class', ''));
  classes.forEach((c) => f.cls.append(new Option(c.name, c.id)));
  f.cls.append(new Option('+ New class…', '__new'));
  f.cls.value = selected;
}

function renderSubtasks(focusInput = false) {
  const task = currentTask();
  subtaskList.replaceChildren();
  for (const sub of task.subtasks) {
    const li = document.createElement('li');
    li.className = 'subtask' + (sub.done ? ' is-done' : '');
    li.innerHTML = `
      <label class="subtask-check">
        <input type="checkbox">
        <span class="subtask-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg></span>
        <span class="subtask-text"></span>
      </label>
      <button type="button" class="icon-btn subtask-delete">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>`;
    const box = li.querySelector('input');
    box.checked = sub.done;
    li.querySelector('.subtask-text').textContent = sub.text;
    li.querySelector('.subtask-delete').setAttribute('aria-label', `Remove step "${sub.text}"`);

    box.addEventListener('change', () => {
      save({ subtasks: currentTask().subtasks.map((s) => (s.id === sub.id ? { ...s, done: box.checked } : s)) });
      li.classList.toggle('is-done', box.checked);
    });
    li.querySelector('.subtask-delete').addEventListener('click', () => {
      save({ subtasks: currentTask().subtasks.filter((s) => s.id !== sub.id) });
      renderSubtasks();
      subtaskInput.focus();
    });
    subtaskList.append(li);
  }
  if (focusInput) subtaskInput.focus();
}

function autoGrow(textarea) {
  textarea.style.height = 'auto';
  textarea.style.height = textarea.scrollHeight + 'px';
}
