// ics.js: reads calendar files (.ics, the format Canvas's Calendar Feed uses).
// An .ics file is plain text: each event sits between BEGIN:VEVENT and END:VEVENT,
// with one "NAME;options:value" line per detail.

/** Turn .ics text into a list of events: { uid, summary, url, start: { date, time } } */
export function parseICS(text) {
  // Long lines are "folded": a line starting with a space continues the line above
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const events = [];
  let current = null;

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { current = {}; continue; }
    if (line === 'END:VEVENT') { if (current) events.push(current); current = null; continue; }
    if (!current) continue;

    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const [name, ...params] = line.slice(0, colon).split(';');
    const value = line.slice(colon + 1);
    const opts = Object.fromEntries(params.map((p) => p.split('=')));

    switch (name.toUpperCase()) {
      case 'UID': current.uid = value.trim(); break;
      case 'SUMMARY': current.summary = unescape(value); break;
      case 'URL': current.url = value.trim(); break;
      case 'DESCRIPTION': current.description = unescape(value); break;
      case 'DTSTART': current.start = parseDate(value, opts); break;
      case 'DUE': if (!current.start) current.start = parseDate(value, opts); break;
    }
  }
  return events.filter((e) => e.uid && e.start);
}

function unescape(value) {
  return value.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();
}

/**
 * Dates come in three shapes:
 *   20261205                -> an all-day date
 *   20261205T235900Z        -> a UTC time, converted to your local time
 *   20261205T235900 (+TZID) -> a time in some time zone (we use it as written)
 */
function parseDate(value, opts) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (opts.VALUE === 'DATE' || h === undefined) return { date: `${y}-${mo}-${d}`, time: null };
  if (z) {
    const local = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi));
    const pad = (n) => String(n).padStart(2, '0');
    return {
      date: `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}`,
      time: `${pad(local.getHours())}:${pad(local.getMinutes())}`,
    };
  }
  return { date: `${y}-${mo}-${d}`, time: `${h}:${mi}` };
}
