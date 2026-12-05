# QzCalendar

A simple, colorful planner that helps high schoolers keep track of assignments, tests and their workload.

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

## Features so far (Phase 1)

- Quick add: type a title, optionally pick a date, press Enter (or press **N** first to jump to the box)
- Assignments grouped by Overdue, Today, Tomorrow, Next 7 days, Later
- Click an assignment for details: class, type, due time, priority, estimated time, checklist, notes
- Classes with colors, shown as a stripe on each assignment
- Sort by due date, priority, class or type; filter by type and priority
- Complete, delete (with Undo), show or hide completed
- Light and dark mode; respects "reduce motion"; works with the keyboard
- Backup: Settings → Download backup / Restore from backup

All data is stored in your own browser. Nothing is sent anywhere.
