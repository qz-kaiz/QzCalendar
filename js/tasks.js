// tasks.js: everything you can do to an assignment (add, edit, complete, delete)
// plus helpers that decide which tasks belong in which view.

import { getData, update, newId } from './store.js';
import { daysFromToday } from './dates.js';

export function addTask(fields) {
  const now = new Date().toISOString();
  const task = {
    id: newId(),
    title: fields.title.trim(),
    dueDate: fields.dueDate || null, // "YYYY-MM-DD"
    dueTime: fields.dueTime || null, // "HH:MM"
    classId: fields.classId || null,
    type: fields.type || 'homework',
    priority: fields.priority || 'normal', // low | normal | high
    estimateMin: fields.estimateMin || null,
    notes: fields.notes || '',
    subtasks: fields.subtasks || [],
    completed: false,
    completedAt: null,
    source: 'manual',
    createdAt: now,
    updatedAt: now,
  };
  update((d) => { d.tasks.push(task); });
  return task;
}

// Fields that Canvas fills in. When you change one on a Canvas task, Canvas stops overwriting it.
export const CANVAS_FIELDS = ['title', 'dueDate', 'dueTime', 'classId', 'type'];

export function editTask(id, changes) {
  update((d) => {
    const task = d.tasks.find((t) => t.id === id);
    if (!task) return;
    if (task.source === 'canvas') {
      const edited = new Set(task.editedFields || []);
      Object.keys(changes).forEach((k) => { if (CANVAS_FIELDS.includes(k)) edited.add(k); });
      task.editedFields = [...edited];
    }
    Object.assign(task, changes, { updatedAt: new Date().toISOString() });
  });
}

export function toggleComplete(id) {
  const task = getData().tasks.find((t) => t.id === id);
  if (!task) return;
  editTask(id, { completed: !task.completed, completedAt: task.completed ? null : new Date().toISOString() });
}

export function deleteTask(id) {
  update((d) => { d.tasks = d.tasks.filter((t) => t.id !== id); });
}

export function restoreTask(task) {
  update((d) => { d.tasks.push(task); });
}

// ----- Views -----

export function isOverdue(task) {
  return !task.completed && !task.removedAt && task.dueDate && daysFromToday(task.dueDate) < 0;
}

/**
 * "Missing" = a Canvas assignment that's 2+ days past due and that you haven't checked off.
 * (Canvas's calendar feed can't tell us whether you actually turned it in, so we give you
 * a couple of days to tap "Turned in" before showing the big red warning.)
 */
export const MISSING_AFTER_DAYS = 2;

export function isMissing(task) {
  return task.source === 'canvas' && isOverdue(task) && daysFromToday(task.dueDate) <= -MISSING_AFTER_DAYS;
}

/** A Canvas assignment that just passed its due date: we ask "did you submit?" before calling it missing. */
export function isPastDue(task) {
  return task.source === 'canvas' && isOverdue(task) && !isMissing(task);
}

const VIEW_FILTERS = {
  all: () => true,
  // Only things due today (overdue and missing work lives in the Overdue view)
  today: (t) => t.dueDate && daysFromToday(t.dueDate) === 0,
  upcoming: (t) => t.dueDate && daysFromToday(t.dueDate) > 0,
  overdue: (t) => isOverdue(t),
};

export function tasksForView(view, tasks = getData().tasks) {
  tasks = tasks.filter((t) => !t.removedAt); // removed-from-Canvas tasks are shown separately
  if (view.startsWith('class:')) {
    const classId = view.slice(6);
    return tasks.filter((t) => t.classId === classId);
  }
  return tasks.filter(VIEW_FILTERS[view] || VIEW_FILTERS.all);
}

export function countForView(view) {
  return tasksForView(view).filter((t) => !t.completed).length;
}

/** Sort: earliest due first, then by time, then high priority first; no date goes last. */
export function sortByDue(a, b) {
  if (a.dueDate !== b.dueDate) {
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate < b.dueDate ? -1 : 1;
  }
  const at = a.dueTime || '99:99';
  const bt = b.dueTime || '99:99';
  if (at !== bt) return at < bt ? -1 : 1;
  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
}

const PRIORITY_RANK = { high: 0, normal: 1, low: 2 };
const TYPE_ORDER = ['test', 'quiz', 'project', 'homework', 'reading'];
const TYPE_NAMES = { homework: '📝 Homework', test: '🎯 Tests', quiz: '❓ Quizzes', project: '🛠️ Projects', reading: '📖 Reading' };

/** Put tasks into labeled groups based on the chosen sort. Inside each group, earliest due first. */
export function groupTasks(tasks, sortBy, classes = getData().classes) {
  if (sortBy === 'priority') {
    return ['high', 'normal', 'low']
      .map((p) => ({ key: `p-${p}`, label: `${p[0].toUpperCase() + p.slice(1)} priority`, tasks: tasks.filter((t) => t.priority === p).sort(sortByDue) }))
      .filter((g) => g.tasks.length);
  }
  if (sortBy === 'class') {
    const groups = classes.map((c) => ({ key: `c-${c.id}`, label: c.name, color: c.color, tasks: tasks.filter((t) => t.classId === c.id).sort(sortByDue) }));
    const ids = new Set(classes.map((c) => c.id));
    groups.push({ key: 'c-none', label: 'No class', tasks: tasks.filter((t) => !ids.has(t.classId)).sort(sortByDue) });
    return groups.filter((g) => g.tasks.length);
  }
  if (sortBy === 'type') {
    return TYPE_ORDER
      .map((type) => ({ key: `t-${type}`, label: TYPE_NAMES[type], tasks: tasks.filter((t) => t.type === type).sort(sortByDue) }))
      .filter((g) => g.tasks.length);
  }
  return groupByDue(tasks);
}

/** Apply the Type and Priority filters. */
export function applyFilters(tasks, { filterType, filterPriority }) {
  return tasks.filter((t) => (!filterType || t.type === filterType) && (!filterPriority || t.priority === filterPriority));
}

/** Put tasks into labeled groups: Overdue, Today, Tomorrow, This week, Later, No due date. */
export function groupByDue(tasks) {
  const groups = [
    { key: 'overdue', label: 'Overdue', tasks: [] },
    { key: 'today', label: 'Today', tasks: [] },
    { key: 'tomorrow', label: 'Tomorrow', tasks: [] },
    { key: 'week', label: 'Next 7 days', tasks: [] },
    { key: 'later', label: 'Later', tasks: [] },
    { key: 'none', label: 'No due date', tasks: [] },
  ];
  const byKey = Object.fromEntries(groups.map((g) => [g.key, g]));
  for (const task of [...tasks].sort(sortByDue)) {
    if (!task.dueDate) { byKey.none.tasks.push(task); continue; }
    const diff = daysFromToday(task.dueDate);
    if (diff < 0) byKey.overdue.tasks.push(task);
    else if (diff === 0) byKey.today.tasks.push(task);
    else if (diff === 1) byKey.tomorrow.tasks.push(task);
    else if (diff < 7) byKey.week.tasks.push(task);
    else byKey.later.tasks.push(task);
  }
  return groups.filter((g) => g.tasks.length);
}
