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
| `js/store.js` | Saves and loads data (the only file that touches browser storage) |
| `js/ui/` | Code that draws things on screen |

All data is stored in your own browser. Nothing is sent anywhere.
