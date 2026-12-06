// main.js: the starting point. It wires the pieces of the app together.

import { subscribe } from './store.js';
import { initTheme } from './ui/theme.js';
import { initMotion } from './ui/motion.js';
import { initSidebar, renderSidebar } from './ui/sidebar.js';
import { initClassDialog } from './ui/classDialog.js';
import { initTaskPanel } from './ui/taskPanel.js';
import { initSettingsDialog } from './ui/settingsDialog.js';
import { render, setView } from './ui/taskList.js';
import { renderCalendar, initCalendarKeys, goToToday } from './ui/calendar.js';
import { initTabs, applyTab, selectTab, currentTab } from './ui/tabs.js';
import { initDayPanel, renderDayPanel, isDayPanelOpen } from './ui/dayPanel.js';
import { initAddDialog, openAddDialog } from './ui/addDialog.js';
import { cleanUpRemovedTasks, applyAssumeDoneOnce } from './canvas/canvasImport.js';
import { initWelcome } from './ui/welcome.js';
import { startAutoRefresh } from './canvas/autoRefresh.js';

initTheme();
initMotion();
cleanUpRemovedTasks(); // delete Canvas tasks that were removed more than 3 days ago
applyAssumeDoneOnce(); // old Canvas work from before the "assume done" rule starts checked off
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
initAddDialog();
initWelcome();
startAutoRefresh();

// Whenever data changes, redraw
subscribe(() => { renderSidebar(); render(); renderCalendar(); applyTab(); if (isDayPanelOpen()) renderDayPanel(); });

// Keyboard shortcuts: N = add an assignment, T = calendar today
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
  if (typing || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n' || e.key === 'N') {
    e.preventDefault();
    openAddDialog();
  } else if ((e.key === 't' || e.key === 'T') && currentTab() === 'calendar') {
    e.preventDefault();
    goToToday(true);
  }
});

render();
renderCalendar();
