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

/** Does this look like a helper link? (A Cloudflare Worker, or a Google Apps Script web app.) */
export function looksLikeHelperLink(link) {
  const l = link.trim();
  return /^https:\/\/[\w-]+(\.[\w-]+)*\.workers\.dev\/?$/.test(l) ||
         /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(l);
}

async function viaHelper(helper, link) {
  let res;
  try {
    const base = helper.trim().replace(/\/$/, '');
    const sep = base.endsWith('/exec') ? '?' : '/?'; // Google links end in /exec; Workers links are a bare domain
    res = await fetch(`${base}${sep}url=${encodeURIComponent(link)}`, { cache: 'no-store' });
  } catch {
    // Most common cause: the deployment isn't set to "Who has access: Anyone", so Google
    // answers with a sign-in page the browser isn't allowed to read. (Or a filter blocks Google Scripts.)
    throw new Error('Couldn\u2019t reach your Canvas helper. Open the helper link in a new tab: it should say "helper is running". If a school filter blocks it, use Upload instead.');
  }
  const text = await res.text();
  if (!res.ok || text.startsWith('ERROR:')) {
    throw new Error(text.startsWith('ERROR:') ? `Canvas helper: ${text.slice(6).trim()}` : "Your Canvas helper didn't answer properly. Check it in Settings → Canvas.");
  }
  if (!/BEGIN:VCALENDAR/.test(text)) {
    throw new Error('Your Canvas helper answered, but not with a calendar. Re-check that you pasted the helper code and clicked Deploy.');
  }
  return text;
}

async function download(link) {
  const helper = getData().settings.canvasHelper;
  if (helper) return viaHelper(helper, link);

  // No helper yet: try Canvas directly (this usually gets blocked by the browser)
  try {
    const res = await fetch(link, { cache: 'no-store' });
    if (res.ok) return await res.text();
  } catch { /* blocked */ }
  throw new Error('NEEDS_HELPER');
}

/** Test a helper link with the saved Canvas link. Returns the number of assignments it sees. */
export async function testHelper(helper, link = getCanvasLink()) {
  const text = await viaHelper(helper, link);
  return (text.match(/UID:event-assignment-/g) || []).length;
}

/** Download and import. Returns the import summary, or throws an Error with a friendly message. */
export async function syncFromCanvas(link = getCanvasLink()) {
  if (!link) throw new Error('No Canvas link saved yet.');
  const text = await download(link);
  return importCanvasICS(text);
}
