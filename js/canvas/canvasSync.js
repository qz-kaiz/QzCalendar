// canvasSync.js: downloads your Canvas calendar using the saved feed link and imports it.
//
// Browsers usually won't let a website read another site's files (a safety rule called CORS),
// so we first try Canvas directly, and if that's blocked we go through your helper (Step 4).
// The link is private: it's never logged or shown in full.

import { getCanvasLink, getData } from '../store.js';
import { importCanvasICS } from './canvasImport.js';

/** Does this look like a Canvas Calendar Feed link? */
export function looksLikeFeedLink(link) {
  try {
    const url = new URL(link.trim());
    return url.protocol === 'https:' && /\/feeds\/calendars\/.+\.ics$/i.test(url.pathname);
  } catch {
    return false;
  }
}

/** Show only the end of the link, like "…/user_ab12…xy.ics" */
export function maskLink(link) {
  try {
    const url = new URL(link);
    const file = url.pathname.split('/').pop();
    return `${url.host}/…/${file.slice(0, 8)}…${file.slice(-6)}`;
  } catch {
    return 'saved link';
  }
}

async function download(link) {
  // 1) Try Canvas directly
  try {
    const res = await fetch(link, { cache: 'no-store' });
    if (res.ok) return await res.text();
  } catch { /* blocked by the browser: try the helper next */ }

  // 2) Try your helper, if you've set one up
  const helper = getData().settings.canvasHelper;
  if (helper) {
    const res = await fetch(`${helper}?url=${encodeURIComponent(link)}`, { cache: 'no-store' });
    if (res.ok) return await res.text();
    throw new Error("Your Canvas helper didn't answer. Check it in Settings → Canvas.");
  }
  throw new Error('NEEDS_HELPER');
}

/** Download and import. Returns the import summary, or throws an Error with a friendly message. */
export async function syncFromCanvas(link = getCanvasLink()) {
  if (!link) throw new Error('No Canvas link saved yet.');
  const text = await download(link);
  return importCanvasICS(text);
}
