const PAGES = ['overview', 'experience', 'projects', 'skills', 'credentials', 'contact'];

let activePage = 'overview';
let mobileNavController = null;

function resolvePageFromHash() {
  const raw = window.location.hash.replace(/^#/, '').trim().toLowerCase();
  return PAGES.includes(raw) ? raw : 'overview';
}

function setActivePage(pageKey, { updateHash = true } = {}) {
  const target = PAGES.includes(pageKey) ? pageKey : 'overview';
  activePage = target;
  document.body.dataset.page = target;

  document.querySelectorAll('.page-view').forEach((section) => {
    const isTarget = section.dataset.page === target;
    section.hidden = !isTarget;
    section.classList.toggle('is-active', isTarget);
    if (isTarget) {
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
}

function initRouter() {
  document.addEventListener('click', (e) => {
    const link = e.target.closest('[data-nav-page]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const page = link.dataset.navPage;
    setActivePage(page, { updateHash: true });
  });

  window.addEventListener('hashchange', () => {
    const page = resolvePageFromHash();
    if (page !== activePage) {
      setActivePage(page, { updateHash: false });
    }
  });

  const initial = resolvePageFromHash();
  setActivePage(initial, { updateHash: false });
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
   LIQUID SILVER AMBIENT GLOW + CARD SPECULAR SHEEN
   ========================================================= */
function initSilverGlow() {
  const spotlight = document.getElementById('silver-spotlight');
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Specular silver sheen tracking on frosted glass cards
  document.querySelectorAll('.glass-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--my', `${e.clientY - rect.top}px`);
    });
  });

  if (!spotlight || prefersReduced) {
    return;
  }

  let curX = window.innerWidth * 0.72;
  let curY = window.innerHeight * 0.34;
  let targetX = curX;
  let targetY = curY;
  let lastPointerTs = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse' || e.pointerType === 'pen') {
        targetX = e.clientX;
        targetY = e.clientY;
        lastPointerTs = performance.now();
      }
    },
    { passive: true }
  );

  function frame(now) {
    // Gentle autonomous figure-8 silver drift when pointer is idle or on touch devices
    if (now - lastPointerTs > 2600) {
      const t = now * 0.00028;
      targetX = window.innerWidth * (0.58 + 0.24 * Math.sin(t));
      targetY = window.innerHeight * (0.4 + 0.2 * Math.sin(t * 2));
    }

    curX += (targetX - curX) * 0.055;
    curY += (targetY - curY) * 0.055;
    spotlight.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('current-year').textContent = String(new Date().getFullYear());
  mobileNavController = initMobileNav();
  initRouter();
  initCertModal();
  initCopyEmail();
  initSilverGlow();
});
