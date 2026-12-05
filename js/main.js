// main.js: the starting point. It wires the pieces of the app together.

import { initTheme } from './ui/theme.js';
import { initSidebar } from './ui/sidebar.js';

initTheme();

initSidebar((view) => {
  // Step 2 will show the tasks for this view
  console.log('Switched to view:', view);
});

// Step 2 will make this actually save the assignment
document.getElementById('quick-add').addEventListener('submit', (event) => {
  event.preventDefault();
  console.log('Quick add (coming in step 2):', document.getElementById('qa-title').value);
});
