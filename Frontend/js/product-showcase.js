// All-products fallback for the homepage catalogue.
//
// The catalogue API stays in charge: when it answers, the existing renderer
// owns #productGrid and nothing here touches it. This module only steps in when
// that renderer reports a failure, filling the shelf with the real 100-product
// catalogue so the section below "Browse by category" is never empty.
//
// Category chips and search are handled locally in fallback mode. As soon as
// the API works again (for example after "Try again"), the API cards render and
// this module backs off.
import { CATALOG_FALLBACK_PRODUCTS } from './catalog-fallback-data.js';

(() => {
  'use strict';

  const grid = document.getElementById('productGrid');
  if (!grid) return;

  const status = document.getElementById('catalogStatus');
  const filterBar = document.getElementById('categoryFilter');
  const searchInput = document.getElementById('catalogSearch');
  const brandProducts = document.getElementById('brandProductCount');
  const brandCategories = document.getElementById('brandCategoryCount');

  const products = CATALOG_FALLBACK_PRODUCTS.slice();
  const categories = [];
  const categoryCounts = new Map();
  products.forEach((product) => {
    if (!categoryCounts.has(product.category)) {
      categoryCounts.set(product.category, 0);
      categories.push(product.category);
    }
    categoryCounts.set(product.category, categoryCounts.get(product.category) + 1);
  });

  const ACTIVATE_DELAY = 1800;
  let active = false;
  let category = 'All';
  let query = '';
  let chipsBuilt = false;
  let activateTimer = 0;
  let observer = null;

  // Honour ?category= links from the category shelf once fallback mode is on.
  const params = new URLSearchParams(window.location.search);
  const requestedCategory = (params.get('category') || '').trim().toLowerCase();
  const requestedQuery = (params.get('q') || '').trim().toLowerCase();
  const matchedCategory = categories.find((name) => name.toLowerCase() === requestedCategory);
  if (matchedCategory) category = matchedCategory;
  if (requestedQuery) query = requestedQuery;

  const initial = (name) => (name || '?').trim().charAt(0).toUpperCase() || '?';

  function placeholder(name) {
    const tile = document.createElement('div');
    tile.className = 'product-placeholder';
    tile.textContent = initial(name);
    return tile;
  }

  function createImage(product, index) {
    if (!product.imageUrl) return placeholder(product.productName);

    const image = document.createElement('img');
    image.className = 'product-image';
    image.src = product.imageUrl;
    image.alt = '';
    image.loading = index < 8 ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.width = 600;
    image.height = 600;
    image.addEventListener(
      'error',
      () => {
        if (image.isConnected) image.replaceWith(placeholder(product.productName));
      },
      { once: true }
    );
    return image;
  }

  function createCard(product, index) {
    const card = document.createElement('article');
    card.className = 'product-card';

    const media = document.createElement('div');
    media.className = 'product-media';
    media.appendChild(createImage(product, index));

    const body = document.createElement('div');
    body.className = 'product-body';

    const categoryLabel = document.createElement('span');
    categoryLabel.className = 'product-category';
    categoryLabel.textContent = product.category;

    const name = document.createElement('h3');
    name.className = 'product-name';
    name.textContent = product.productName;

    const link = document.createElement('a');
    link.className = 'view-details';
    link.href = 'product.html?pid=' + encodeURIComponent(product.pid);
    link.textContent = 'View Details';

    body.append(categoryLabel, name, link);
    card.append(media, body);
    return card;
  }

  function visibleProducts() {
    return products.filter((product) => {
      if (category !== 'All' && product.category !== category) return false;
      if (!query) return true;
      return (product.productName + ' ' + product.category).toLowerCase().includes(query);
    });
  }

  function statusText(list) {
    if (query) return 'Showing ' + list.length + ' product' + (list.length === 1 ? '' : 's') + ' matching "' + query + '".';
    if (category !== 'All') return 'Showing ' + list.length + ' product' + (list.length === 1 ? '' : 's') + ' in ' + category + '.';
    return 'Showing all ' + list.length + ' products in the GlowBerrie catalogue.';
  }

  function render() {
    if (!active) return;

    const list = visibleProducts();

    grid.innerHTML = '';
    if (!list.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-cart';

      const heading = document.createElement('h2');
      heading.textContent = 'No products to show';

      const copy = document.createElement('p');
      copy.textContent = 'Nothing in the catalogue matches this filter right now.';

      empty.append(heading, copy);
      grid.appendChild(empty);
    } else {
      const fragment = document.createDocumentFragment();
      list.forEach((product, index) => {
        fragment.appendChild(createCard(product, index));
      });
      grid.appendChild(fragment);
    }

    if (status) {
      status.textContent = statusText(list);
      status.classList.remove('error');
    }
  }

  function setActiveChip() {
    filterBar.querySelectorAll('[data-category]').forEach((chip) => {
      chip.classList.toggle('active', chip.getAttribute('data-category') === category);
    });
  }

  function chooseCategory(next) {
    category = next;
    setActiveChip();
    render();
  }

  function buildChips() {
    if (!filterBar || chipsBuilt) return;
    chipsBuilt = true;

    filterBar.innerHTML = '';
    const all = document.createElement('button');
    all.type = 'button';
    all.className = 'chip';
    all.setAttribute('data-category', 'All');
    all.textContent = 'All products';
    all.addEventListener('click', () => chooseCategory('All'));
    filterBar.appendChild(all);

    categories.forEach((name) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.setAttribute('data-category', name);
      chip.textContent = name + ' (' + categoryCounts.get(name) + ')';
      chip.addEventListener('click', () => chooseCategory(name));
      filterBar.appendChild(chip);
    });

    setActiveChip();
  }

  function bindSearch() {
    if (!searchInput) return;
    if (query) searchInput.value = query;
    searchInput.addEventListener('input', () => {
      query = searchInput.value.trim().toLowerCase();
      render();
    });
  }

  function activate() {
    if (active) return;
    active = true;

    if (activateTimer) {
      clearTimeout(activateTimer);
      activateTimer = 0;
    }

    buildChips();
    bindSearch();

    if (brandProducts) brandProducts.textContent = String(products.length);
    if (brandCategories) brandCategories.textContent = String(categories.length);

    document.documentElement.classList.add('gb-products-fallback');
    render();
  }

  function apiFailed() {
    if (grid.querySelector('.catalog-error')) return true;
    return Boolean(status && status.classList.contains('error'));
  }

  function boot() {
    observer = new MutationObserver(() => {
      if (!active) {
        if (apiFailed()) activate();
        return;
      }
      // A search/tab retry can put the API error card back. Replace it with the
      // local catalogue instead of leaving a dead end.
      if (grid.querySelector('.catalog-error')) render();
    });
    observer.observe(grid, { childList: true, subtree: true });

    if (apiFailed()) {
      activate();
      return;
    }

    activateTimer = window.setTimeout(() => {
      activateTimer = 0;
      if (!active && apiFailed()) activate();
    }, ACTIVATE_DELAY);

    window.addEventListener(
      'pagehide',
      () => {
        if (activateTimer) clearTimeout(activateTimer);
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
