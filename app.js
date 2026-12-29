const PAGES = ['overview', 'experience', 'projects', 'skills', 'credentials', 'contact'];

const BUDDY_LINES = {
  overview: [
    "Hi! I'm Shano",
    'MDM & Golden Records',
    'Click any tab above!',
  ],
  experience: [
    'MDM Dev @ InfaWorx!',
    'IDMC, CDI & CDQ daily',
    'Started as Python Intern',
  ],
  projects: [
    'Check CureConnect & ML!',
    '14 interactive ML labs',
    'Click GitHub to explore',
  ],
  skills: [
    'IDMC · CDQ · Databricks',
    'SQL + Python + Scikit-learn',
    'Data quality first!',
  ],
  credentials: [
    'Tap View Certificate!',
    'B.Tech IT · 2022–2026',
    'ISO 9001:2015 verified',
  ],
  contact: [
    "Let's connect!",
    'Email or GitHub anytime',
    'Grab my CV PDF too',
  ],
};

const HOP_LINES = [
  'Hey there! 👋',
  'Want clean data?',
  'Try the tabs above!',
  'Nice click! ✨',
];

let activePage = 'overview';
let mobileNavController = null;
let buddyController = null;

function resolvePageFromHash() {
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return PAGES.includes(raw) ? raw : 'overview';
}

function setActivePage(pageKey, { updateHash = true, notifyBuddy = true } = {}) {
  const target = PAGES.includes(pageKey) ? pageKey : 'overview';
  activePage = target;
  document.body.dataset.page = target;

  document.querySelectorAll('.page-view').forEach((section) => {
    const isTarget = section.dataset.page === target;
    section.hidden = !isTarget;
    section.classList.toggle('is-active', isTarget);
    if (isTarget) {
      // Restart page transition smoothly
      section.style.animation = 'none';
      void section.offsetHeight;
      section.style.animation = '';
    }
  });

  document.querySelectorAll('[data-nav-page]').forEach((el) => {
    const isNav = el.classList.contains('nav-link') || el.classList.contains('mobile-link');
    if (isNav) {
      const match = el.dataset.navPage === target;
      el.classList.toggle('is-active', match);
      if (match) {
        el.setAttribute('aria-current', 'page');
      } else {
        el.removeAttribute('aria-current');
      }
    }
  });

  if (updateHash && window.location.hash !== `#${target}`) {
    window.history.pushState(null, '', `#${target}`);
  }

  window.scrollTo({ top: 0, behavior: 'auto' });

  if (mobileNavController) {
    mobileNavController.close();
  }

  if (notifyBuddy && buddyController) {
    buddyController.onPageChange(target);
  }
}

function initRouter() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-nav-page]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const page = link.dataset.navPage;
    setActivePage(page, { updateHash: true, notifyBuddy: true });
  });

  window.addEventListener('hashchange', () => {
    const page = resolvePageFromHash();
    if (page !== activePage) {
      setActivePage(page, { updateHash: false, notifyBuddy: true });
    }
  });

  const initial = resolvePageFromHash();
  setActivePage(initial, { updateHash: false, notifyBuddy: false });
  if (!window.location.hash) {
    window.history.replaceState(null, '', `#${initial}`);
  }
}

function initMobileNav() {
  const toggle = document.getElementById('menu-toggle');
  const nav = document.getElementById('mobile-nav');

  function setOpen(open) {
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    nav.hidden = !open;
  }

  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    setOpen(!open);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !nav.hidden) {
      setOpen(false);
    }
  });

  return {
    close: () => setOpen(false),
  };
}

function initCertModal() {
  const modal = document.getElementById('cert-modal');
  const closeBtn = document.getElementById('cert-modal-close');
  let lastTrigger = null;

  function openModal(trigger) {
    lastTrigger = trigger;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastTrigger) lastTrigger.focus();
  }

  document.querySelectorAll('.open-cert-btn').forEach((btn) => {
    btn.addEventListener('click', () => openModal(btn));
  });

  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });
}

function initCopyEmail() {
  const btn = document.getElementById('copy-email-btn');
  const label = document.getElementById('copy-email-label');
  const status = document.getElementById('copy-status');
  const email = 'shanoofficial01@gmail.com';
  let timer = null;

  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    label.textContent = 'Copied!';
    status.textContent = 'Copied shanoofficial01@gmail.com to clipboard.';
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      label.textContent = 'Copy Email Address';
      status.textContent = '';
    }, 2600);
  });
}

/* =========================================================
   ROAMING CARTOON SHANO COMPANION ENGINE
   Note: Base sprite naturally walks LEFT; scaleX(-1) faces RIGHT.
   ========================================================= */
function initCartoonBuddy() {
  const buddy = document.getElementById('cartoon-buddy');
  const sprite = document.getElementById('buddy-sprite');
  const bubble = document.getElementById('buddy-bubble');
  const toggleBtn = document.getElementById('buddy-toggle-btn');
  const toggleLabel = document.getElementById('buddy-toggle-label');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paused = prefersReduced;
  let moveTimer = null;
  let walkDoneTimer = null;
  let bubbleTimer = null;
  let hopTimer = null;
  let lineIndex = 0;
  let hopIndex = 0;

  let curX = 0;
  let curY = 0;

  function getBounds() {
    const bw = buddy.offsetWidth || 72;
    const bh = buddy.offsetHeight || 132;
    const minX = 16;
    const maxX = Math.max(minX + 40, window.innerWidth - bw - 16);
    const minY = Math.min(window.innerHeight - bh - 28, 128);
    const maxY = Math.max(minY + 20, window.innerHeight - bh - 28);
    return { minX, maxX, minY, maxY };
  }

  function updateBubbleAlignment(x) {
    bubble.classList.remove('align-left', 'align-right');
    if (x < 96) {
      bubble.classList.add('align-left');
    } else if (x > window.innerWidth - 150) {
      bubble.classList.add('align-right');
    }
  }

  function showBubble(text, duration = 3000) {
    if (bubbleTimer) clearTimeout(bubbleTimer);
    bubble.textContent = text;
    updateBubbleAlignment(curX);
    bubble.classList.add('is-visible');
    bubbleTimer = setTimeout(() => {
      bubble.classList.remove('is-visible');
    }, duration);
  }

  function placeImmediate(x, y) {
    const b = getBounds();
    curX = Math.max(b.minX, Math.min(b.maxX, x));
    curY = Math.max(b.minY, Math.min(b.maxY, y));
    buddy.style.transition = 'none';
    buddy.style.transform = `translate3d(${Math.round(curX)}px, ${Math.round(curY)}px, 0)`;
    updateBubbleAlignment(curX);
  }

  function pickNextWaypoint() {
    const b = getBounds();
    const spanX = b.maxX - b.minX;
    const spanY = b.maxY - b.minY;
    // Prefer a noticeable stroll distance across the interface
    let targetX = b.minX + Math.random() * spanX;
    let targetY = b.minY + Math.random() * spanY;
    for (let i = 0; i < 6; i += 1) {
      const dist = Math.hypot(targetX - curX, targetY - curY);
      if (dist > Math.min(260, spanX * 0.42)) break;
      targetX = b.minX + Math.random() * spanX;
      targetY = b.minY + Math.random() * spanY;
    }
    return { x: targetX, y: targetY };
  }

  function walkTo(targetX, targetY, durationMs) {
    const b = getBounds();
    const tx = Math.max(b.minX, Math.min(b.maxX, targetX));
    const ty = Math.max(b.minY, Math.min(b.maxY, targetY));
    const dx = tx - curX;

    // Sprite naturally faces left; flip horizontally when moving right
    sprite.classList.toggle('is-facing-right', dx > 4);

    buddy.classList.remove('is-idle');
    buddy.classList.add('is-walking');
    buddy.style.transition = `transform ${durationMs}ms cubic-bezier(0.36, 0.08, 0.24, 1)`;
    curX = tx;
    curY = ty;
    buddy.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;
    updateBubbleAlignment(tx);

    if (walkDoneTimer) clearTimeout(walkDoneTimer);
    walkDoneTimer = setTimeout(() => {
      buddy.classList.remove('is-walking');
      buddy.classList.add('is-idle');
      if (!paused) {
        scheduleNextRoam(2100 + Math.random() * 1400);
      }
    }, durationMs);
  }

  function scheduleNextRoam(delayMs) {
    if (moveTimer) clearTimeout(moveTimer);
    if (paused) return;
    moveTimer = setTimeout(() => {
      if (paused) return;
      const wp = pickNextWaypoint();
      const duration = 2600 + Math.random() * 1600;
      walkTo(wp.x, wp.y, duration);
      if (Math.random() < 0.55) {
        const lines = BUDDY_LINES[activePage] || BUDDY_LINES.overview;
        const text = lines[lineIndex % lines.length];
        lineIndex += 1;
        setTimeout(() => showBubble(text, 2700), 600);
      }
    }, delayMs);
  }

  function setPaused(nextPaused) {
    paused = nextPaused;
    toggleBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    toggleLabel.textContent = paused ? 'Play Buddy' : 'Pause Buddy';
    if (paused) {
      if (moveTimer) clearTimeout(moveTimer);
      if (walkDoneTimer) clearTimeout(walkDoneTimer);
      buddy.classList.remove('is-walking');
      buddy.classList.add('is-idle');
      // Freeze smoothly at current visual position
      const rect = buddy.getBoundingClientRect();
      placeImmediate(rect.left, rect.top);
    } else {
      scheduleNextRoam(500);
    }
  }

  toggleBtn.addEventListener('click', () => {
    setPaused(!paused);
  });

  buddy.addEventListener('click', () => {
    buddy.classList.remove('is-hopping');
    void buddy.offsetWidth;
    buddy.classList.add('is-hopping');
    if (hopTimer) clearTimeout(hopTimer);
    hopTimer = setTimeout(() => buddy.classList.remove('is-hopping'), 480);

    const text = HOP_LINES[hopIndex % HOP_LINES.length];
    hopIndex += 1;
    showBubble(text, 2400);

    if (!paused) {
      const wp = pickNextWaypoint();
      setTimeout(() => walkTo(wp.x, wp.y, 2400), 220);
    }
  });

  window.addEventListener('resize', () => {
    const b = getBounds();
    const nx = Math.max(b.minX, Math.min(b.maxX, curX));
    const ny = Math.max(b.minY, Math.min(b.maxY, curY));
    if (nx !== curX || ny !== curY) {
      placeImmediate(nx, ny);
    }
  });

  // Initial friendly placement on the right aura side
  const bounds = getBounds();
  placeImmediate(bounds.maxX - Math.min(80, (bounds.maxX - bounds.minX) * 0.14), bounds.maxY - 12);
  toggleBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
  toggleLabel.textContent = paused ? 'Play Buddy' : 'Pause Buddy';

  setTimeout(() => showBubble(BUDDY_LINES[activePage][0], 3000), 700);
  if (!paused) {
    scheduleNextRoam(1500);
  }

  return {
    onPageChange(page) {
      const lines = BUDDY_LINES[page] || BUDDY_LINES.overview;
      showBubble(lines[0], 2600);
      if (!paused) {
        const wp = pickNextWaypoint();
        walkTo(wp.x, wp.y, 2200);
      }
    },
  };
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('current-year').textContent = String(new Date().getFullYear());
  mobileNavController = initMobileNav();
  buddyController = initCartoonBuddy();
  initRouter();
  initCertModal();
  initCopyEmail();
});
