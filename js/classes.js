// classes.js: add, rename, recolor and remove classes (subjects).

import { getData, update, newId } from './store.js';

// Cheerful colors that look good in both light and dark mode
export const CLASS_COLORS = [
  { name: 'Red', value: '#ef4b5c' },
  { name: 'Orange', value: '#f5873a' },
  { name: 'Yellow', value: '#f2c230' },
  { name: 'Green', value: '#22b07d' },
  { name: 'Teal', value: '#1fb5c4' },
  { name: 'Blue', value: '#3d8bf2' },
  { name: 'Indigo', value: '#6b5cf0' },
  { name: 'Purple', value: '#a65ce0' },
  { name: 'Pink', value: '#e05bb6' },
  { name: 'Brown', value: '#a57a55' },
  { name: 'Gray', value: '#8a8d9f' },
];

/** Pick the first color no class is using yet, so new classes look different. */
function nextColor() {
  const used = new Set(getData().classes.map((c) => c.color));
  return (CLASS_COLORS.find((c) => !used.has(c.value)) || CLASS_COLORS[getData().classes.length % CLASS_COLORS.length]).value;
}

export function addClass(name, color = nextColor()) {
  const cls = { id: newId(), name: name.trim(), color };
  update((d) => { d.classes.push(cls); });
  return cls;
}

export function editClass(id, changes) {
  update((d) => {
    const cls = d.classes.find((c) => c.id === id);
    if (cls) Object.assign(cls, changes);
  });
}

/** Remove a class. Its assignments are kept, just without a class. */
export function removeClass(id) {
  update((d) => {
    d.classes = d.classes.filter((c) => c.id !== id);
    d.tasks.forEach((t) => { if (t.classId === id) t.classId = null; });
  });
}

export function getClass(id) {
  return getData().classes.find((c) => c.id === id) || null;
}
