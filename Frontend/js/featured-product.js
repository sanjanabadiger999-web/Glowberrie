// Featured product spotlight for the homepage.
//
// Presentation only. The catalogue grid is the source of truth, so this module
// reads the first product card that the existing renderer has already produced
// and mirrors its name, category, price, photograph and product link. It makes
// no additional request, invents nothing, and stays hidden until real catalogue
// data is on screen.
(() => {
  'use strict';

  const section = document.getElementById('edFeatured');
  const grid = document.getElementById('productGrid');
  if (!section || !grid) return;

  const media = document.getElementById('edFeaturedMedia');
  const image = document.getElementById('edFeaturedImage');
  const categoryEl = document.getElementById('edFeaturedCat');
  const nameEl = document.getElementById('edFeaturedName');
  const priceEl = document.getElementById('edFeaturedPrice');
  const linkEl = document.getElementById('edFeaturedLink');

  let painted = false;
  let observer = null;

  function setText(el, value) {
    if (!el) return;
    const text = (value || '').trim();
    el.textContent = text;
    el.hidden = !text;
  }

  function paint() {
    if (painted) return true;

    const card = grid.querySelector('.product-card');
    if (!card) return false;

    const nameNode = card.querySelector('.product-name');
    const productLink = card.querySelector('.view-details[href]');
    if (!nameNode || !productLink) return false;

    const name = (nameNode.textContent || '').trim();
    if (!name) return false;

    const category = (card.querySelector('.product-category')?.textContent || '').trim();
    const priceNode = card.querySelector('.price-now') || card.querySelector('.price-block');
    const price = (priceNode?.textContent || '').trim();

    setText(categoryEl, category);
    setText(nameEl, name);
    setText(priceEl, price);

    const href = productLink.getAttribute('href');
    if (href) linkEl.setAttribute('href', href);

    const cardImage = card.querySelector('img.product-image, img');
    const src = cardImage ? cardImage.currentSrc || cardImage.getAttribute('src') || '' : '';
    if (src) {
      image.src = src;
      image.alt = cardImage.getAttribute('alt') || name;
      image.hidden = false;
    } else {
      image.hidden = true;
      if (media) media.classList.add('is-empty');
    }

    section.hidden = false;
    section.classList.add('is-ready');
    painted = true;
    if (observer) observer.disconnect();
    return true;
  }

  observer = new MutationObserver(() => {
    if (paint() && observer) observer.disconnect();
  });
  observer.observe(grid, { childList: true, subtree: true });

  if (paint()) return;

  // If the catalogue never arrives, stop watching rather than holding on to an
  // observer for the life of the page. The section simply stays hidden.
  window.setTimeout(() => {
    if (!painted && observer) observer.disconnect();
  }, 15000);
})();
