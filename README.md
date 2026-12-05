# QzCalendar

A simple, colorful planner that helps high schoolers keep track of assignments, tests and their workload.

**Live app:** https://qz-kaiz.github.io/QzCalendar/ (hosted on GitHub Pages; every push to `main` updates it within a minute or two)

## Run it on your computer

1. Open this folder in VS Code (File → Open Folder…).
2. Install the **Live Server** extension (Extensions panel → search "Live Server").
3. Right-click `index.html` → **Open with Live Server**. The app opens in your browser.

You need Live Server (or any local web server) because the app uses JavaScript modules, which browsers won't load from a double-clicked file.

## Folder layout

| Path | What it does |
| --- | --- |
| `index.html` | The one page the app lives on |
| `css/base.css` | Colors, fonts, light/dark themes |
| `css/layout.css` | Top bar, sidebar, main area |
| `css/components.css` | Buttons, inputs, task cards, forms |
| `js/main.js` | Starts the app and connects the pieces |
| `js/store.js` | Saves and loads data (the only file that touches browser storage), backup export/import |
| `js/tasks.js` | Add, edit, complete, delete assignments; views, sorting, grouping, filters |
| `js/classes.js` | Add, rename, recolor, remove classes |
| `js/dates.js` | Due-date helpers ("Today", "Tomorrow", ...) |
| `js/ui/taskList.js` | Draws the assignment list, sort/filter bar and summary line |
| `js/ui/taskPanel.js` | The details panel that slides in when you click an assignment |
| `js/ui/sidebar.js` | Views, class list and the phone menu |
| `js/ui/classDialog.js` | The "Manage classes" window |
| `js/ui/settingsDialog.js` | Settings and backup window |
| `js/ui/theme.js`, `js/ui/toast.js` | Light/dark mode, pop-up messages |
| `js/ui/tabs.js` | Switching between the List and Calendar tabs |
| `js/ui/calendar.js` | The Day, Week and 2-Week calendar, its filters and keyboard controls |
| `js/ui/dayPanel.js` | The side panel that opens when you click a day |
| `css/calendar.css` | Calendar styles |

## Features so far (Phase 1)

- Add: click the big **Add assignment** button (or press **N**) to open a pop-up with title, due date, class and type
- Assignments grouped by Overdue, Today, Tomorrow, Next 7 days, Later
- Click an assignment for details: class, type, due time, priority, estimated time, checklist, notes
- Classes with colors, shown as a stripe on each assignment
- Sort by due date, priority, class or type; filter by type and priority
- Complete, delete (with Undo), show or hide completed
- Light and dark mode; respects "reduce motion"; works with the keyboard
- Backup: Settings → Download backup / Restore from backup

All data is stored in your own browser. Nothing is sent anywhere.

## Calendar (Phase 2)

- **List | Calendar** tabs share the same saved tasks, so they always match
- Day, Week and 2-Week views; weeks start on Monday; opens on this week
- Task bars use the class color (or a fixed cheerful color when there's no class); completed tasks are hidden
- Overdue bars are red with stripes, due-today bars are orange with a soft pulse; today's column has a rainbow border
- An overdue strip lists every overdue task, even from past weeks
- Click a day for its side panel (with quick add), click a bar for the details panel
- Keyboard: arrow keys move between days, **T** jumps to today, **Enter** opens a day, **Page Up/Down** changes week, **Esc** closes panels
- Class, type and priority filters work in both tabs
- On phones the days stack top to bottom

## Canvas import (Phase 3)

- First visit shows a welcome screen; it's also under **Settings → Canvas → Show welcome screen**
- Paste your Canvas **Calendar Feed** link (Canvas → Calendar → Calendar Feed), or upload the `.ics` file
- Imports assignments only; each course becomes a class; titles with test/quiz/exam/midterm/final become Tests
- Re-imports never duplicate (matched by Canvas id) and never overwrite your own edits
- Past-due Canvas work you haven't checked off is shown as **MISSING** (red, pinned to the top)
- Assignments deleted in Canvas show as "Removed from Canvas" for 3 days, then disappear
- The feed link is stored only in your browser and is left out of backup files

### Automatic refresh

Browsers block websites from reading Canvas directly (CORS), and Netlify is blocked by the school filter,
so a tiny free **Cloudflare Worker** fetches the feed: [`tools/canvas-helper-worker.js`](tools/canvas-helper-worker.js).
It only accepts Canvas calendar feed links, only answers QzCalendar's own site, and stores nothing.
Everyone shares one built-in helper (`DEFAULT_HELPER` in `js/canvas/canvasSync.js`), so users only paste their Calendar Feed link.
Someone who wants their own helper can paste its link in **Settings → Canvas → Advanced**. Keep the Worker's **Logs** turned off so feed links are never recorded.
QzCalendar refreshes when it opens, every 30 minutes, and when you come back to the tab.

(A Google Apps Script version is in `tools/canvas-helper.gs`, but Google kept answering "You need access" even with "Anyone" access, so the Worker is the recommended helper.)

| Path | What it does |
| --- | --- |
| `js/canvas/ics.js` | Reads `.ics` calendar files |
| `js/canvas/canvasImport.js` | Turns Canvas events into assignments (classes, types, edits, removals) |
| `js/canvas/canvasSync.js` | Downloads the feed (through the helper) |
| `js/canvas/autoRefresh.js` | Automatic refresh and the Canvas status in the sidebar |
| `js/ui/welcome.js`, `js/ui/canvasConnect.js` | Welcome screen and connecting Canvas |
| `tools/canvas-helper-worker.js` | The Cloudflare Worker helper (recommended) |
| `tools/canvas-helper.gs` | Google Apps Script helper (alternative) |
