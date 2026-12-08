// Repairs catalogue images whose stored imageUrl points to a product page
// instead of an image file. The mapping lives in catalog.js so the live API
// stays the source of truth and no backend data is changed.
import { resolveProductImageUrl } from './catalog.js';

const repaired = new WeakSet();

function repair(img) {
  if (!(img instanceof HTMLImageElement) || repaired.has(img)) return;
  const current = img.getAttribute('src');
  if (!current) return;
  // The main detail shot is the page's focal image, so never defer it as a
  // lazy below-the-fold image.
  if (img.classList.contains('product-detail-image')) img.loading = 'eager';
  const resolved = resolveProductImageUrl(current);
  if (!resolved || resolved === current) {
    repaired.add(img);
    return;
  }
  repaired.add(img);
  img.removeAttribute('srcset');
  // A repaired image may have already been skipped by lazy-loading while its
  // original (broken) src was attached, so load it as soon as it is fixed.
  img.loading = 'eager';
  img.src = resolved;
}

function scan(root) {
  if (!root || !root.querySelectorAll) return;
  if (root instanceof HTMLImageElement) repair(root);
  root.querySelectorAll('img[src]').forEach(repair);
}

scan(document);

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    if (mutation.type === 'attributes') {
      repair(mutation.target);
      continue;
    }
    mutation.addedNodes.forEach((node) => {
      if (node instanceof Element) scan(node);
    });
  }
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['src'],
});
