// theme.js: light/dark mode toggle, remembered in the browser

const KEY = 'qz-theme';
const button = document.getElementById('theme-toggle');

export function initTheme() {
  updateLabel();
  button.addEventListener('click', () =>
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark')
  );
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(KEY, theme);
  updateLabel();
}

function updateLabel() {
  const isDark = document.documentElement.dataset.theme === 'dark';
  button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  button.title = isDark ? 'Light mode' : 'Dark mode';
}
