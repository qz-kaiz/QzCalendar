// main.js: the starting point. It wires the pieces of the app together.

import { subscribe } from './store.js';
import { addTask } from './tasks.js';
import { initTheme } from './ui/theme.js';
import { initSidebar, renderSidebar, getActiveView } from './ui/sidebar.js';
import { initClassDialog } from './ui/classDialog.js';
import { initTaskPanel } from './ui/taskPanel.js';
import { initSettingsDialog } from './ui/settingsDialog.js';
import { render, setView } from './ui/taskList.js';
import { renderCalendar, initCalendarKeys, goToToday } from './ui/calendar.js';
import { initTabs, applyTab, selectTab, currentTab } from './ui/tabs.js';
import { initDayPanel, renderDayPanel, isDayPanelOpen } from './ui/dayPanel.js';

initTheme();
initSidebar((view) => {
  setView(view);
  // Today / Upcoming / Overdue are list views, so clicking them switches to the List
  if (!view.startsWith('class:') && view !== 'all' && currentTab() === 'calendar') selectTab('list');
  renderCalendar();
});
initClassDialog();
initTaskPanel();
initSettingsDialog();
initTabs();
initDayPanel();
initCalendarKeys();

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

// Keyboard shortcuts: N = jump to the add box, T = calendar today
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  if (typing || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    titleInput.focus();
  } else if ((e.key === 't' || e.key === 'T') && currentTab() === 'calendar') {
    e.preventDefault();
    goToToday(true);
  }
});

render();
renderCalendar();
