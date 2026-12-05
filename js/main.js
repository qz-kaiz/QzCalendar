// main.js: the starting point. It wires the pieces of the app together.

import { subscribe } from './store.js';
import { addTask, countForView } from './tasks.js';
import { initTheme } from './ui/theme.js';
import { initSidebar } from './ui/sidebar.js';
import { render, setView, markJustAdded } from './ui/taskList.js';

initTheme();
initSidebar((view) => setView(view));

// Quick add: type a title, optionally pick a date, press Enter
const form = document.getElementById('quick-add');
const titleInput = document.getElementById('qa-title');
const dateInput = document.getElementById('qa-date');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title) return;
  const task = addTask({ title, dueDate: dateInput.value || null });
  markJustAdded(task.id);
  render();
  titleInput.value = '';
  titleInput.focus(); // ready for the next one
});

// Keep the sidebar counts up to date
function updateCounts() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const n = countForView(el.dataset.count);
    el.textContent = n;
    el.toggleAttribute('data-zero', n === 0);
  });
}

// Whenever data changes, redraw
subscribe(() => { render(); updateCounts(); });

// Keyboard shortcut: press "n" anywhere to jump to the add box
document.addEventListener('keydown', (e) => {
  const typing = e.target.closest('input, textarea, select, [contenteditable]');
  if (e.key === 'n' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    titleInput.focus();
  }
});

render();
updateCounts();
