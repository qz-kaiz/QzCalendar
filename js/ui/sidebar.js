// sidebar.js: switching views (All, Today, ...) and the phone slide-out menu

const VIEW_TITLES = {
  all: 'All tasks',
  today: 'Today',
  upcoming: 'Upcoming',
  overdue: 'Overdue',
};

export function initSidebar(onViewChange) {
  const sidebar = document.getElementById('sidebar');
  const menuBtn = document.getElementById('menu-btn');
  const scrim = document.getElementById('scrim');
  const title = document.getElementById('view-title');

  // Clicking a view button makes it active and tells the app
  document.getElementById('view-list').addEventListener('click', (event) => {
    const item = event.target.closest('.nav-item');
    if (!item) return;

    sidebar.querySelectorAll('.nav-item').forEach((el) => {
      el.classList.remove('is-active');
      el.removeAttribute('aria-current');
    });
    item.classList.add('is-active');
    item.setAttribute('aria-current', 'page');

    const view = item.dataset.view;
    title.textContent = VIEW_TITLES[view];
    closeMenu();
    onViewChange(view);
  });

  // Phone menu: open/close the drawer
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
  menuBtn.addEventListener('click', () =>
    sidebar.classList.contains('is-open') ? closeMenu() : openMenu()
  );
  scrim.addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
}
