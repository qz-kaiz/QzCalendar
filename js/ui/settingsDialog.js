// settingsDialog.js: display options and backup (download / restore) of all your data.

import { getData, update, exportJSON, parseBackup, replaceAll } from '../store.js';
import { toDateStr } from '../dates.js';
import { setTheme } from './theme.js';
import { showToast } from './toast.js';
import { importCanvasICS } from '../canvas/canvasImport.js';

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

  // Canvas: upload an .ics file
  const canvasFile = document.getElementById('canvas-file');
  document.getElementById('canvas-upload-btn').addEventListener('click', () => canvasFile.click());
  canvasFile.addEventListener('change', async () => {
    const file = canvasFile.files[0];
    canvasFile.value = '';
    if (!file) return;
    try {
      const result = importCanvasICS(await file.text());
      showToast(describeImport(result));
    } catch (err) {
      showToast(err.message);
    }
    renderCanvasStatus();
  });
}

/** "Imported 12 new assignments and 3 classes from Canvas" */
export function describeImport({ added, updated, removed, classesAdded, total }) {
  if (!total) return 'No assignments found in that Canvas file.';
  const parts = [];
  if (added) parts.push(`${added} new assignment${added === 1 ? '' : 's'}`);
  if (classesAdded) parts.push(`${classesAdded} new class${classesAdded === 1 ? '' : 'es'}`);
  if (updated) parts.push(`${updated} updated`);
  if (removed) parts.push(`${removed} removed from Canvas`);
  return parts.length ? `Canvas: ${parts.join(', ')}` : 'Canvas: everything is already up to date';
}

function renderCanvasStatus() {
  const { settings, tasks } = getData();
  const el = document.getElementById('canvas-status');
  const count = tasks.filter((t) => t.source === 'canvas' && !t.removedAt).length;
  if (!settings.canvasLastSync) { el.textContent = ''; return; }
  const when = new Date(settings.canvasLastSync).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  el.textContent = `${count} assignment${count === 1 ? '' : 's'} from Canvas · last updated ${when}`;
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
