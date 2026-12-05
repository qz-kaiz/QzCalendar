/**
 * QzCalendar Canvas helper (Google Apps Script)
 *
 * Browsers don't let a website read Canvas's calendar file directly, so this tiny
 * script fetches it for QzCalendar. It runs in YOUR Google account and only fetches
 * Canvas calendar feed links (nothing else), and it doesn't save or log anything.
 */
function doGet(e) {
  var url = (e && e.parameter && e.parameter.url) || '';

  // Only allow Canvas calendar feed links, so nobody can use this helper for other sites
  if (!/^https:\/\/[^\/?#]+\/feeds\/calendars\/[^\/?#]+\.ics$/i.test(url)) {
    return text_('ERROR: That is not a Canvas calendar feed link.');
  }

  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  if (res.getResponseCode() !== 200) {
    return text_('ERROR: Canvas answered with code ' + res.getResponseCode() + '.');
  }
  return text_(res.getContentText());
}

function text_(body) {
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.TEXT);
}
