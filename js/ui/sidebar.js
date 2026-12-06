// sidebar.js: switching views (All, Today, a class, ...) and the phone slide-out menu

import { getData } from '../store.js';
import { countForView } from '../tasks.js';

const VIEW_TITLES = {
  all: 'All tasks',
  today: 'Today',
  upcoming: 'Upcoming',
  overdue: 'Overdue',
};

let activeView = 'all';
let onChange = () => {};

const sidebar = document.getElementById('sidebar');
const classList = document.getElementById('class-list');
const title = document.getElementById('view-title');
const menuBtn = document.getElementById('menu-btn');
const scrim = document.getElementById('scrim');

export function getActiveView() {
  return activeView;
}

export function initSidebar(onViewChange) {
  onChange = onViewChange;

  // Clicking any view or class button switches to it
  sidebar.addEventListener('click', (event) => {
    const item = event.target.closest('.nav-item');
    if (!item) return;
    selectView(item.dataset.view);
    closeMenu();
  });

  menuBtn.addEventListener('click', () =>
    sidebar.classList.contains('is-open') ? closeMenu() : openMenu()
  );
  scrim.addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });

  renderSidebar();
}

export function selectView(view) {
  activeView = view;
  renderSidebar();
  onChange(view);
}

/** Redraw the class list, counts and which item is highlighted. */
export function renderSidebar() {
  const { classes } = getData();

  // If the class being viewed was removed, go back to All
  if (activeView.startsWith('class:') && !classes.some((c) => `class:${c.id}` === activeView)) {
    activeView = 'all';
    onChange(activeView);
  }

  classList.replaceChildren();
  if (!classes.length) {
    const li = document.createElement('li');
    li.className = 'empty-note';
    li.textContent = 'No classes yet';
    classList.append(li);
  }
  for (const cls of classes) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'nav-item';
    btn.dataset.view = `class:${cls.id}`;
    btn.innerHTML = '<span class="nav-icon"><span class="class-dot"></span></span><span class="nav-label"></span><span class="count"></span>';
    btn.querySelector('.class-dot').style.background = cls.color;
    btn.querySelector('.nav-label').textContent = cls.name;
    btn.querySelector('.count').dataset.count = `class:${cls.id}`;
    li.append(btn);
    classList.append(li);
  }

  sidebar.querySelectorAll('.nav-item').forEach((el) => {
    const isActive = el.dataset.view === activeView;
    el.classList.toggle('is-active', isActive);
    if (isActive) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });

  sidebar.querySelectorAll('[data-count]').forEach((el) => {
    const n = countForView(el.dataset.count);
    if (el.textContent !== '' && el.textContent !== String(n)) bump(el); // little pop when a number changes
    el.textContent = n;
    el.toggleAttribute('data-zero', n === 0);
  });

  const cls = classes.find((c) => `class:${c.id}` === activeView);
  title.textContent = cls ? cls.name : VIEW_TITLES[activeView];
  document.title = `${title.textContent} · QzCalendar`;
}

// Phone menu
function openMenu() {
  sidebar.classList.add('is-open');
  scrim.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  sidebar.classList.remove('is-open');
  scrim.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
}

function bump(el) {
  el.classList.remove('bump');
  void el.offsetWidth; // restart the animation
  el.classList.add('bump');
}
