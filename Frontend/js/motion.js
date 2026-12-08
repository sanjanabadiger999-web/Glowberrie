// GlowBerrie motion layer.
//
// Progressive enhancement only: every effect here is cosmetic. The pages stay
// fully usable when this module fails to load, when IntersectionObserver is
// missing, or when the visitor asked for reduced motion.
//
// Loaded by the storefront and the sign-in pages. The admin console keeps its
// own, plainer presentation.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canObserve = 'IntersectionObserver' in window;

/* ---------------------------------------------------------------- *
 * Scroll progress bar
 * ---------------------------------------------------------------- */

function mountScrollProgress() {
  if (reduceMotion) return null;

  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  return bar;
}

/* ---------------------------------------------------------------- *
 * Reveal on scroll
 * ---------------------------------------------------------------- */

const REVEAL_SELECTOR = [
  '.catalog-header',
  '.catalog-controls',
  '.section-head',
  '.category-card',
  '.brand-panel > div > *',
  '.brand-fact',
  '.swatch',
  '.product-detail-media',
  '.product-detail-info',
  '.review-form',
  '.review-item',
  '.similar-shell .section-title',
  '.cart-head',
  '.cart-item',
  '.cart-summary',
  '.legal-shell > *',
  '.empty-cart',
].join(', ');

const STAGGER_STEP = 45;
const STAGGER_MAX = 4;

let revealObserver = null;

function revealNow(element) {
  element.classList.add('gb-in');

  // Once the transition has played, drop the helper classes so the element's
  // own hover transitions (card lift, image zoom) take over again.
  const cleanup = () => {
    element.removeEventListener('transitionend', onEnd);
    element.classList.remove('gb-pending', 'gb-in');
    element.style.removeProperty('--reveal-delay');
  };

  const onEnd = (event) => {
    if (event.target !== element) return;
    cleanup();
  };

  element.addEventListener('transitionend', onEnd);
  window.setTimeout(cleanup, 1500);
}

function prepare(element) {
  if (!element || element.dataset.gbReveal === 'on') return;
  element.dataset.gbReveal = 'on';

  if (reduceMotion || !canObserve) return;

  const siblings = element.parentElement
    ? Array.from(element.parentElement.children)
    : [];
  const index = Math.max(0, siblings.indexOf(element));
  const delay = Math.min(index, STAGGER_MAX) * STAGGER_STEP;

  element.style.setProperty('--reveal-delay', delay + 'ms');
  element.classList.add('gb-pending');
  revealObserver.observe(element);
}

function scan(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll(REVEAL_SELECTOR).forEach(prepare);
}

function startReveals() {
  if (reduceMotion || !canObserve) return;

  revealObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        revealObserver.unobserve(entry.target);
        revealNow(entry.target);
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.06 }
  );

  scan(document);

  // Cards, reviews and cart rows are created after the first paint. Watch the
  // document and prepare whatever appears next (filters replace the grid).
  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches && node.matches(REVEAL_SELECTOR)) prepare(node);
        scan(node);
      }
    }
  });

  mutations.observe(document.body, { childList: true, subtree: true });

  // Safety net: if a scroll event or observer callback is ever missed, reveal
  // anything that has actually reached the viewport. Content is never left
  // invisible just because an animation did not start.
  const sweep = () => {
    const viewport = window.innerHeight || 800;
    document.querySelectorAll('.gb-pending').forEach((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.top < viewport * 0.94 && rect.bottom > 0) {
        revealObserver.unobserve(element);
        revealNow(element);
      }
    });
  };

  let sweepQueued = false;
  const queueSweep = () => {
    if (sweepQueued) return;
    sweepQueued = true;
    window.requestAnimationFrame(() => {
      sweepQueued = false;
      sweep();
    });
  };

  window.addEventListener('scroll', queueSweep, { passive: true });
  window.addEventListener('resize', queueSweep, { passive: true });
  window.setTimeout(sweep, 1200);
}

/* ---------------------------------------------------------------- *
 * Sticky header state
 * ---------------------------------------------------------------- */

function startHeaderState(progressBar) {
  const header = document.querySelector('.site-header');
  const root = document.documentElement;

  if (!header && !progressBar) return;

  let queued = false;

  const update = () => {
    queued = false;
    const y = window.scrollY || root.scrollTop || 0;

    if (header) header.classList.toggle('is-scrolled', y > 8);

    if (progressBar) {
      const max = root.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
    }
  };

  window.addEventListener(
    'scroll',
    () => {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    },
    { passive: true }
  );

  window.addEventListener('resize', update, { passive: true });
  update();
}

/* ---------------------------------------------------------------- *
 * Counting numbers (brand facts)
 * ---------------------------------------------------------------- */

function countUp(element) {
  const target = Number(element.dataset.gbTarget);
  if (!Number.isFinite(target)) return;

  if (reduceMotion) {
    element.textContent = String(target);
    return;
  }

  const duration = 1100;
  const started = performance.now();

  const step = (now) => {
    const t = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    element.textContent = String(Math.round(target * eased));
    if (t < 1) window.requestAnimationFrame(step);
  };

  window.requestAnimationFrame(step);
}

function startCounters() {
  const counters = document.querySelectorAll('#brandProductCount, #brandCategoryCount');
  if (!counters.length) return;

  counters.forEach((element) => {
    let visible = false;
    let started = false;

    const run = () => {
      if (started || !visible || !element.dataset.gbTarget) return;
      started = true;
      countUp(element);
    };

    // The real number arrives from the catalogue API. Capture it once, then
    // animate towards it when the section scrolls into view.
    const capture = () => {
      const value = Number(String(element.textContent).replace(/[^\d]/g, ''));
      if (!Number.isFinite(value)) return;
      element.dataset.gbTarget = String(value);
      run();
    };

    const observer = new MutationObserver(capture);
    observer.observe(element, { childList: true, characterData: true, subtree: true });
    capture();

    if (!canObserve) {
      visible = true;
      run();
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          visible = true;
          io.disconnect();
          run();
        }
      },
      { threshold: 0.4 }
    );
    io.observe(element);
  });
}

/* ---------------------------------------------------------------- *
 * Hero pointer parallax
 * ---------------------------------------------------------------- */

function startHeroParallax() {
  if (reduceMotion) return;

  const hero = document.querySelector('.hero');
  const media = document.getElementById('heroMedia');
  if (!hero || !media) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  let frame = 0;
  let targetX = 0;
  let targetY = 0;

  const apply = () => {
    frame = 0;
    media.style.transform =
      'translate3d(' + (targetX * 16).toFixed(2) + 'px, ' + (targetY * 12).toFixed(2) + 'px, 0)';
  };

  const queue = () => {
    if (!frame) frame = window.requestAnimationFrame(apply);
  };

  hero.addEventListener('pointermove', (event) => {
    const box = hero.getBoundingClientRect();
    if (!box.width || !box.height) return;
    targetX = (event.clientX - box.left) / box.width - 0.5;
    targetY = (event.clientY - box.top) / box.height - 0.5;
    queue();
  });

  hero.addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
    queue();
  });
}

/* ---------------------------------------------------------------- *
 * Cart badge pop
 * ---------------------------------------------------------------- */

function startBadgePop() {
  const badges = document.querySelectorAll('[data-cart-badge]');
  if (!badges.length || reduceMotion) return;

  badges.forEach((badge) => {
    const observer = new MutationObserver(() => {
      badge.classList.remove('gb-pop');
      // Force a reflow so the animation restarts on every change.
      void badge.offsetWidth;
      badge.classList.add('gb-pop');
    });

    observer.observe(badge, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
  });
}

/* ---------------------------------------------------------------- *
 * Back to top
 * ---------------------------------------------------------------- */

function startBackToTop() {
  if (reduceMotion) return;
  if (!document.querySelector('.site-footer')) return;

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'to-top';
  button.setAttribute('aria-label', 'Back to top');
  button.innerHTML = '&uarr;';
  document.body.appendChild(button);

  const toggle = () => {
    button.classList.toggle('is-visible', (window.scrollY || 0) > 700);
  };

  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  window.addEventListener('scroll', toggle, { passive: true });
  toggle();
}

/* ---------------------------------------------------------------- *
 * Boot
 * ---------------------------------------------------------------- */

function boot() {
  const progress = mountScrollProgress();
  startHeaderState(progress);
  startReveals();
  startCounters();
  startHeroParallax();
  startBadgePop();
  startBackToTop();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
