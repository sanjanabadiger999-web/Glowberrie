import {
  apiFailureMessage,
  createPriceBlock,
  createProductImage,
  createRatingBlock,
  createStockTag,
  fetchCategories,
  fetchNewProducts,
  fetchOffers,
  fetchProducts,
  searchProducts,
} from './catalog.js';
import { PRODUCTS_API_URL } from './api.js';

const grid = byId('productGrid');
const filterBar = byId('categoryFilter');
const statusBox = byId('catalogStatus');
const searchInput = byId('catalogSearch');

function byId(id) {
  return document.getElementById(id);
}

const PAGE_SIZE = 24;

let categories = [];
let activeCategory = 'All';
let activeTab = 'all';
let searchTerm = '';
let currentProducts = [];
let visibleCount = 0;
let loadToken = 0;
let searchTimer = null;
let searchSeq = 0;

function showStatus(message, isError = false) {
  if (!statusBox) return;
  statusBox.textContent = message;
  statusBox.classList.toggle('error', isError);
}

// One product tile. Only catalog-provided data is rendered; missing price /
// rating / offer fields are simply omitted rather than filled in.
function createCard(product, index) {
  const card = document.createElement('article');
  card.className = 'product-card';

  const media = document.createElement('div');
  media.className = 'product-media';
  const eager = index < 4;
  media.appendChild(
    createProductImage(product, 'product-image', {
      loading: eager ? 'eager' : 'lazy',
      fetchPriority: eager ? 'high' : 'auto',
      width: 600,
      height: 600,
    })
  );
  card.appendChild(media);

  const body = document.createElement('div');
  body.className = 'product-body';

  if (product.brand) {
    const brand = document.createElement('span');
    brand.className = 'product-brand';
    brand.textContent = product.brand;
    body.appendChild(brand);
  }

  if (product.category) {
    const category = document.createElement('span');
    category.className = 'product-category';
    category.textContent = product.category;
    body.appendChild(category);
  }

  const name = document.createElement('h3');
  name.className = 'product-name';
  name.textContent = product.productName;
  body.appendChild(name);

  const price = createPriceBlock(product);
  if (price) body.appendChild(price);

  const rating = createRatingBlock(product);
  if (rating) body.appendChild(rating);

  const stock = createStockTag(product);
  if (stock) body.appendChild(stock);

  const details = document.createElement('a');
  details.className = 'view-details';
  details.href = 'product.html?pid=' + product.pid;
  details.textContent = 'View Details';

  body.appendChild(details);
  card.appendChild(body);
  return card;
}

function renderCategories() {
  if (!filterBar) return;
  filterBar.innerHTML = '';

  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'chip' + (activeCategory === 'All' ? ' active' : '');
  all.textContent = 'All';
  all.addEventListener('click', () => selectCategory('All'));
  filterBar.appendChild(all);

  for (const cat of categories) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip' + (activeCategory === cat.category ? ' active' : '');
    chip.textContent = cat.category + ' (' + cat.productCount + ')';
    chip.addEventListener('click', () => selectCategory(cat.category));
    filterBar.appendChild(chip);
  }
}

function describe(total) {
  return total + ' product' + (total === 1 ? '' : 's');
}

function updateStatus() {
  if (!statusBox) return;
  const total = currentProducts.length;
  const withImages = currentProducts.filter((p) => p.imageUrl).length;
  const showing = Math.min(visibleCount, total);
  let message = describe(total) + ', ' + withImages + ' with images';
  if (searchTerm) message += ' for "' + searchTerm + '"';
  if (total > showing) message += ' (showing ' + showing + ' of ' + total + ')';
  showStatus(message, false);
}

function createLoadMoreControl() {
  const wrap = document.createElement('div');
  wrap.className = 'catalog-load-more';
  wrap.style.gridColumn = '1 / -1';
  wrap.style.display = 'flex';
  wrap.style.justifyContent = 'center';
  wrap.style.padding = '12px 0 4px';

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn outline';
  const remaining = Math.max(0, currentProducts.length - visibleCount);
  button.textContent = 'Load more products (' + remaining + ' remaining)';
  button.addEventListener('click', () => {
    visibleCount = Math.min(currentProducts.length, visibleCount + PAGE_SIZE);
    renderProducts();
  });

  wrap.appendChild(button);
  return wrap;
}

function renderProducts() {
  if (!grid) return;
  grid.innerHTML = '';

  if (!currentProducts.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-cart';
    empty.style.gridColumn = '1 / -1';

    const title = document.createElement('h2');
    title.textContent = 'No products to show';

    const text = document.createElement('p');
    text.textContent = searchTerm
      ? 'Nothing in the catalog matches "' + searchTerm + '".'
      : 'This part of the catalog is empty right now.';

    empty.append(title, text);
    grid.appendChild(empty);
    updateStatus();
    return;
  }

  const fragment = document.createDocumentFragment();
  const slice = currentProducts.slice(0, visibleCount);
  for (let i = 0; i < slice.length; i += 1) {
    fragment.appendChild(createCard(slice[i], i));
  }
  grid.appendChild(fragment);

  if (visibleCount < currentProducts.length) {
    grid.appendChild(createLoadMoreControl());
  }

  updateStatus();
}

// A failed request is NOT an empty catalogue. It gets its own panel with the
// endpoint that was called and a retry button, so the page never sits there
// saying "No products to show" while the API is down.
function renderError(message) {
  if (!grid) return;
  grid.innerHTML = '';

  const panel = document.createElement('div');
  panel.className = 'catalog-error';
  panel.setAttribute('role', 'alert');

  const title = document.createElement('h2');
  title.textContent = 'The catalogue could not be loaded';

  const text = document.createElement('p');
  text.textContent = message;

  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn';
  retry.textContent = 'Try again';
  retry.addEventListener('click', () => loadProducts());

  panel.append(title, text, retry);
  grid.appendChild(panel);
}

// Tabs: All / New arrivals / Offers. "Offers" only returns products that are
// genuinely discounted in the catalog, so it can legitimately be empty.
async function loadProducts() {
  if (!grid) return;
  const token = ++loadToken;
  try {
    let products;

    if (searchTerm) {
      showStatus('Searching…');
      products = await searchProducts(searchTerm);
    } else if (activeTab === 'new') {
      showStatus('Loading new arrivals…');
      products = await fetchNewProducts(12);
    } else if (activeTab === 'offers') {
      showStatus('Loading offers…');
      products = await fetchOffers(12);
    } else {
      showStatus('Loading catalog…');
      products = await fetchProducts(activeCategory);
    }

    if (token !== loadToken) return;

    currentProducts = Array.isArray(products) ? products : [];
    visibleCount = Math.min(PAGE_SIZE, currentProducts.length);
    renderProducts();
  } catch (err) {
    if (token !== loadToken) return;
    console.error(err);
    currentProducts = [];
    visibleCount = 0;
    const endpoint = searchTerm ? '/api/products/search' : '/api/products';
    const message = apiFailureMessage(PRODUCTS_API_URL + endpoint, err);
    showStatus(message, true);
    renderError(message);
  }
}

function selectCategory(name) {
  activeCategory = name;
  activeTab = 'all';
  setActiveTab('all');
  renderCategories();
  loadProducts();
}

function setActiveTab(tab) {
  activeTab = tab;
  const tabs = byId('catalogTabs');
  if (!tabs) return;
  for (const button of tabs.querySelectorAll('[data-tab]')) {
    const active = button.dataset.tab === tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  }
}

function initTabs() {
  const tabs = byId('catalogTabs');
  if (!tabs) return;
  tabs.addEventListener('click', (event) => {
    const button = event.target.closest('[data-tab]');
    if (!button) return;
    if (searchInput) searchInput.value = '';
    searchTerm = '';
    setActiveTab(button.dataset.tab);
    loadProducts();
  });
}

function initSearch() {
  if (!searchInput) return;
  searchInput.addEventListener('input', () => {
    const value = searchInput.value.trim();
    if (value === searchTerm && !searchTimer) return;
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchTimer = null;
      if (value === searchTerm) return;
      searchTerm = value;
      const seq = ++searchSeq;
      if (value) {
        activeTab = 'all';
        setActiveTab('all');
      }
      // Only latest debounced intent should trigger a request.
      if (seq === searchSeq) loadProducts();
    }, 300);
  });
}

async function init() {
  if (!grid || !statusBox) return;

  initTabs();
  initSearch();

  // Deep links from the header search, sidebar and category tiles:
  //   home.html?q=serum       -> prefilled search
  //   home.html?category=X    -> that category preselected
  //   home.html?tab=new       -> New Arrivals view
  //   home.html?tab=offers    -> Offers view
  //   home.html?tab=all       -> full catalogue
  //   home.html?tab=best      -> Best Sellers (no dedicated dataset; falls back to full catalogue)
  const params = new URLSearchParams(window.location.search);
  const query = (params.get('q') || '').trim();
  const requestedCategory = (params.get('category') || '').trim();
  const requestedTab = (params.get('tab') || '').trim().toLowerCase();

  // Apply deep-link state up front so the UI reflects the requested view even if
  // supporting data (such as categories) cannot be loaded.
  if (query) {
    searchTerm = query;
    if (searchInput) searchInput.value = query;
    activeTab = 'all';
  } else if (requestedTab === 'new' || requestedTab === 'offers') {
    activeTab = requestedTab;
    activeCategory = 'All';
  } else {
    activeTab = 'all';
  }
  setActiveTab(activeTab);

  try {
    showStatus('Loading catalog...');
    categories = await fetchCategories();
  } catch (err) {
    console.error(err);
    categories = [];
    const message = apiFailureMessage(PRODUCTS_API_URL + '/api/products/categories', err);
    showStatus(message, true);
  }

  if (requestedCategory) {
    const match = categories.find(
      (entry) => String(entry.category || '').toLowerCase() === requestedCategory.toLowerCase()
    );
    if (match) activeCategory = match.category;
  }

  renderCategories();

  try {
    await loadProducts();
  } catch (err) {
    console.error(err);
  }

  if ((query || activeCategory !== 'All' || requestedTab) && grid) {
    grid.scrollIntoView({ block: 'start' });
  }
}

init();
