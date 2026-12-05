// main.js: the starting point. It wires the pieces of the app together.

import { subscribe } from './store.js';
import { addTask } from './tasks.js';
import { initTheme } from './ui/theme.js';
import { initSidebar, renderSidebar, getActiveView } from './ui/sidebar.js';
import { initClassDialog } from './ui/classDialog.js';
import { initTaskPanel } from './ui/taskPanel.js';
import { initSettingsDialog } from './ui/settingsDialog.js';
import { render, setView } from './ui/taskList.js';
import { renderCalendar } from './ui/calendar.js';
import { initTabs, applyTab } from './ui/tabs.js';
import { initDayPanel, renderDayPanel, isDayPanelOpen } from './ui/dayPanel.js';

initTheme();
initSidebar((view) => setView(view));
initClassDialog();
initTaskPanel();
initSettingsDialog();
initTabs();
initDayPanel();

// Quick add: type a title, optionally pick a date, press Enter
const form = document.getElementById('quick-add');
const titleInput = document.getElementById('qa-title');
const dateInput = document.getElementById('qa-date');

// Tint the date box when a date is picked (helpful on phones, where only the icon shows)
dateInput.addEventListener('change', () => dateInput.classList.toggle('has-value', Boolean(dateInput.value)));

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title) return;
  // If you're looking at a class, the new assignment goes in that class
  const view = getActiveView();
  const classId = view.startsWith('class:') ? view.slice(6) : null;
  addTask({ title, dueDate: dateInput.value || null, classId });
  titleInput.value = '';
  titleInput.focus(); // ready for the next one
});

// Whenever data changes, redraw
subscribe(() => { renderSidebar(); render(); renderCalendar(); applyTab(); if (isDayPanelOpen()) renderDayPanel(); });

// Keyboard shortcut: press "n" anywhere to jump to the add box
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest('input, textarea, select, [contenteditable]');
  if (e.key === 'n' && !typing && !document.querySelector('dialog[open]') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    titleInput.focus();
  }
});

render();
renderCalendar();
