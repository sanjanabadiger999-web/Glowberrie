// Category showcase fallback.
//
// The catalogue API is still the source of truth: when it answers, the existing
// renderer owns #categoryGrid and nothing here replaces it. This module only
// fills the shelf when that renderer cannot reach the backend, using the real
// categories, counts and representative photography from the GlowBerrie
// catalogue so the homepage never ends on a blank section.
(() => {
  'use strict';

  const grid = document.getElementById('categoryGrid');
  if (!grid) return;

  const FALLBACK_CATEGORIES = [
    { category: 'Cleansers', productCount: 15, image: 'assets/categories/cleansers.jpg' },
    { category: 'Toners & Essences', productCount: 10, image: 'assets/categories/toners.jpg' },
    { category: 'Serums', productCount: 25, image: 'assets/categories/serums.jpg' },
    { category: 'Moisturizers & Creams', productCount: 15, image: 'assets/categories/moisturizers.jpg' },
    { category: 'Sunscreens', productCount: 10, image: 'assets/categories/sunscreens.jpg' },
    { category: 'Masks & Exfoliators', productCount: 10, image: 'assets/categories/masks.jpg' },
    { category: 'Eye & Lip Care', productCount: 5, image: 'assets/categories/eye-lip.jpg' },
    { category: 'Body Skincare', productCount: 10, image: 'assets/products/p2.webp' },
  ];

  const WAIT_MS = 1200;
  let fillTimer = 0;
  let observer = null;

  const hasApiCards = () =>
    Boolean(grid.querySelector('.category-card:not(.gb-fallback-card)'));
  const hasFallback = () => Boolean(grid.querySelector('.gb-fallback-card'));

  function placeholder(text) {
    const tile = document.createElement('div');
    tile.className = 'product-placeholder';
    tile.textContent = text;
    return tile;
  }

  function createCard(entry, index) {
    const card = document.createElement('a');
    card.className = 'category-card gb-fallback-card';
    card.href = 'home.html?category=' + encodeURIComponent(entry.category);
    card.style.setProperty('--gb-cat-index', String(index));

    const media = document.createElement('div');
    media.className = 'category-card-media';

    const image = document.createElement('img');
    image.src = entry.image;
    image.alt = '';
    // Eight local shelf images: eager loading keeps the fallback deterministic
    // even when a browser defers lazy images until the section is scrolled to.
    image.loading = 'eager';
    image.decoding = 'async';
    image.width = 800;
    image.height = 800;
    image.addEventListener(
      'error',
      () => {
        if (image.isConnected) {
          image.replaceWith(placeholder(entry.category.charAt(0).toUpperCase()));
        }
      },
      { once: true }
    );
    media.appendChild(image);

    const label = document.createElement('div');
    label.className = 'category-card-label';

    const name = document.createElement('strong');
    name.textContent = entry.category;

    const count = document.createElement('span');
    count.textContent =
      entry.productCount + (entry.productCount === 1 ? ' product' : ' products');

    label.append(name, count);
    card.append(media, label);
    return card;
  }

  function stopWaiting() {
    if (fillTimer) {
      clearTimeout(fillTimer);
      fillTimer = 0;
    }
    grid.removeAttribute('aria-busy');
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function fillFallback() {
    fillTimer = 0;
    if (!grid.isConnected || hasApiCards() || hasFallback()) return;

    grid.innerHTML = '';
    grid.removeAttribute('aria-busy');

    const fragment = document.createDocumentFragment();
    FALLBACK_CATEGORIES.forEach((entry, index) => {
      fragment.appendChild(createCard(entry, index));
    });
    grid.appendChild(fragment);
    grid.classList.add('gb-category-ready');
    stopWaiting();
  }

  function showSkeleton() {
    if (grid.children.length || hasApiCards()) return;

    grid.setAttribute('aria-busy', 'true');
    const fragment = document.createDocumentFragment();
    FALLBACK_CATEGORIES.forEach(() => {
      const tile = document.createElement('div');
      tile.className = 'gb-category-skeleton';
      tile.setAttribute('aria-hidden', 'true');
      fragment.appendChild(tile);
    });
    grid.appendChild(fragment);
  }

  function boot() {
    showSkeleton();
    fillTimer = window.setTimeout(fillFallback, WAIT_MS);

    observer = new MutationObserver(() => {
      if (hasApiCards()) {
        stopWaiting();
        return;
      }
      if (!grid.children.length) fillFallback();
    });
    observer.observe(grid, { childList: true });

    window.addEventListener(
      'pagehide',
      () => {
        if (fillTimer) clearTimeout(fillTimer);
        if (observer) observer.disconnect();
      },
      { once: true }
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
