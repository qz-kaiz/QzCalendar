// motion.js: small touches that make the interface feel alive.
// - Ripple: a soft circle spreads from where you click a button.
// - Tab pill: the highlight slides between List and Calendar.
// - Stagger: new cards appear one after another instead of all at once.
// Everything here is skipped when the system asks for reduced motion.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const RIPPLE_TARGETS = '.btn, .add-btn, .tab, .nav-item, .date-chip, .icon-btn';

export function initMotion() {
  initRipple();
  initTabPill();
  initStagger();
}

function initRipple() {
  document.addEventListener('pointerdown', (e) => {
    if (reduceMotion.matches || e.button !== 0) return;
    const target = e.target.closest?.(RIPPLE_TARGETS);
    if (!target || target.disabled) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    target.classList.add('has-ripple');
    target.append(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  });
}

function initTabPill() {
  const tabs = document.querySelector('.tabs');
  if (!tabs) return;
  const pill = document.createElement('span');
  pill.className = 'tab-pill';
  pill.setAttribute('aria-hidden', 'true');
  tabs.prepend(pill);
  tabs.classList.add('has-pill');

  const place = () => {
    const active = tabs.querySelector('[aria-selected="true"]');
    if (!active) return;
    pill.style.width = `${active.offsetWidth}px`;
    pill.style.transform = `translateX(${active.offsetLeft - 4}px)`; // 4px = the tabs' padding
  };
  place();
  new MutationObserver(place).observe(tabs, { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });
  window.addEventListener('resize', place);
  document.fonts?.ready.then(place);
}

function initStagger() {
  const area = document.getElementById('task-area');
  if (!area) return;
  new MutationObserver(() => {
    if (reduceMotion.matches) return;
    area.querySelectorAll('.task-card.is-new:not([data-staggered])').forEach((card, i) => {
      card.dataset.staggered = '';
      card.style.animationDelay = `${Math.min(i, 12) * 30}ms`;
    });
  }).observe(area, { childList: true, subtree: true });
}
