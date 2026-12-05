// addDialog.js: the "Add assignment" pop-up window opened by the big button (or the N key).

import { getData } from '../store.js';
import { addTask } from '../tasks.js';
import { todayStr, addDays, friendlyDate, applyDateLimits, inDateRange } from '../dates.js';
import { getActiveView } from './sidebar.js';
import { showToast } from './toast.js';

const dialog = document.getElementById('add-dialog');
const form = document.getElementById('add-form');
const title = document.getElementById('add-title');
const date = document.getElementById('add-date');
const cls = document.getElementById('add-class');
const type = document.getElementById('add-type');
const chips = [...dialog.querySelectorAll('.date-chip')];

export function initAddDialog() {
  document.getElementById('add-btn').addEventListener('click', () => openAddDialog());
  dialog.querySelector('[data-close]').addEventListener('click', close);
  dialog.querySelector('[data-cancel]').addEventListener('click', close);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });

  // Today / Tomorrow / In a week fill in the date box
  chips.forEach((chip) => chip.addEventListener('click', () => {
    date.value = addDays(todayStr(), Number(chip.dataset.offset));
    syncChips();
  }));
  date.addEventListener('input', syncChips);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = title.value.trim();
    if (!text) { title.focus(); return; }
    addTask({ title: text, dueDate: date.value || null, classId: cls.value || null, type: type.value });
    close();
    const day = date.value ? friendlyDate(date.value) : null;
    const when = !day ? 'with no due date' : ['Today', 'Tomorrow'].includes(day) ? `due ${day.toLowerCase()}` : `due ${day}`;
    showToast(`Added "${text}" ${when}`);
  });
}

/** Open the pop-up. Optionally start with a date already picked. */
export function openAddDialog(startDate = '') {
  form.reset();
  applyDateLimits(dialog);
  date.min = todayStr(); // new assignments can only be due today or later
  date.value = startDate && startDate >= todayStr() ? startDate : '';
  // Hide a quick-date button if it would land outside the allowed dates
  chips.forEach((chip) => { chip.hidden = !inDateRange(addDays(todayStr(), Number(chip.dataset.offset))); });
  syncChips();

  // Class list, starting on the class you're looking at (if any)
  const view = getActiveView();
  cls.replaceChildren(new Option('No class', ''));
  getData().classes.forEach((c) => cls.append(new Option(c.name, c.id)));
  cls.value = view.startsWith('class:') ? view.slice(6) : '';

  dialog.showModal();
  title.focus();
}

function close() {
  dialog.classList.add('is-closing');
  setTimeout(() => { dialog.classList.remove('is-closing'); dialog.close(); }, 150);
}

function syncChips() {
  chips.forEach((chip) => {
    chip.setAttribute('aria-pressed', String(date.value === addDays(todayStr(), Number(chip.dataset.offset))));
  });
}
