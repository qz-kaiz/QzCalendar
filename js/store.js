// store.js: the ONLY file that reads or writes saved data.
// Everything else asks the store for data and tells it about changes.
// Keeping storage in one place means a sync feature could be added later
// by changing just this file.

const STORAGE_KEY = 'qz-data';
const VERSION = 1;

function emptyData() {
  return { version: VERSION, tasks: [], classes: [], settings: { showCompleted: false, sortBy: 'due', filterType: '', filterPriority: '', tab: 'list', calView: 'week', welcomed: false, canvasLastSync: null } };
}

let data = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyData();
    const parsed = JSON.parse(raw);
    return { ...emptyData(), ...parsed, settings: { ...emptyData().settings, ...parsed.settings } };
  } catch (err) {
    console.error('Could not read saved data, starting fresh.', err);
    return emptyData();
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

/** Read the current data. Treat it as read-only; use update() to change it. */
export function getData() {
  return data;
}

/**
 * Change the data. Pass a function that edits a draft copy.
 * Example: update(d => { d.tasks.push(newTask); })
 */
export function update(change) {
  const draft = structuredClone(data);
  change(draft);
  data = draft;
  save();
  listeners.forEach((fn) => fn(data));
}

/** Run a function every time the data changes. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Everything as a JSON string, for the backup file. */
export function exportJSON() {
  return JSON.stringify({ app: 'QzCalendar', exportedAt: new Date().toISOString(), ...data }, null, 2);
}

/**
 * Check a backup file's text. Returns the data if it looks right, or throws an Error
 * with a friendly message if it doesn't.
 */
export function parseBackup(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { throw new Error("That file isn't a QzCalendar backup (it couldn't be read)."); }
  if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.classes)) {
    throw new Error("That file isn't a QzCalendar backup (it's missing tasks or classes).");
  }
  if (parsed.version > VERSION) {
    throw new Error('That backup was made by a newer version of QzCalendar.');
  }
  const { app, exportedAt, ...rest } = parsed;
  return { ...emptyData(), ...rest, settings: { ...emptyData().settings, ...rest.settings } };
}

/** Replace ALL data with the given data (used by Import). */
export function replaceAll(newData) {
  update((d) => {
    Object.keys(d).forEach((k) => delete d[k]);
    Object.assign(d, newData);
  });
}

// ----- Canvas feed link -----
// Kept in its own spot (not with your tasks) so it's never included in backup files.
const CANVAS_LINK_KEY = 'qz-canvas-link';

export function getCanvasLink() {
  return localStorage.getItem(CANVAS_LINK_KEY) || '';
}

export function setCanvasLink(link) {
  localStorage.setItem(CANVAS_LINK_KEY, link);
}

/** Make a unique id for a new task or class. */
export function newId() {
  return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
}
