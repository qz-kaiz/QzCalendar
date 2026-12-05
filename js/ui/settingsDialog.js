// settingsDialog.js: display options and backup (download / restore) of all your data.

import { getData, update, exportJSON, parseBackup, replaceAll, getCanvasLink } from '../store.js';
import { toDateStr } from '../dates.js';
import { setTheme } from './theme.js';
import { showToast } from './toast.js';
import { connectWithLink, importFromFile, fillCanvasHelp, describeImport } from './canvasConnect.js';
import { maskLink, looksLikeHelperLink, testHelper, DEFAULT_HELPER } from '../canvas/canvasSync.js';
import { refreshCanvas } from '../canvas/autoRefresh.js';

const dialog = document.getElementById('settings-dialog');
const showCompleted = document.getElementById('set-show-completed');
const dark = document.getElementById('set-dark');
const fileInput = document.getElementById('import-file');
const confirmBox = document.getElementById('import-confirm');
const confirmText = document.getElementById('import-summary');
const errorText = document.getElementById('import-error');

let pending = null; // backup waiting for the user to confirm

export function initSettingsDialog() {
  document.getElementById('settings-btn').addEventListener('click', open);
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', resetImport);

  showCompleted.addEventListener('change', () => update((d) => { d.settings.showCompleted = showCompleted.checked; }));
  dark.addEventListener('change', () => setTheme(dark.checked ? 'dark' : 'light'));

  document.getElementById('export-btn').addEventListener('click', downloadBackup);
  document.getElementById('import-btn').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', readFile);
  document.getElementById('import-yes').addEventListener('click', () => {
    replaceAll(pending);
    const n = pending.tasks.length;
    resetImport();
    dialog.close();
    showToast(`Restored ${n} assignment${n === 1 ? '' : 's'} from backup`);
  });
  document.getElementById('import-no').addEventListener('click', resetImport);

  // Canvas: paste a link, or upload an .ics file
  fillCanvasHelp();
  const canvasForm = document.getElementById('settings-canvas-form');
  const canvasInput = document.getElementById('settings-canvas-link');
  const canvasError = document.getElementById('settings-canvas-error');
  canvasForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const summary = await connectWithLink(canvasInput.value, canvasError, canvasForm.querySelector('button[type="submit"]'));
    if (summary) { showToast(describeImport(summary)); canvasInput.value = ''; }
    renderCanvasStatus();
  });

  const canvasFile = document.getElementById('canvas-file');
  document.getElementById('canvas-upload-btn').addEventListener('click', () => canvasFile.click());
  canvasFile.addEventListener('change', async () => {
    const file = canvasFile.files[0];
    canvasFile.value = '';
    if (!file) return;
    const summary = await importFromFile(file, canvasError);
    if (summary) showToast(describeImport(summary));
    renderCanvasStatus();
  });

  // Automatic refresh helper
  const helperForm = document.getElementById('helper-form');
  const helperInput = document.getElementById('helper-link');
  const helperError = document.getElementById('helper-error');
  const helperOk = document.getElementById('helper-ok');
  helperForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    helperError.hidden = true;
    helperOk.hidden = true;
    const helper = helperInput.value.trim();
    if (!helper || helper.replace(/\/$/, '') === DEFAULT_HELPER) {
      update((d) => { delete d.settings.canvasHelper; });
      helperInput.value = '';
      helperOk.textContent = 'Using the built-in helper.';
      helperOk.hidden = false;
      return;
    }
    if (!looksLikeHelperLink(helper)) {
      helperError.textContent = 'That doesn\u2019t look like a helper link. It should look like https://qzcalendar-helper.yourname.workers.dev';
      helperError.hidden = false;
      return;
    }
    if (!getCanvasLink()) {
      helperError.textContent = 'Save your Canvas Calendar Feed link above first, then test your helper.';
      helperError.hidden = false;
      return;
    }
    const btn = helperForm.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = 'Testing…';
    try {
      const count = await testHelper(helper);
      update((d) => { d.settings.canvasHelper = helper; });
      helperOk.textContent = `It works! Your helper can see ${count} assignment${count === 1 ? '' : 's'}.`;
      helperOk.hidden = false;
      refreshCanvas();
    } catch (err) {
      helperError.textContent = err.message;
      helperError.hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = 'Save & test';
    }
  });
  document.getElementById('copy-helper').addEventListener('click', async (e) => {
    try {
      const code = await (await fetch('tools/canvas-helper-worker.js')).text();
      await navigator.clipboard.writeText(code);
      e.target.textContent = 'Copied ✓';
      setTimeout(() => { e.target.textContent = 'Copy helper code'; }, 2000);
    } catch {
      showToast('Couldn\u2019t copy. Use "view it" and copy the code from there.');
    }
  });

  document.getElementById('show-welcome').addEventListener('click', async () => {
    dialog.close();
    const { openWelcome } = await import('./welcome.js');
    openWelcome();
  });
}

function renderCanvasStatus() {
  const { settings, tasks } = getData();
  const el = document.getElementById('canvas-status');
  const link = getCanvasLink();
  const parts = [];
  if (link) parts.push(`✓ Link saved (${maskLink(link)})`);
  if (settings.canvasLastSync) {
    const count = tasks.filter((t) => t.source === 'canvas' && !t.removedAt).length;
    const when = new Date(settings.canvasLastSync).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    parts.push(`${count} assignment${count === 1 ? '' : 's'} from Canvas, last updated ${when}`);
  }
  const ownHelper = settings.canvasHelper && settings.canvasHelper.replace(/\/$/, '') !== DEFAULT_HELPER ? settings.canvasHelper : '';
  if (link) parts.push(ownHelper ? '✓ Updates automatically (your own helper)' : '✓ Updates automatically');
  el.textContent = parts.join(' · ');
  document.getElementById('helper-link').value = ownHelper;
  document.getElementById('settings-canvas-link').placeholder = link ? 'Paste a new link to replace the saved one' : 'Paste your Canvas Calendar Feed link';
}

function open() {
  showCompleted.checked = getData().settings.showCompleted;
  dark.checked = document.documentElement.dataset.theme === 'dark';
  renderCanvasStatus();
  dialog.showModal();
}

function downloadBackup() {
  const blob = new Blob([exportJSON()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `qzcalendar-backup-${toDateStr(new Date())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Backup downloaded. Keep it somewhere safe, like Google Drive.');
}

async function readFile() {
  const file = fileInput.files[0];
  fileInput.value = ''; // so picking the same file again still works
  if (!file) return;
  resetImport();
  try {
    pending = parseBackup(await file.text());
    const t = pending.tasks.length;
    const c = pending.classes.length;
    confirmText.textContent = `This backup has ${t} assignment${t === 1 ? '' : 's'} and ${c} class${c === 1 ? '' : 'es'}. Restoring it will replace everything currently in QzCalendar.`;
    confirmBox.hidden = false;
    document.getElementById('import-no').focus();
  } catch (err) {
    errorText.textContent = err.message;
    errorText.hidden = false;
  }
}

function resetImport() {
  pending = null;
  confirmBox.hidden = true;
  errorText.hidden = true;
}
