// canvasSync.js: downloads your Canvas calendar using the saved feed link and imports it.
//
// Browsers usually won't let a website read another site's files (a safety rule called CORS),
// so QzCalendar asks a tiny helper (a Cloudflare Worker) to fetch it. Everyone shares the
// built-in helper below; Settings → Canvas → Advanced lets someone use their own instead.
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

/** The shared helper every QzCalendar user goes through. Its code is tools/canvas-helper-worker.js. */
export const DEFAULT_HELPER = 'https://qzcalendar-helper.unnervinq.workers.dev';

/** The helper to use: your own if you set one in Advanced, otherwise the built-in one. */
export function getHelper() {
  return getData().settings.canvasHelper || DEFAULT_HELPER;
}

async function viaHelper(helper, link) {
  let res;
  try {
    const base = helper.trim().replace(/\/$/, '');
    const sep = base.endsWith('/exec') ? '?' : '/?'; // Google links end in /exec; Workers links are a bare domain
    res = await fetch(`${base}${sep}url=${encodeURIComponent(link)}`, { cache: 'no-store' });
  } catch {
    // No answer at all: offline, the helper is down, or a school filter blocks workers.dev
    throw new Error('Couldn\u2019t reach Canvas right now. Check your internet and try again. If it keeps happening (a school filter might be blocking it), use "Upload .ics file" in Settings → Canvas.');
  }
  const text = await res.text();
  if (!res.ok || text.startsWith('ERROR:')) {
    throw new Error(text.startsWith('ERROR:') ? `Canvas helper: ${text.slice(6).trim()}` : "The Canvas helper didn't answer properly. Try again in a minute.");
  }
  if (!/BEGIN:VCALENDAR/.test(text)) {
    throw new Error('The Canvas helper answered, but not with a calendar. Try again in a minute, or use Upload instead.');
  }
  return text;
}


/** Test a helper link with the saved Canvas link. Returns the number of assignments it sees. */
export async function testHelper(helper, link = getCanvasLink()) {
  const text = await viaHelper(helper, link);
  return (text.match(/UID:event-assignment-/g) || []).length;
}

/** Download and import. Returns the import summary, or throws an Error with a friendly message. */
export async function syncFromCanvas(link = getCanvasLink()) {
  if (!link) throw new Error('No Canvas link saved yet.');
  const text = await viaHelper(getHelper(), link);
  return importCanvasICS(text);
}
