/**
 * QzCalendar Canvas helper (Cloudflare Worker)
 *
 * Browsers don't let a website read Canvas's calendar file directly (CORS),
 * so this tiny Worker fetches it for QzCalendar and hands it back.
 * - It only fetches Canvas calendar feed links (nothing else).
 * - It only answers QzCalendar's own website (and Live Server for testing).
 * - It doesn't save or log anything.
 */

const ALLOWED_ORIGINS = [
  'https://qz-kaiz.github.io',   // the live QzCalendar site
  'http://127.0.0.1:5500',       // VS Code Live Server
  'http://localhost:5500',
];

const FEED_LINK = /^https:\/\/[^\/?#]+\/feeds\/calendars\/[^\/?#]+\.ics$/i;

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Vary': 'Origin',
      'Cache-Control': 'no-store',
    };
    const reply = (body, status = 200) =>
      new Response(body, { status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } });

    if (request.method === 'OPTIONS') return reply('', 204);
    if (request.method !== 'GET') return reply('ERROR: Only GET is allowed.', 405);

    const url = new URL(request.url).searchParams.get('url') || '';
    if (!url) return reply('QzCalendar Canvas helper is running. ✓');
    if (!FEED_LINK.test(url)) return reply('ERROR: That is not a Canvas calendar feed link.', 400);

    const res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'QzCalendar-Canvas-Helper' } });
    if (!res.ok) return reply(`ERROR: Canvas answered with code ${res.status}.`, 502);
    return reply(await res.text());
  },
};
