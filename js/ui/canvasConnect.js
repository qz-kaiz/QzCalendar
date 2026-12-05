// canvasConnect.js: shared bits for connecting Canvas (used by the welcome screen and Settings).

import { setCanvasLink } from '../store.js';
import { looksLikeFeedLink, syncFromCanvas } from '../canvas/canvasSync.js';
import { importCanvasICS } from '../canvas/canvasImport.js';

const HELP_HTML = `
  <ol class="canvas-steps">
    <li>Open <strong>Canvas</strong> and click <strong>Calendar</strong> in the left menu.</li>
    <li>At the bottom right, click <strong>Calendar Feed</strong>.</li>
    <li>Copy the link it shows and paste it below.</li>
  </ol>
  <p class="canvas-private">🔒 Treat this link like a password: anyone with it can see your Canvas calendar. QzCalendar keeps it only in this browser and leaves it out of backup files.</p>`;

/** Put the "how to find your link" steps into every spot that wants them. */
export function fillCanvasHelp() {
  document.querySelectorAll('[data-canvas-help]').forEach((el) => { el.innerHTML = HELP_HTML; });
}

/**
 * Save a pasted link and import from it.
 * Returns the import summary, or null if it couldn't (and shows the reason in errorEl).
 */
export async function connectWithLink(link, errorEl, button) {
  errorEl.hidden = true;
  link = link.trim();
  if (!looksLikeFeedLink(link)) {
    showError(errorEl, "That doesn't look like a Canvas Calendar Feed link. It should start with https:// and end with .ics.");
    return null;
  }
  setCanvasLink(link);
  const label = button?.textContent;
  if (button) { button.disabled = true; button.textContent = 'Importing…'; }
  try {
    return await syncFromCanvas(link);
  } catch (err) {
    if (err.message === 'NEEDS_HELPER') {
      showError(errorEl, 'Link saved! Your browser won’t let QzCalendar read Canvas directly, so for now open the link in a new tab to download the .ics file and use "upload" below. To make it automatic, set up the helper in Settings → Canvas (takes about 10 minutes).');
    } else {
      showError(errorEl, err.message || 'Something went wrong talking to Canvas. Try again in a minute.');
    }
    return null;
  } finally {
    if (button) { button.disabled = false; button.textContent = label; }
  }
}

/** Import from an uploaded .ics file. Returns the summary, or null on error. */
export async function importFromFile(file, errorEl) {
  errorEl.hidden = true;
  try {
    return importCanvasICS(await file.text());
  } catch (err) {
    showError(errorEl, err.message);
    return null;
  }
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

function showError(el, message) {
  el.textContent = message;
  el.hidden = false;
}
