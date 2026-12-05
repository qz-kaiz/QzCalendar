// classDialog.js: the "Manage classes" pop-up window.

import { getData, update } from '../store.js';
import { CLASS_COLORS, addClass, editClass, removeClass } from '../classes.js';
import { showToast } from './toast.js';

const dialog = document.getElementById('class-dialog');
const list = document.getElementById('class-rows');
const addForm = document.getElementById('add-class-form');
const addInput = document.getElementById('new-class-name');

export function initClassDialog() {
  document.getElementById('manage-classes').addEventListener('click', openClassDialog);
  dialog.querySelector('[data-close]').addEventListener('click', () => closeDialog());

  // Click on the dark area outside the box closes it
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDialog(); });

  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = addInput.value.trim();
    if (!name) return;
    addClass(name);
    addInput.value = '';
    renderRows();
    addInput.focus();
  });
}

export function openClassDialog() {
  renderRows();
  dialog.showModal();
  addInput.focus();
}

function closeDialog() {
  dialog.classList.add('is-closing');
  setTimeout(() => { dialog.classList.remove('is-closing'); dialog.close(); }, 150);
}

function renderRows() {
  const { classes, tasks } = getData();
  list.replaceChildren();

  if (!classes.length) {
    const p = document.createElement('li');
    p.className = 'empty-note';
    p.textContent = 'Add your first class below, like "AP Biology" or "English 11".';
    list.append(p);
  }

  for (const cls of classes) {
    const count = tasks.filter((t) => t.classId === cls.id).length;
    const li = document.createElement('li');
    li.className = 'class-row';
    li.innerHTML = `
      <button class="swatch-btn" type="button" aria-expanded="false"><span class="class-dot big"></span></button>
      <input type="text" class="class-name-input" maxlength="40">
      <span class="class-row-count"></span>
      <button class="icon-btn class-delete" type="button">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>
      </button>
      <div class="swatches" role="radiogroup" hidden></div>`;

    const swatchBtn = li.querySelector('.swatch-btn');
    const swatches = li.querySelector('.swatches');
    const nameInput = li.querySelector('.class-name-input');
    const del = li.querySelector('.class-delete');

    li.querySelector('.class-dot').style.background = cls.color;
    swatchBtn.setAttribute('aria-label', `Change color for ${cls.name}`);
    nameInput.value = cls.name;
    nameInput.setAttribute('aria-label', `Name of class ${cls.name}`);
    li.querySelector('.class-row-count').textContent = count === 1 ? '1 task' : `${count} tasks`;
    del.setAttribute('aria-label', `Remove ${cls.name}`);
    swatches.setAttribute('aria-label', `Color for ${cls.name}`);

    // Color choices
    for (const color of CLASS_COLORS) {
      const s = document.createElement('button');
      s.type = 'button';
      s.className = 'swatch';
      s.style.background = color.value;
      s.setAttribute('role', 'radio');
      s.setAttribute('aria-checked', String(color.value === cls.color));
      s.setAttribute('aria-label', color.name);
      s.title = color.name;
      s.addEventListener('click', () => { editClass(cls.id, { color: color.value }); renderRows(); });
      swatches.append(s);
    }
    swatchBtn.addEventListener('click', () => {
      swatches.hidden = !swatches.hidden;
      swatchBtn.setAttribute('aria-expanded', String(!swatches.hidden));
    });

    // Rename when you leave the box or press Enter
    const saveName = () => {
      const name = nameInput.value.trim();
      if (name && name !== cls.name) editClass(cls.id, { name });
      else nameInput.value = cls.name;
    };
    nameInput.addEventListener('blur', saveName);
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); } });

    // Remove, with Undo
    del.addEventListener('click', () => {
      const affected = getData().tasks.filter((t) => t.classId === cls.id).map((t) => t.id);
      removeClass(cls.id);
      renderRows();
      showToast(`Removed "${cls.name}"`, {
        actionLabel: 'Undo',
        onAction: () => {
          update((d) => {
            d.classes.push(cls);
            d.tasks.forEach((t) => { if (affected.includes(t.id)) t.classId = cls.id; });
          });
          if (dialog.open) renderRows();
        },
      });
    });

    list.append(li);
  }
}
