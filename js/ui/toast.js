// toast.js: small pop-up messages at the bottom of the screen (like "Deleted. Undo")

let region;

export function showToast(message, { actionLabel, onAction, duration = 5000 } = {}) {
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
  }
  // A pop-up window blocks clicks on everything behind it, so show toasts inside it when one is open
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  if (region.parentElement !== host) host.append(region);

  const toast = document.createElement('div');
  toast.className = 'toast';
  const text = document.createElement('span');
  text.textContent = message;
  toast.append(text);

  const close = () => {
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 200);
  };

  if (actionLabel) {
    const btn = document.createElement('button');
    btn.className = 'toast-action';
    btn.textContent = actionLabel;
    btn.addEventListener('click', () => { onAction?.(); close(); });
    toast.append(btn);
  }

  region.append(toast);
  setTimeout(close, duration);
}
