// tabs.js: switching between the List and Calendar tabs (remembered in settings).

import { getData, update } from '../store.js';

const tabs = [...document.querySelectorAll('.tab')];
const main = document.getElementById('main');

export function initTabs() {
  tabs.forEach((tab) => tab.addEventListener('click', () => selectTab(tab.dataset.tab)));

  // Left/right arrow keys move between tabs (standard for tab bars)
  document.querySelector('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = tabs.indexOf(document.activeElement);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    selectTab(next.dataset.tab);
    next.focus();
  });
  applyTab();
}

export function selectTab(name) {
  if (getData().settings.tab !== name) update((d) => { d.settings.tab = name; });
  applyTab();
}

export function currentTab() {
  return getData().settings.tab;
}

/** Show the right panel and highlight the right tab. */
export function applyTab() {
  const active = getData().settings.tab;
  for (const tab of tabs) {
    const on = tab.dataset.tab === active;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !on;
  }
  main.classList.toggle('is-calendar', active === 'calendar');
}
