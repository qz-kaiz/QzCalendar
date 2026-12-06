// canvasImport.js: turns Canvas calendar events into QzCalendar assignments.
//
// Rules (from the Phase 3 plan):
// - Only assignments are imported (their ids start with "event-assignment-").
// - Each Canvas course becomes a class automatically.
// - Re-importing updates existing tasks instead of adding copies (matched by Canvas id),
//   and never overwrites anything you changed yourself.
// - If an assignment disappears from Canvas, it's marked "removed" and deleted 3 days later.

import { getData, update, newId } from '../store.js';
import { CLASS_COLORS } from '../classes.js';
import { inImportRange, daysFromToday } from '../dates.js';
import { CANVAS_FIELDS } from '../tasks.js';
import { parseICS } from './ics.js';

const REMOVED_DAYS = 3;
// Assignments that were due more than a week ago when they first show up are probably already
// turned in (the feed can't tell us), so they start checked off. You can always uncheck them.
const ASSUME_DONE_AFTER_DAYS = 7;
const TEST_WORDS = /\b(test|exam|quiz|midterm|final|assessment|unit test|chapter test)s?\b/i;

/** "Lab report [AP Biology]" -> { title: "Lab report", course: "AP Biology" }. Handles brackets inside the course name. */
export function splitTitle(summary) {
  const text = summary.trim();
  if (text.endsWith(']')) {
    let depth = 0;
    for (let i = text.length - 1; i >= 0; i--) {
      if (text[i] === ']') depth++;
      else if (text[i] === '[' && --depth === 0) {
        const title = text.slice(0, i).trim();
        const course = text.slice(i + 1, -1).trim();
        if (title && course) return { title, course };
        break;
      }
    }
  }
  return { title: text, course: null };
}

export function guessType(title) {
  return TEST_WORDS.test(title) ? 'test' : 'homework';
}

/**
 * Import Canvas .ics text. Returns a summary like { added: 3, updated: 1, removed: 0, classesAdded: 2 }.
 * Throws a friendly Error if the file doesn't look like a calendar.
 */
export function importCanvasICS(text) {
  if (!/BEGIN:VCALENDAR/i.test(text)) {
    throw new Error("That doesn't look like a calendar file. Make sure it's the .ics file from Canvas.");
  }
  const events = parseICS(text).filter((e) => e.uid.startsWith('event-assignment-'));
  const summary = { added: 0, updated: 0, removed: 0, classesAdded: 0, total: events.length };
  const now = new Date().toISOString();

  update((d) => {
    const seen = new Set();

    for (const event of events) {
      seen.add(event.uid);
      const { title, course } = splitTitle(event.summary || 'Untitled assignment');
      if (!inImportRange(event.start.date)) continue; // older than a semester, or too far ahead

      const classId = course ? findOrCreateClass(d, course, summary) : null;
      const fromCanvas = { title, dueDate: event.start.date, dueTime: event.start.time, classId, type: guessType(title) };
      const existing = d.tasks.find((t) => t.canvasUid === event.uid);

      const description = cleanDescription(event.description);

      if (!existing) {
        const assumeDone = daysFromToday(event.start.date) < -ASSUME_DONE_AFTER_DAYS;
        d.tasks.push({
          id: newId(),
          ...fromCanvas,
          priority: 'normal',
          estimateMin: null,
          notes: '',
          subtasks: [],
          completed: assumeDone,
          completedAt: assumeDone ? now : null,
          autoCompleted: assumeDone,
          source: 'canvas',
          canvasDescription: description,
          canvasUid: event.uid,
          canvasUrl: event.url || null,
          editedFields: [],
          removedAt: null,
          createdAt: now,
          updatedAt: now,
        });
        summary.added++;
        continue;
      }

      // Update only the fields you haven't changed yourself
      let changed = false;
      for (const key of CANVAS_FIELDS) {
        if (existing.editedFields?.includes(key)) continue;
        if (existing[key] !== fromCanvas[key]) { existing[key] = fromCanvas[key]; changed = true; }
      }
      if (event.url && existing.canvasUrl !== event.url) existing.canvasUrl = event.url;
      if ((existing.canvasDescription || '') !== description) existing.canvasDescription = description;
      if (existing.removedAt) { existing.removedAt = null; changed = true; } // it came back
      if (changed) { existing.updatedAt = now; summary.updated++; }
    }

    // Anything from Canvas that's no longer in the feed gets marked as removed
    for (const task of d.tasks) {
      if (task.source === 'canvas' && !task.removedAt && !seen.has(task.canvasUid)) {
        task.removedAt = now;
        summary.removed++;
      }
    }
    cleanUpRemoved(d);
    d.settings.canvasLastSync = now;
  });

  return summary;
}

/** Canvas descriptions can be long; keep a readable chunk. */
function cleanDescription(text) {
  const t = (text || '').replace(/\n{3,}/g, '\n\n').trim();
  return t.length > 1500 ? `${t.slice(0, 1500).trimEnd()}…` : t;
}

/**
 * One-time fix for assignments imported before the "assume done" rule:
 * Canvas work more than a week past due that was never checked off gets checked off.
 */
export function applyAssumeDoneOnce() {
  if (getData().settings.assumeDoneApplied) return;
  update((d) => {
    const now = new Date().toISOString();
    for (const t of d.tasks) {
      if (t.source === 'canvas' && !t.completed && !t.removedAt && t.dueDate && daysFromToday(t.dueDate) < -ASSUME_DONE_AFTER_DAYS) {
        t.completed = true; t.completedAt = now; t.autoCompleted = true;
      }
    }
    d.settings.assumeDoneApplied = true;
  });
}

/** Delete tasks that were removed from Canvas more than 3 days ago. */
function cleanUpRemoved(d) {
  const cutoff = Date.now() - REMOVED_DAYS * 86400000;
  d.tasks = d.tasks.filter((t) => !t.removedAt || new Date(t.removedAt).getTime() > cutoff);
}

/** Run the 3-day clean-up on its own (when the app opens). */
export function cleanUpRemovedTasks() {
  const cutoff = Date.now() - REMOVED_DAYS * 86400000;
  if (getData().tasks.some((t) => t.removedAt && new Date(t.removedAt).getTime() <= cutoff)) {
    update(cleanUpRemoved);
  }
}

function findOrCreateClass(d, course, summary) {
  // Match by the Canvas course name we saved, so renaming the class in QzCalendar is fine
  let cls = d.classes.find((c) => c.canvasName === course) ||
            d.classes.find((c) => !c.canvasName && c.name.toLowerCase() === course.toLowerCase());
  if (cls) {
    cls.canvasName = course;
    return cls.id;
  }
  // Skip red, so a class never looks like a "missing" warning
  const palette = CLASS_COLORS.filter((c) => c.name !== 'Red');
  const used = new Set(d.classes.map((c) => c.color));
  const color = (palette.find((c) => !used.has(c.value)) || palette[d.classes.length % palette.length]).value;
  cls = { id: newId(), name: course, color, canvasName: course };
  d.classes.push(cls);
  summary.classesAdded++;
  return cls.id;
}
