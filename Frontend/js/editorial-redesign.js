// GlowBerrie editorial redesign.
// Adds the editorial sections and scroll choreography without changing the
// existing catalogue, cart, auth or backend modules.
import { fetchCategories, fetchProducts, formatMoney, resolveProductImageUrl } from './catalog.js';
import { CATALOG_FALLBACK_PRODUCTS } from './catalog-fallback-data.js';

(() => {
  'use strict';

  const root = document.documentElement;
  const isHome = root.classList.contains('ed-redesign') && document.body?.dataset.page === 'home';
  if (!document.body) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Served from this project so the opening banner never depends on a
  // third-party host that can rate-limit, hotlink-block or vanish.
  const HERO_IMAGE_URL = '/assets/hero/glowberrie-hero.png';

  // Requested product image replacements. These are applied only in the
  // editorial homepage layer so the catalog API, database and shared modules
  // stay untouched.
  const PRODUCT_IMAGE_REPLACEMENTS = [
    {
      pid: 1,
      name: 'gentle hydrating face cleanser',
      src: 'https://plain-apac-prod-public.komododecks.com/202611/30/KOtUAthr5rza4mMLXmVj/image.jpg',
      match: ['61xxiBVDoaL', 'p1.webp'],
    },
    {
      pid: 3,
      name: 'niacinamide oil-control cleanser',
      src: 'https://plain-apac-prod-public.komododecks.com/202611/30/L28UOpQ2u8ZuxttrfCq2/image.png',
      match: ['41QTobpp1iL', 'p3.webp'],
    },
  ];

  // December 4 collection shelf: five visible cards. Labels are editorial
  // copy only; counts, product images and filtering still use the real API
  // category, so no catalogue data is invented or changed.
  const CATEGORY_ORDER = [
    { label: 'Eye Care', category: 'Eye & Lip Care' },
    { label: 'Body Skincare', category: 'Body Skincare' },
    { label: 'Cleansers', category: 'Cleansers' },
    { label: 'Toners & Essences', category: 'Toners & Essences' },
    { label: 'Serums', category: 'Serums' },
  ];

  const RITUALS = [
    { label: 'Cleanse', category: 'Cleansers', pid: 1 },
    { label: 'Prepare', category: 'Toners & Essences', pid: 16 },
    { label: 'Treat', category: 'Serums', pid: 26 },
    { label: 'Protect', category: 'Sunscreens', pid: 66 },
  ];

  const state = {
    products: [],
    categories: [],
    dataLoaded: false,
    destroyed: false,
    ticking: false,
    revealObserver: null,
    mutationObserver: null,
  };

  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const byId = (id) => document.getElementById(id);

  // The shared grid already falls back to this same local catalogue when the
  // API is unreachable. Mirroring that here keeps the category marquee and the
  // ritual rows from rendering empty media boxes while the backend is down.
  function fallbackCategories() {
    const counts = new Map();
    CATALOG_FALLBACK_PRODUCTS.forEach((product) => {
      if (!product || !product.category) return;
      counts.set(product.category, (counts.get(product.category) || 0) + 1);
    });
    return Array.from(counts, ([category, productCount]) => ({ category, productCount }));
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function productImage(product, className, options = {}) {
    const url = resolveProductImageUrl(product && product.imageUrl);
    if (!url) {
      const placeholder = make('div', 'product-placeholder', (product?.productName || '?').charAt(0).toUpperCase());
      placeholder.setAttribute('role', 'img');
      placeholder.setAttribute('aria-label', product?.productName ? product.productName + ' - image unavailable' : 'Image unavailable');
      return placeholder;
    }

    const img = make('img', className);
    img.alt = product?.productName || 'GlowBerrie product image';
    img.decoding = 'async';
    img.loading = options.loading || 'lazy';
    img.width = options.width || 600;
    img.height = options.height || 600;
    img.addEventListener('error', () => {
      const placeholder = make('div', 'product-placeholder', (product?.productName || '?').charAt(0).toUpperCase());
      placeholder.setAttribute('role', 'img');
      placeholder.setAttribute('aria-label', product?.productName ? product.productName + ' - image unavailable' : 'Image unavailable');
      img.replaceWith(placeholder);
    }, { once: true });
    img.src = url;
    overrideProductImage(img, product);
    return img;
  }

  function findProduct(predicate) {
    return state.products.find(predicate) || null;
  }

  function normalizedName(value) {
    return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function replacementFor(product, img) {
    const name = normalizedName(product?.productName || img?.alt);
    const src = img?.getAttribute('src') || '';
    return PRODUCT_IMAGE_REPLACEMENTS.find((rule) => {
      if (product && Number(product.pid) === rule.pid) return true;
      const ruleName = normalizedName(rule.name);
      if (name && (name === ruleName || name.includes(ruleName))) return true;
      return rule.match.some((token) => src.includes(token));
    }) || null;
  }

  function overrideProductImage(img, product) {
    if (!img || img.dataset.edReplacementApplied === '1') return;
    const rule = replacementFor(product, img);
    if (!rule) return;
    img.dataset.edReplacementApplied = '1';
    img.alt = product?.productName || img.alt || rule.name;
    img.src = rule.src;
  }

  function overrideProductImages() {
    document.querySelectorAll('img').forEach((img) => overrideProductImage(img));
  }

  function productForCategory(category) {
    return findProduct((product) => product.category === category && product.imageUrl);
  }

  function priceText(product) {
    if (!product) return '';
    return formatMoney(product.discountPrice ?? product.price) || '';
  }

  function splitWords(rootNode) {
    if (!rootNode || rootNode.dataset.edSplit === 'done') return;
    const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue && walker.currentNode.nodeValue.trim()) {
        textNodes.push(walker.currentNode);
      }
    }

    let wordIndex = 0;
    for (const textNode of textNodes) {
      const fragment = document.createDocumentFragment();
      const parts = textNode.nodeValue.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          fragment.append(document.createTextNode(part));
          continue;
        }
        const outer = make('span', 'ed-word');
        const inner = make('span', 'ed-word-inner', part);
        inner.style.setProperty('--ed-i', String(wordIndex));
        wordIndex += 1;
        outer.appendChild(inner);
        fragment.appendChild(outer);
      }
      textNode.parentNode.replaceChild(fragment, textNode);
    }
    rootNode.dataset.edSplit = 'done';
  }

  function initWordReveals() {
    const targets = Array.from(document.querySelectorAll('[data-ed-reveal]'));
    targets.forEach(splitWords);

    if (reduceMotion) {
      targets.forEach((target) => target.classList.add('ed-revealed'));
      return;
    }

    state.revealObserver = new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('ed-revealed');
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.12 });

    targets.forEach((target) => state.revealObserver.observe(target));
  }

  function buildHero() {
    // The opening banner is a local asset and needs no catalogue data, so it can
    // render immediately instead of waiting on (or failing with) the API.
    const media = byId('heroMedia');
    if (!media) return;

    media.querySelectorAll('.hero-shot, .hero-fallback').forEach((node) => node.remove());
    if (media.querySelector('.ed-hero-media-stack')) return;

    const stack = make('div', 'ed-hero-media-stack');
    stack.setAttribute('aria-hidden', 'true');

    const image = make('img', 'ed-hero-banner');
    image.src = HERO_IMAGE_URL;
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'eager';
    image.width = 1213;
    image.height = 880;

    // If the banner file is ever missing, swap the empty column for a quiet
    // branded plate instead of leaving a blank rectangle behind the copy.
    image.addEventListener('error', () => {
      media.classList.add('ed-hero-banner-missing');
      stack.remove();
    }, { once: true });

    stack.appendChild(image);
    media.appendChild(stack);
  }

  function buildRevealImage() {
    const media = byId('edRevealMedia');
    if (!media || media.childElementCount) return;
    const product =
      findProduct((entry) => entry.pid === 26 && entry.imageUrl) ||
      findProduct((entry) => entry.category === 'Serums' && entry.imageUrl) ||
      findProduct((entry) => entry.imageUrl);
    if (!product) return;
    const img = productImage(product, '', { loading: 'eager', width: 1600, height: 1000 });
    media.appendChild(img);
  }

  function buildRitualRows() {
    const rows = byId('edRitualRows');
    if (!rows || rows.childElementCount) return;

    RITUALS.forEach((ritual, index) => {
      const product =
        findProduct((entry) => entry.pid === ritual.pid) ||
        productForCategory(ritual.category);

      const row = make('article', 'ed-ritual-row');
      row.dataset.index = String(index);
      row.style.setProperty('--ed-row-progress', '0');

      row.appendChild(make('span', 'ed-ritual-index', String(index + 1).padStart(2, '0')));
      row.appendChild(make('h3', 'ed-ritual-name', ritual.label));

      const meta = make('div', 'ed-ritual-meta');
      const name = make('strong', '', product?.productName || ritual.category);
      name.style.display = 'block';
      name.style.color = 'var(--gb-espresso)';
      name.style.fontWeight = '500';
      meta.appendChild(name);
      const detail = [product?.category, priceText(product)].filter(Boolean).join(' · ');
      if (detail) meta.appendChild(make('span', '', detail));
      row.appendChild(meta);

      if (product) {
        const media = make('figure', 'ed-ritual-media');
        media.appendChild(productImage(product, '', { width: 500, height: 500 }));
        row.appendChild(media);
      } else {
        row.appendChild(make('div', 'ed-ritual-media'));
      }
      rows.appendChild(row);
    });

    if (reduceMotion) {
      Array.from(rows.children).forEach((row) => row.classList.add('is-active'));
    }
  }

  function buildCategoryItem(definition, count, product, duplicate) {
    const button = make('button', 'ed-cat-item');
    button.type = 'button';
    button.dataset.category = definition.category;
    if (duplicate) button.setAttribute('aria-hidden', 'true');
    button.tabIndex = duplicate ? -1 : 0;

    const media = make('span', 'ed-cat-item-media');
    if (product) {
      media.appendChild(productImage(product, '', { width: 500, height: 500 }));
    } else {
      media.appendChild(make('div', 'product-placeholder', definition.label.charAt(0).toUpperCase()));
    }
    button.appendChild(media);
    button.appendChild(make('span', '', definition.label));
    button.appendChild(make('small', '', count ? count + ' products' : 'GlowBerrie category'));

    button.addEventListener('click', () => activateCategory(definition.category));
    return button;
  }

  function activateCategory(category) {
    const chip = Array.from(document.querySelectorAll('#categoryFilter .chip')).find((button) => {
      const label = button.textContent.trim();
      return label === category || label.startsWith(category + ' (');
    });

    // The catalogue filter is not always rendered (for example when the API
    // request fails or a cached bundle is still loading). Keep the card useful
    // by opening the same category listing the chip would have selected.
    if (!chip) {
      window.location.href = 'home.html?category=' + encodeURIComponent(category);
      return;
    }

    chip.click();

    document.querySelectorAll('.ed-cat-item').forEach((item) => {
      item.classList.toggle('is-selected', item.dataset.category === category);
    });

    const catalog = byId('catalog');
    if (catalog) {
      catalog.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function tryBuildMarquee() {
    if (!state.dataLoaded) return;
    const track = byId('edMarqueeTrack');
    if (!track || track.childElementCount) return;

    const groups = [make('div', 'ed-marquee-group'), make('div', 'ed-marquee-group')];
    groups[1].setAttribute('aria-hidden', 'true');

    for (const group of groups) {
      const duplicate = group === groups[1];
      for (const definition of CATEGORY_ORDER) {
        const categoryEntry = state.categories.find((entry) => entry.category === definition.category);
        const product = productForCategory(definition.category);
        group.appendChild(buildCategoryItem(definition, categoryEntry?.productCount, product, duplicate));
      }
    }

    groups[1].inert = true;
    groups.forEach((group) => track.appendChild(group));
  }

  function setFaqState(item, open) {
    const button = item.querySelector('.ed-faq-q');
    const panel = item.querySelector('.ed-faq-panel');
    item.classList.toggle('is-open', open);
    if (button) button.setAttribute('aria-expanded', String(open));
    if (panel) {
      panel.setAttribute('aria-hidden', String(!open));
      panel.inert = !open;
    }
  }

  function initFaq() {
    const items = Array.from(document.querySelectorAll('.ed-faq-item'));
    items.forEach((item) => {
      setFaqState(item, false);
      const button = item.querySelector('.ed-faq-q');
      if (!button) return;
      button.addEventListener('click', () => {
        const shouldOpen = !item.classList.contains('is-open');
        items.forEach((other) => setFaqState(other, false));
        if (shouldOpen) setFaqState(item, true);
      });
    });
  }

  function updateEditorialAlts() {
    const map = { p1: 1, p2: 2, p3: 3 };
    document.querySelectorAll('[data-ed-product-pid]').forEach((img) => {
      const product = findProduct((entry) => entry.pid === Number(img.dataset.edProductPid));
      if (product?.productName) img.alt = product.productName;
    });
    void map;
  }

  function updateScroll() {
    state.ticking = false;
    if (state.destroyed) return;

    const viewport = window.innerHeight || 1;

    const hero = byId('edHeroStage');
    if (hero) {
      const rect = hero.getBoundingClientRect();
      const distance = Math.max(1, rect.height - viewport);
      hero.style.setProperty('--ed-hero-progress', clamp(-rect.top / distance).toFixed(4));
    }

    const reveal = byId('edRevealStage');
    if (reveal) {
      const rect = reveal.getBoundingClientRect();
      const distance = Math.max(1, rect.height - viewport);
      const progress = clamp(-rect.top / distance);
      reveal.style.setProperty('--ed-reveal-progress', progress.toFixed(4));
      reveal.style.setProperty('--ed-caption-opacity', clamp((progress - 0.45) / 0.35).toFixed(4));
    }

    const ritual = byId('edRitualStage');
    if (ritual) {
      const rect = ritual.getBoundingClientRect();
      const distance = Math.max(1, rect.height - viewport);
      const progress = clamp(-rect.top / distance);
      const raw = progress * 4;
      const activeIndex = Math.min(3, Math.floor(raw));
      const rows = Array.from(ritual.querySelectorAll('.ed-ritual-row'));
      rows.forEach((row, index) => {
        row.classList.toggle('is-active', index <= activeIndex);
        row.style.setProperty('--ed-row-progress', clamp(raw - index).toFixed(4));
      });
    }
  }

  function requestScrollUpdate() {
    if (state.ticking || state.destroyed) return;
    state.ticking = true;
    window.requestAnimationFrame(updateScroll);
  }

  function initScrollController() {
    if (reduceMotion) {
      updateScroll();
      return;
    }
    window.addEventListener('scroll', requestScrollUpdate, { passive: true });
    window.addEventListener('resize', requestScrollUpdate, { passive: true });
    updateScroll();
  }

  function initMutationWatch() {
    const targets = [byId('heroMedia'), byId('categoryFilter'), byId('productGrid')].filter(Boolean);
    if (!targets.length) return;
    state.mutationObserver = new MutationObserver(() => {
      buildHero();
      tryBuildMarquee();
      overrideProductImages();
    });
    targets.forEach((target) => state.mutationObserver.observe(target, { childList: true, subtree: true }));
  }

  function destroy() {
    state.destroyed = true;
    window.removeEventListener('scroll', requestScrollUpdate);
    window.removeEventListener('resize', requestScrollUpdate);
    state.revealObserver?.disconnect();
    state.mutationObserver?.disconnect();
  }

  function initImageOverrideOnly() {
    overrideProductImages();
    state.mutationObserver = new MutationObserver(overrideProductImages);
    state.mutationObserver.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('pagehide', () => state.mutationObserver?.disconnect(), { once: true });
  }

  async function init() {
    initWordReveals();
    initFaq();
    overrideProductImages();
    initMutationWatch();
    initScrollController();
    // Paint the hero banner before the catalogue request so the opening image
    // never waits on the API.
    buildHero();
    window.addEventListener('pagehide', destroy, { once: true });

    try {
      const [products, categories] = await Promise.all([fetchProducts(), fetchCategories()]);
      state.products = Array.isArray(products) && products.length
        ? products
        : CATALOG_FALLBACK_PRODUCTS.slice();
      state.categories = Array.isArray(categories) && categories.length
        ? categories
        : fallbackCategories();
    } catch (error) {
      state.products = CATALOG_FALLBACK_PRODUCTS.slice();
      state.categories = fallbackCategories();
      // The existing catalogue module already reports API failure in the grid.
      console.warn('Editorial sections could not load catalogue data.', error);
    }

    state.dataLoaded = true;
    if (state.destroyed) return;

    buildHero();
    buildRevealImage();
    buildRitualRows();
    updateEditorialAlts();
    tryBuildMarquee();
    overrideProductImages();
    updateScroll();
  }

  if (isHome) init();
  else initImageOverrideOnly();
})();
