import { PRODUCTS_API_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';

// Catalog + review client for the single GlowBerrie backend (:8080).
//
// Every public catalog GET works without a token. Only review creation needs
// auth, which is why only that call goes through fetchWithAuth.
//
// Image URLs are served as stored in the catalog, with a small front-end
// override list for the two cleanser images the customer asked to replace and
// for the known local cutout used by the login/hero product. A broken/non-image
// URL falls back to the initial-letter placeholder.

const PRODUCT_IMAGE_OVERRIDES = [
  { match: '61xxiBVDoaL', src: 'https://plain-apac-prod-public.komododecks.com/202611/30/KOtUAthr5rza4mMLXmVj/image.jpg' },
  { match: '41QTobpp1iL', src: 'https://plain-apac-prod-public.komododecks.com/202611/30/L28UOpQ2u8ZuxttrfCq2/image.png' },
  // Local cutouts for the same two cleansers. The product page resolves the
  // API's image URL through the rules above, but any already-rendered copy of
  // these files is repaired to the same shot so cards and details match.
  { match: 'products/p1.webp', src: 'https://plain-apac-prod-public.komododecks.com/202611/30/KOtUAthr5rza4mMLXmVj/image.jpg' },
  { match: 'products/p3.webp', src: 'https://plain-apac-prod-public.komododecks.com/202611/30/L28UOpQ2u8ZuxttrfCq2/image.png' },
  { match: 'la-roche-posay-vitamin-c-detergente-illuminante', src: 'assets/products/p2.webp' },
  { match: 'dot-key-vitamin-c-e-super-bright-moisturizer', src: 'https://images-static.nykaa.com/media/catalog/product/tr:h-800,w-800,cm-pad_resize/e/9/e9e5b79DOTKE00000054l_1.jpg' },
];

// Deduplicate in-flight/completed catalog reads across modules on the same page.
// Failed requests are intentionally not cached so transient issues can recover.
const catalogCache = new Map();
const catalogInflight = new Map();

function cachedPublicGet(key, path) {
  if (catalogCache.has(key)) return Promise.resolve(catalogCache.get(key));
  if (catalogInflight.has(key)) return catalogInflight.get(key);
  const promise = publicGet(path)
    .then((data) => {
      catalogInflight.delete(key);
      catalogCache.set(key, data);
      return data;
    })
    .catch((error) => {
      catalogInflight.delete(key);
      throw error;
    });
  catalogInflight.set(key, promise);
  return promise;
}

export function resolveProductImageUrl(url) {
  if (typeof url !== 'string') return url;
  for (const rule of PRODUCT_IMAGE_OVERRIDES) {
    if (url.includes(rule.match)) return rule.src;
  }
  return url;
}

function readError(response, fallback) {
  return response
    .json()
    .then((body) => body && body.message ? body.message : fallback)
    .catch(() => fallback);
}

async function publicGet(path) {
  const response = await fetch(PRODUCTS_API_URL + path);
  if (!response.ok) {
    throw new Error(await readError(response, 'Catalog request failed (HTTP ' + response.status + ')'));
  }
  return response.json();
}

export function fetchProducts(category) {
  const key = 'products:' + (category && category !== 'All' ? String(category).toLowerCase() : 'all');
  const path = '/api/products' + (category && category !== 'All' ? '?category=' + encodeURIComponent(category) : '');
  return cachedPublicGet(key, path);
}

export function fetchCategories() {
  // Returns [{ category, productCount }]
  return cachedPublicGet('categories', '/api/products/categories');
}

export function fetchProduct(pid) {
  return cachedPublicGet('product:' + pid, '/api/products/' + pid);
}

export function searchProducts(query) {
  const q = (query || '').trim();
  if (!q) return Promise.resolve([]);
  return publicGet('/api/products/search?q=' + encodeURIComponent(q));
}

export function fetchNewProducts(limit = 12) {
  return cachedPublicGet('new:' + limit, '/api/products/new?limit=' + limit);
}

export function fetchOffers(limit = 12) {
  return cachedPublicGet('offers:' + limit, '/api/products/offers?limit=' + limit);
}

export function fetchSimilar(pid, limit = 4) {
  return cachedPublicGet('similar:' + pid + ':' + limit, '/api/products/' + pid + '/similar?limit=' + limit);
}

export function fetchReviews(pid) {
  return publicGet('/api/products/' + pid + '/reviews');
}

// Creating a review needs the signed-in customer. The BE takes the author from
// the JWT, never from the request body.
export async function createReview(pid, { rating, reviewText }) {
  const response = await fetchWithAuth(PRODUCTS_API_URL + '/api/products/' + pid + '/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating, reviewText }),
  });

  if (response.status === 401) {
    auth.clearTokens();
    window.location.href = 'login.html';
    throw new Error('Please sign in to write a review.');
  }

  if (!response.ok) {
    throw new Error(await readError(response, 'Could not save your review (HTTP ' + response.status + ')'));
  }

  return response.json();
}

// ---- shared rendering helpers -------------------------------------------

// Initial-letter tile used when a product has no image, or its image fails to
// load (for example a catalog row whose URL points at a product page).
export function createPlaceholder(productName) {
  const placeholder = document.createElement('div');
  placeholder.className = 'product-placeholder';
  placeholder.textContent = (productName || '?').charAt(0).toUpperCase();
  placeholder.setAttribute('role', 'img');
  placeholder.setAttribute('aria-label', productName ? productName + ' - image unavailable' : 'Product image unavailable');
  if (productName) placeholder.title = productName;
  return placeholder;
}

// Turns a failed request into a message that names the endpoint that was
// actually called, so a wrong port or a stopped service is obvious.
export function apiFailureMessage(url, err) {
  const detail = err && err.message ? err.message : String(err || '');
  const offline = !err || err.name === 'TypeError' || /failed to fetch|networkerror|load failed/i.test(detail);
  if (offline) {
    return 'Could not reach the GlowBerrie API at ' + url +
      '. The Spring Boot service must be running and listening on port 8080.';
  }
  return detail || 'The catalogue request failed (' + url + ').';
}

export function createProductImage(product, className, options = {}) {
  const resolvedUrl = resolveProductImageUrl(product && product.imageUrl);
  if (resolvedUrl) {
    const img = document.createElement('img');
    img.className = className;
    img.alt = (product && product.productName) || '';
    img.decoding = 'async';

    const loading = options.loading || 'lazy';
    img.loading = loading;
    if (options.fetchPriority) img.fetchPriority = options.fetchPriority;

    // Intrinsic dimensions help browsers reserve space and reduce layout shifts.
    if (options.width) img.width = options.width;
    if (options.height) img.height = options.height;
    if (!options.width && !options.height) {
      img.width = 600;
      img.height = 600;
    }

    const showPlaceholder = () => {
      if (img.isConnected) img.replaceWith(createPlaceholder(product.productName));
    };

    // Some catalogue rows point at a product page instead of an image. Those
    // requests can hang for a long time, so fall back to the placeholder after
    // a grace period instead of leaving an empty tile on screen. For lazy images
    // that are still below the fold, avoid a short timeout that would replace a
    // not-yet-requested image with a placeholder.
    const defaultTimeout = loading === 'eager' ? 6000 : 0;
    const timeoutMs = options.timeoutMs == null ? defaultTimeout : options.timeoutMs;
    let timer = null;
    if (timeoutMs > 0) {
      timer = setTimeout(() => {
        if (!img.isConnected) return;
        if (img.complete && img.naturalWidth > 0) return;
        showPlaceholder();
      }, timeoutMs);
    }

    img.addEventListener('load', () => {
      if (timer) clearTimeout(timer);
    }, { once: true });
    img.addEventListener('error', () => {
      if (timer) clearTimeout(timer);
      showPlaceholder();
    }, { once: true });

    img.src = resolvedUrl;
    return img;
  }
  return createPlaceholder(product.productName);
}

// Prices, ratings, offers and stock are only rendered when the catalog actually
// holds them. The current catalog has none of these, so nothing is invented.
export function formatMoney(value) {
  if (value == null || value === '') return null;
  const num = Number(value);
  if (Number.isNaN(num)) return null;
  return '\u20B9' + num.toFixed(2);
}

function makeSpan(className, text) {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  return span;
}

export function createPriceBlock(product) {
  const hasPrice = product.price != null || product.discountPrice != null;
  const hasOffer = product.discountPrice != null && product.price != null && product.discountPrice < product.price;
  if (!hasPrice && !product.offerText) return null;

  const box = document.createElement('div');
  box.className = 'price-block';

  if (hasPrice) {
    const effective = hasOffer ? product.discountPrice : (product.price != null ? product.price : product.discountPrice);
    const formatted = formatMoney(effective);
    if (formatted != null) {
      const price = makeSpan('price-now', formatted);
      box.appendChild(price);
    }

    if (hasOffer && product.price != null && product.discountPrice != null) {
      const was = formatMoney(product.price);
      if (was != null) box.appendChild(makeSpan('price-was', was));
      const off = Math.round(((product.price - product.discountPrice) / product.price) * 100);
      if (!Number.isNaN(off)) box.appendChild(makeSpan('price-off', off + '% off'));
    }
  }

  if (product.offerText) {
    box.appendChild(makeSpan('offer-tag', product.offerText));
  }

  return box;
}

export function createRatingBlock(product) {
  if (product.rating == null) return null;
  const wrap = document.createElement('div');
  wrap.className = 'rating-block';

  const stars = makeSpan('rating-stars', '★ ' + Number(product.rating).toFixed(1));
  wrap.appendChild(stars);

  if (product.reviewCount != null) {
    wrap.appendChild(makeSpan('rating-count', product.reviewCount + ' review' + (product.reviewCount === 1 ? '' : 's')));
  }

  return wrap;
}

export function createStockTag(product) {
  if (product.available === false) {
    return makeSpan('stock-tag out', 'Out of stock');
  }
  if (product.stockQuantity != null && product.stockQuantity > 0) {
    return makeSpan('stock-tag low', 'Only ' + product.stockQuantity + ' left');
  }
  return null;
}
