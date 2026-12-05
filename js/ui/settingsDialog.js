// settingsDialog.js: display options and backup (download / restore) of all your data.

import { getData, update, exportJSON, parseBackup, replaceAll } from '../store.js';
import { toDateStr } from '../dates.js';
import { setTheme } from './theme.js';
import { showToast } from './toast.js';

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
}

function open() {
  showCompleted.checked = getData().settings.showCompleted;
  dark.checked = document.documentElement.dataset.theme === 'dark';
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
