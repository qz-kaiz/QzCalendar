// welcome.js: the first-time welcome screen (can be reopened from Settings).

import { getData, update, getCanvasLink } from '../store.js';
import { connectWithLink, importFromFile, describeImport } from './canvasConnect.js';

const dialog = document.getElementById('welcome-dialog');
const steps = [...dialog.querySelectorAll('.welcome-step')];
const form = document.getElementById('welcome-canvas-form');
const linkInput = document.getElementById('welcome-canvas-link');
const errorEl = document.getElementById('welcome-canvas-error');
const fileInput = document.getElementById('welcome-canvas-file');
const result = document.getElementById('welcome-result');

export function initWelcome() {
  dialog.querySelector('[data-next]').addEventListener('click', () => showStep(2));
  dialog.querySelector('[data-back]').addEventListener('click', () => showStep(1));
  dialog.querySelector('[data-skip]').addEventListener('click', finish);
  dialog.querySelector('[data-finish]').addEventListener('click', finish);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); finish(); }); // Esc = skip

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const summary = await connectWithLink(linkInput.value, errorEl, form.querySelector('button[type="submit"]'));
    if (summary) done(summary);
  });

  dialog.querySelector('[data-upload]').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    const summary = await importFromFile(file, errorEl);
    if (summary) done(summary);
  });

  // First visit? Say hello.
  if (!getData().settings.welcomed) openWelcome();
}

export function openWelcome() {
  linkInput.value = getCanvasLink();
  errorEl.hidden = true;
  showStep(1);
  if (!dialog.open) dialog.showModal();
}

function showStep(n) {
  steps.forEach((s) => { s.hidden = s.dataset.step !== String(n); });
  const target = steps[n - 1];
  (target.querySelector('input[type="url"]') || target.querySelector('.btn-primary'))?.focus();
}

function done(summary) {
  result.textContent = describeImport(summary).replace(/^Canvas: /, 'From Canvas: ');
  showStep(3);
}

function finish() {
  if (!getData().settings.welcomed) update((d) => { d.settings.welcomed = true; });
  dialog.classList.add('is-closing');
  setTimeout(() => { dialog.classList.remove('is-closing'); dialog.close(); }, 150);
}
