// autoRefresh.js: keeps Canvas assignments up to date by itself.
// It refreshes when the app opens, every 30 minutes while it's open,
// and when you come back to the tab after a while.

import { getData, getCanvasLink, subscribe } from '../store.js';
import { syncFromCanvas } from './canvasSync.js';
import { showToast } from '../ui/toast.js';

const EVERY_MS = 30 * 60 * 1000;
let busy = false;
let lastError = '';

const box = document.getElementById('canvas-sync');
const statusText = document.getElementById('canvas-sync-text');
const refreshBtn = document.getElementById('canvas-sync-btn');

/** Refresh now. quiet = don't pop up a message unless something changed. */
export async function refreshCanvas({ quiet = false } = {}) {
  if (busy || !getCanvasLink()) return;
  busy = true;
  lastError = '';
  renderStatus();
  try {
    const r = await syncFromCanvas();
    const changes = r.added + r.updated + r.removed;
    if (!quiet || r.added || r.removed) {
      showToast(changes ? `Canvas: ${[r.added && `${r.added} new`, r.updated && `${r.updated} updated`, r.removed && `${r.removed} removed`].filter(Boolean).join(', ')}` : 'Canvas is up to date');
    }
  } catch (err) {
    lastError = err.message === 'NEEDS_HELPER' ? 'Automatic refresh needs the helper (Settings → Canvas)' : err.message;
    if (!quiet) showToast(lastError);
  } finally {
    busy = false;
    renderStatus();
  }
}

function minutesSinceSync() {
  const last = getData().settings.canvasLastSync;
  return last ? (Date.now() - new Date(last).getTime()) / 60000 : Infinity;
}

export function startAutoRefresh() {
  refreshBtn.addEventListener('click', () => refreshCanvas());
  subscribe(renderStatus);
  renderStatus();

  const canAuto = () => getCanvasLink() && getData().settings.canvasHelper;
  if (canAuto() && minutesSinceSync() > 5) refreshCanvas({ quiet: true });
  setInterval(() => { if (canAuto()) refreshCanvas({ quiet: true }); }, EVERY_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && canAuto() && minutesSinceSync() > 30) refreshCanvas({ quiet: true });
  });
  setInterval(renderStatus, 60000); // keep "updated 5 min ago" fresh
}

/** The little Canvas status line at the bottom of the sidebar. */
function renderStatus() {
  const hasLink = Boolean(getCanvasLink());
  box.hidden = !hasLink;
  if (!hasLink) return;
  refreshBtn.disabled = busy;
  refreshBtn.classList.toggle('is-spinning', busy);
  box.classList.toggle('has-error', Boolean(lastError));
  if (busy) { statusText.textContent = 'Updating from Canvas…'; return; }
  if (lastError) { statusText.textContent = lastError; return; }
  const mins = minutesSinceSync();
  statusText.textContent = mins === Infinity ? 'Not updated yet'
    : mins < 1 ? 'Updated just now'
    : mins < 60 ? `Updated ${Math.round(mins)} min ago`
    : mins < 1440 ? `Updated ${Math.round(mins / 60)} h ago`
    : `Updated ${Math.round(mins / 1440)} days ago`;
}
