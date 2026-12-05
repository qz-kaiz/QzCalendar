// dates.js: small helpers for working with due dates.
// Dates are stored as plain text like "2026-12-05" so they never shift with time zones.

export function todayStr() {
  return toDateStr(new Date());
}

export function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateStr(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from today until the given date (negative = in the past). */
export function daysFromToday(str) {
  const ms = parseDateStr(str) - parseDateStr(todayStr());
  return Math.round(ms / 86400000);
}

/** Friendly label like "Today", "Tomorrow", "Fri", or "Dec 12". */
export function friendlyDate(str) {
  const diff = daysFromToday(str);
  const date = parseDateStr(str);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return date.toLocaleDateString(undefined, { weekday: 'long' });
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** "15:30" -> "3:30 PM" in the user's own format. */
export function friendlyTime(timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** Add (or subtract) whole days from a "YYYY-MM-DD" string. */
export function addDays(str, n) {
  const date = parseDateStr(str);
  date.setDate(date.getDate() + n);
  return toDateStr(date);
}

/** The Monday on or before the given date (weeks start on Monday). */
export function startOfWeek(str) {
  const day = parseDateStr(str).getDay(); // 0 = Sunday ... 6 = Saturday
  const back = (day + 6) % 7; // Monday -> 0, Sunday -> 6
  return addDays(str, -back);
}

export function isWeekend(str) {
  const day = parseDateStr(str).getDay();
  return day === 0 || day === 6;
}

/**
 * The range of dates the calendar and date pickers allow:
 * from about a month ago (starting on that week's Monday) to Dec 31 of next year.
 * It moves forward by itself, so it never runs out.
 */
export function dateLimits() {
  const y = new Date().getFullYear();
  return { min: startOfWeek(addDays(todayStr(), -31)), max: `${y + 1}-12-31` };
}

/**
 * Canvas imports reach further back (about one semester), so older missing work
 * still shows up in the list and the overdue strip.
 */
export function inImportRange(str) {
  return str >= addDays(todayStr(), -183) && str <= dateLimits().max;
}

export function inDateRange(str) {
  const { min, max } = dateLimits();
  return str >= min && str <= max;
}

/** Put the allowed range on every date box, so the picker only shows those dates. */
export function applyDateLimits(root = document) {
  const { min, max } = dateLimits();
  root.querySelectorAll('input[type="date"]').forEach((input) => { input.min = min; input.max = max; });
}
