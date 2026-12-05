// theme.js: light/dark mode toggle, remembered in the browser

const KEY = 'qz-theme';

export function initTheme() {
  const button = document.getElementById('theme-toggle');
  updateLabel(button);

  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem(KEY, next);
    updateLabel(button);
  });
}

function updateLabel(button) {
  const isDark = document.documentElement.dataset.theme === 'dark';
  button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  button.title = isDark ? 'Light mode' : 'Dark mode';
}
