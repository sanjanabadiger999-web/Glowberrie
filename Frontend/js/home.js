import { AUTH_API_URL, PRODUCTS_API_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';
import { refreshCartBadge } from './cart-api.js';
import { apiFailureMessage, createProductImage, fetchCategories, fetchProducts } from './catalog.js';

const byId = (id) => document.getElementById(id);

const welcomeUser = byId('welcomeUser');
const roleBadge = byId('roleBadge');
const avatarText = byId('avatarText');
const alertBox = byId('alertBox');
const heroMedia = byId('heroMedia');
const categoryGrid = byId('categoryGrid');

function showAlert(type, message) {
  if (!alertBox) return;
  alertBox.className = 'alert show ' + type;
  alertBox.textContent = message;
}

function renderUser(username, role) {
  if (welcomeUser) welcomeUser.textContent = username;
  if (avatarText) avatarText.textContent = (username || '?').charAt(0).toUpperCase();
  if (roleBadge) roleBadge.textContent = (role || 'CUSTOMER').toUpperCase();
}

// The shop is public: a signed-out visitor can browse the catalogue. The
// greeting strip only appears for a signed-in customer.
async function loadCurrentUser() {
  const strip = byId('accountStrip');

  if (!auth.hasSession()) {
    if (strip) strip.hidden = true;
    return;
  }

  try {
    const response = await fetchWithAuth(AUTH_API_URL + '/api/me');

    if (response.ok) {
      const user = await response.json();
      renderUser(user.username, user.role);
      if (strip) strip.hidden = false;
      return;
    }

    auth.clearTokens();
  } catch (err) {
    // network problem: stay in the signed-out state
  }

  if (strip) strip.hidden = true;
}

// Hero imagery: real catalogue photography, largest first. Nothing is
// generated - when the catalogue cannot be reached the hero falls back to a
// designed botanical panel instead of leaving a blank column.
function renderHero(products) {
  if (!heroMedia) return;

  // In the editorial layout the opening cover is owned by
  // js/editorial-redesign.js, which paints a single local banner up front. Do
  // not rebuild the legacy collage here, because it empties the hero and makes
  // the cover wait on (or disappear with) the catalogue request.
  if (document.documentElement.classList.contains('ed-redesign')) return;

  const withImages = products.filter((product) => product.imageUrl).slice(0, 3);
  heroMedia.innerHTML = '';
  heroMedia.classList.remove('is-empty');

  if (!withImages.length) {
    heroMedia.classList.add('is-empty');
    const panel = document.createElement('div');
    panel.className = 'hero-fallback';
    panel.setAttribute('aria-hidden', 'true');

    const mark = document.createElement('span');
    mark.className = 'hero-fallback-mark';
    mark.textContent = 'G';

    const line = document.createElement('span');
    line.className = 'hero-fallback-line';

    panel.append(mark, line);
    heroMedia.appendChild(panel);
    return;
  }

  for (let i = 0; i < withImages.length; i += 1) {
    const product = withImages[i];
    const shot = document.createElement('div');
    shot.className = 'hero-shot';
    shot.appendChild(
      createProductImage(product, '', {
        loading: 'eager',
        fetchPriority: i === 0 ? 'high' : 'auto',
        timeoutMs: 12000,
        width: 900,
        height: 900,
      })
    );
    heroMedia.appendChild(shot);
  }

  heroMedia.dataset.count = String(withImages.length);
}

// Category tiles use a real catalogue image from that category, plus the real
// product count returned by the API. No invented imagery or numbers.
function renderCategories(categories, products) {
  if (!categoryGrid) return;

  categoryGrid.innerHTML = '';

  if (!categories.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-cart';
    empty.style.gridColumn = '1 / -1';

    const title = document.createElement('h2');
    title.textContent = 'No categories yet';

    const text = document.createElement('p');
    text.textContent = 'The catalogue does not list any categories right now.';

    empty.append(title, text);
    categoryGrid.appendChild(empty);
    return;
  }

  for (const entry of categories) {
    const sample = products.find(
      (product) => product.category === entry.category && product.imageUrl
    );

    const card = document.createElement('a');
    card.className = 'category-card';
    card.href = 'home.html?category=' + encodeURIComponent(entry.category);

    const media = document.createElement('div');
    media.className = 'category-card-media';
    if (sample) {
      media.appendChild(createProductImage(sample, '', { loading: 'lazy', width: 500, height: 500 }));
    } else {
      const tile = document.createElement('div');
      tile.className = 'product-placeholder';
      tile.textContent = entry.category.charAt(0).toUpperCase();
      media.appendChild(tile);
    }

    const label = document.createElement('div');
    label.className = 'category-card-label';

    const name = document.createElement('strong');
    name.textContent = entry.category;

    const count = document.createElement('span');
    count.textContent = entry.productCount + (entry.productCount === 1 ? ' product' : ' products');

    label.append(name, count);
    card.append(media, label);
    categoryGrid.appendChild(card);
  }
}

function setCounts(products, categories) {
  const productCount = byId('brandProductCount');
  const categoryCount = byId('brandCategoryCount');
  if (productCount) productCount.textContent = String(products.length);
  if (categoryCount) categoryCount.textContent = String(categories.length);
}

async function loadShowcase() {
  try {
    const [productsResult, categoriesResult] = await Promise.allSettled([
      fetchProducts(),
      fetchCategories(),
    ]);

    if (productsResult.status !== 'fulfilled') {
      throw productsResult.reason;
    }

    const products = Array.isArray(productsResult.value) ? productsResult.value : [];
    const categories =
      categoriesResult.status === 'fulfilled' && Array.isArray(categoriesResult.value)
        ? categoriesResult.value
        : [];

    renderHero(products);
    renderCategories(categories, products);
    setCounts(products, categories);
    if (auth.hasSession()) refreshCartBadge();
  } catch (err) {
    console.error(err);
    const message = apiFailureMessage(PRODUCTS_API_URL + '/api/products', err);
    showAlert('error', message);
    renderHero([]);
  }
}

loadCurrentUser();
loadShowcase();
