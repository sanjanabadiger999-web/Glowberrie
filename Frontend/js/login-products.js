import { fetchProducts, resolveProductImageUrl } from './catalog.js';

// The login artwork uses three locally prepared transparent product cutouts:
// the gentle cleanser, the second shared image and the third shared image.
// The CSS skincare set in login.html stays visible as a graceful fallback if
// the API is down or a cutout cannot be loaded.

const art = document.querySelector('.auth-product-art');

const LOGIN_CUTOUTS = [
  '/assets/login-cutouts/gentle-hydrating-cleanser.png',
  '/assets/login-cutouts/login-second-product.png',
  '/assets/login-cutouts/login-third-product.png',
];

function isImageUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

function normaliseProducts(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.products)) return payload.products;
  if (Array.isArray(payload?.content)) return payload.content;
  return [];
}

async function loadCandidates() {
  try {
    const products = normaliseProducts(await fetchProducts());
    return products
      .filter((product) => isImageUrl(product?.imageUrl))
      .slice(0, 9)
      .map((product) => resolveProductImageUrl(product.imageUrl));
  } catch (_) {
    return [];
  }
}

async function mountFloatingProducts() {
  if (!art) return;

  const candidates = await loadCandidates();
  // The local cutouts are the primary artwork, so render them even when the
  // products API is unavailable (for example an unconfigured CORS origin).
  const sources = candidates.length ? candidates : LOGIN_CUTOUTS.slice();

  const shelf = art.querySelector('.art-shelf');
  const variants = ['hero', 'left', 'right'];
  let next = 0;
  let loadedAny = false;

  const showNext = (image, frame) => {
    if (next >= sources.length) {
      frame.remove();
      return;
    }

    const index = next++;
    const fallback = sources[index];
    const url = LOGIN_CUTOUTS[index] || fallback;
    image.onerror = () => {
      if (url !== fallback && fallback) {
        image.onerror = () => showNext(image, frame);
        image.src = fallback;
        return;
      }
      showNext(image, frame);
    };
    image.onload = () => {
      image.classList.add('is-loaded');
      if (!loadedAny) {
        loadedAny = true;
        art.classList.add('has-photos');
      }
    };
    image.src = url;
  };

  variants.forEach((variant) => {
    const frame = document.createElement('span');
    frame.className = `art-product-frame art-product-frame--${variant}`;

    const image = document.createElement('img');
    image.className = 'art-product-photo';
    image.alt = '';
    image.decoding = 'async';
    image.loading = 'lazy';
    image.width = 600;
    image.height = 600;
    image.referrerPolicy = 'no-referrer';

    frame.appendChild(image);
    if (shelf) {
      art.insertBefore(frame, shelf);
    } else {
      art.appendChild(frame);
    }
    showNext(image, frame);
  });
}

mountFloatingProducts();
