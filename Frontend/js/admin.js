import { AUTH_API_URL, API_BASE_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';
import { createProductImage, formatMoney } from './catalog.js';

const byId = (id) => document.getElementById(id);

const els = {
  alert: byId('alertBox'),
  sidebar: byId('adminSidebar'),
  scrim: byId('adminScrim'),
  sidebarToggle: byId('sidebarToggle'),
  adminUser: byId('adminUser'),
  logout: byId('adminLogout'),
  viewTitle: byId('viewTitle'),
  viewSubtitle: byId('viewSubtitle'),
  refreshAll: byId('refreshAllBtn'),

  stats: byId('adminStats'),
  recentOrders: byId('recentOrdersBody'),

  productBody: byId('productsTableBody'),
  productCount: byId('productCountNote'),
  productSearch: byId('productSearch'),
  categoryFilter: byId('categoryFilter'),
  categoryOptions: byId('categoryOptions'),
  productFilterChips: document.querySelectorAll('[data-filter]'),

  addFormHost: byId('addFormHost'),
  editFormHost: byId('editFormHost'),
  editProductSelect: byId('editProductSelect'),
  form: byId('productForm'),
  formError: byId('formError'),
  saveProduct: byId('saveProductBtn'),
  formCancel: byId('formCancel'),
  productId: byId('productId'),
  name: byId('productName'),
  category: byId('category'),
  brand: byId('brand'),
  price: byId('price'),
  discountPrice: byId('discountPrice'),
  offerText: byId('offerText'),
  rating: byId('rating'),
  stock: byId('stockQuantity'),
  available: byId('available'),
  description: byId('description'),
  benefits: byId('benefits'),
  imageRows: byId('imageRows'),
  addImage: byId('addImageBtn'),
  imageUpload: byId('imageUpload'),
  uploadImageBtn: byId('uploadImageBtn'),
  uploadStatus: byId('uploadStatus'),

  orderBody: byId('ordersTableBody'),
  orderCount: byId('orderCountNote'),
  orderSearch: byId('orderSearch'),
  orderStatusFilter: byId('orderStatusFilter'),
  orderDetailPanel: byId('orderDetailPanel'),
  orderDetailTitle: byId('orderDetailTitle'),
  orderDetailMeta: byId('orderDetailMeta'),
  orderDetailGrid: byId('orderDetailGrid'),
  orderItemsBody: byId('orderItemsBody'),
  closeOrderDetail: byId('closeOrderDetail'),

  customerBody: byId('customersTableBody'),
  customerCount: byId('customerCountNote'),
  customerSearch: byId('customerSearch'),
  customerDetailPanel: byId('customerDetailPanel'),
  customerDetailTitle: byId('customerDetailTitle'),
  customerDetailMeta: byId('customerDetailMeta'),
  customerDetailGrid: byId('customerDetailGrid'),
  customerOrdersBody: byId('customerOrdersBody'),
  closeCustomerDetail: byId('closeCustomerDetail'),

  paymentBody: byId('paymentsTableBody'),
  paymentCount: byId('paymentCountNote'),
  paymentSearch: byId('paymentSearch'),
  paymentStatusFilter: byId('paymentStatusFilter'),

  inventoryNote: byId('inventoryNote'),
  inventoryStats: byId('inventoryStats'),
  inventoryBody: byId('inventoryBody'),
  inventorySearch: byId('inventorySearch'),
  inventoryChips: document.querySelectorAll('[data-inventory-filter]'),
};

const VIEW_META = {
  dashboard: ['Dashboard', 'Live figures from the GlowBerrie database.'],
  products: ['Products', 'Manage catalog details, prices, images and offers.'],
  add: ['Add Product', 'Create a catalog product with manually entered prices.'],
  edit: ['Edit Product', 'Update an existing product and its stock.'],
  orders: ['Orders', 'Review customer orders and update their status.'],
  customers: ['Customers', 'Search registered customers and review their order history.'],
  payments: ['Payments', 'Inspect real Razorpay payments and verify their signatures.'],
  inventory: ['Inventory', 'Track stock, low-stock products and availability.'],
};

const ALLOWED_TRANSITIONS = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: ['REFUNDED'],
  REFUNDED: [],
};

const state = {
  view: 'dashboard',
  products: [],
  categories: new Set(),
  inventoryFilter: 'all',
  search: '',
  category: '',
  inventorySearch: '',
  orderSearch: '',
  orderStatus: '',
  currentOrder: null,
  customers: [],
  customerSearch: '',
  currentCustomer: null,
  payments: [],
  paymentSearch: '',
  paymentStatus: '',
};

let alertTimer = null;
let productSearchTimer = null;

/* ------------------------------ shared helpers ----------------------------- */

function showAlert(type, message) {
  if (!els.alert) return;
  window.clearTimeout(alertTimer);
  els.alert.className = 'alert';
  els.alert.textContent = message;
  void els.alert.offsetWidth;
  els.alert.classList.add('show', type);
  alertTimer = window.setTimeout(() => { els.alert.className = 'alert'; }, 6000);
}

function showFormError(message) {
  if (!els.formError) return;
  els.formError.textContent = message || '';
  els.formError.hidden = !message;
}

async function apiFetch(url, options = {}) {
  const response = await fetchWithAuth(url, options);

  if (response.status === 401) {
    auth.clearTokens();
    window.location.href = '/admin';
    throw new Error('Session expired. Please sign in again.');
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body && body.message) message = body.message;
    } catch (_) {
      // keep the status-based message
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}

function textCell(text, className) {
  const cell = document.createElement('td');
  if (className) cell.className = className;
  cell.textContent = text == null || text === '' ? '—' : String(text);
  return cell;
}

function badge(text, variant) {
  const span = document.createElement('span');
  span.className = `badge badge-${variant}`;
  span.textContent = text;
  return span;
}

function emptyRow(message, colspan) {
  const row = document.createElement('tr');
  const cell = document.createElement('td');
  cell.colSpan = colspan;
  cell.className = 'table-empty';
  cell.textContent = message;
  row.appendChild(cell);
  return row;
}

function loadingRow(message, colspan) {
  const row = emptyRow(message, colspan);
  row.querySelector('td').classList.add('table-loading');
  return row;
}

function parseMoney(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed) || Number(trimmed) <= 0) {
    throw new Error('Enter a positive price with at most two decimal places.');
  }
  return Number(trimmed).toFixed(2);
}

function parseStock(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;
  const amount = Number(trimmed);
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error('Stock quantity must be a whole number of 0 or more.');
  }
  return amount;
}

// Blank means "no display rating" (0). The backend maps 0 to a null rating.
function parseRating(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 0;
  const amount = Number(trimmed);
  if (!Number.isFinite(amount) || amount < 0 || amount > 5) {
    throw new Error('Rating must be a number between 0 and 5.');
  }
  return Math.round(amount * 10) / 10;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function statusTone(status) {
  if (status === 'DELIVERED') return 'good';
  if (status === 'CANCELLED' || status === 'REFUNDED') return 'danger';
  if (status === 'PENDING') return 'warn';
  return 'lavender';
}

function paymentTone(status) {
  if (status === 'CAPTURED') return 'good';
  if (status === 'FAILED' || status === 'CANCELLED' || status === 'REFUNDED') return 'danger';
  if (status === 'PENDING' || status === 'AUTHORIZED') return 'warn';
  return 'muted';
}

/* -------------------------------- access ----------------------------------- */

async function checkAdminAccess() {
  if (!auth.hasSession()) {
    window.location.href = '/admin';
    return false;
  }

  try {
    const user = await apiFetch(`${AUTH_API_URL}/api/me`);
    if (user.role !== 'ADMIN') {
      // Send non-admins to the dedicated admin sign-in page instead of leaving
      // them on a disabled console shell.
      window.location.replace('/admin?reason=forbidden');
      return false;
    }
    els.adminUser.textContent = user.username || 'Administrator';
    return true;
  } catch (_) {
    window.location.href = '/admin';
    return false;
  }
}

async function logout() {
  try {
    await apiFetch(`${AUTH_API_URL}/api/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: auth.getRefreshToken() }),
    });
  } catch (_) {
    // clear the local session even if the server call fails
  }
  auth.clearTokens();
  window.location.href = '/admin';
}

/* ----------------------------- navigation ---------------------------------- */

function openSidebar() {
  els.sidebar.classList.add('open');
  els.scrim.hidden = false;
}

function closeSidebar() {
  els.sidebar.classList.remove('open');
  els.scrim.hidden = true;
}

async function navigate(view) {
  if (!VIEW_META[view]) return;
  state.view = view;
  closeSidebar();

  document.querySelectorAll('.admin-view').forEach((panel) => {
    const active = panel.dataset.view === view;
    panel.hidden = !active;
    panel.classList.toggle('active', active);
  });
  document.querySelectorAll('.admin-nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.view === view);
  });

  els.viewTitle.textContent = VIEW_META[view][0];
  els.viewSubtitle.textContent = VIEW_META[view][1];

  if (view === 'dashboard') {
    await Promise.all([loadStats(), loadRecentOrders()]);
  } else if (view === 'products') {
    await loadProducts();
  } else if (view === 'add') {
    els.addFormHost.appendChild(els.form);
    prepareAddForm();
  } else if (view === 'edit') {
    els.editFormHost.appendChild(els.form);
    await prepareEditForm();
  } else if (view === 'orders') {
    await loadOrders();
  } else if (view === 'customers') {
    await loadCustomers();
  } else if (view === 'payments') {
    await loadPayments();
  } else if (view === 'inventory') {
    await loadInventory();
  }
}

function bindEvents() {
  document.querySelectorAll('.admin-nav-item').forEach((item) => {
    item.addEventListener('click', () => navigate(item.dataset.view));
  });
  document.querySelectorAll('[data-goto]').forEach((button) => {
    button.addEventListener('click', () => navigate(button.dataset.goto));
  });

  els.sidebarToggle.addEventListener('click', () => {
    if (els.sidebar.classList.contains('open')) closeSidebar();
    else openSidebar();
  });
  els.scrim.addEventListener('click', closeSidebar);
  els.logout.addEventListener('click', logout);
  els.refreshAll.addEventListener('click', reloadAll);

  els.productSearch.addEventListener('input', (event) => {
    state.search = event.target.value;
    // Name search is applied by the backend so it always searches the whole
    // catalogue, not just the rows currently on screen.
    window.clearTimeout(productSearchTimer);
    productSearchTimer = window.setTimeout(() => { loadProducts(); }, 250);
  });
  els.categoryFilter.addEventListener('change', (event) => {
    state.category = event.target.value;
    loadProducts();
  });
  els.productFilterChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      els.productFilterChips.forEach((item) => item.classList.toggle('active', item === chip));
      loadProducts();
    });
  });

  els.form.addEventListener('submit', saveProduct);
  els.formCancel.addEventListener('click', () => navigate('products'));
  if (els.addImage) {
    els.addImage.addEventListener('click', () => els.imageRows.appendChild(createImageRow('')));
  }
  if (els.uploadImageBtn) {
    els.uploadImageBtn.addEventListener('click', uploadProductImage);
  }
  els.editProductSelect.addEventListener('change', async (event) => {
    const pid = event.target.value;
    if (!pid) return;
    try {
      const product = await apiFetch(`${API_BASE_URL}/api/admin/products/${encodeURIComponent(pid)}`);
      fillProductForm(product);
    } catch (error) {
      showAlert('error', error.message);
    }
  });

  els.orderSearch.addEventListener('input', (event) => {
    state.orderSearch = event.target.value;
    loadOrders();
  });
  els.orderStatusFilter.addEventListener('change', (event) => {
    state.orderStatus = event.target.value;
    loadOrders();
  });
  els.closeOrderDetail.addEventListener('click', () => {
    els.orderDetailPanel.hidden = true;
    state.currentOrder = null;
  });

  els.customerSearch.addEventListener('input', (event) => {
    state.customerSearch = event.target.value;
    loadCustomers();
  });
  els.closeCustomerDetail.addEventListener('click', () => {
    els.customerDetailPanel.hidden = true;
    state.currentCustomer = null;
  });

  els.paymentSearch.addEventListener('input', (event) => {
    state.paymentSearch = event.target.value;
    loadPayments();
  });
  els.paymentStatusFilter.addEventListener('change', (event) => {
    state.paymentStatus = event.target.value;
    loadPayments();
  });

  els.inventorySearch.addEventListener('input', (event) => {
    state.inventorySearch = event.target.value;
    renderInventory();
  });
  els.inventoryChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      state.inventoryFilter = chip.dataset.inventoryFilter;
      els.inventoryChips.forEach((item) => item.classList.toggle('active', item === chip));
      renderInventory();
    });
  });
}

/* ------------------------------- dashboard --------------------------------- */

async function loadStats() {
  els.stats.setAttribute('aria-busy', 'true');
  try {
    const data = await apiFetch(`${API_BASE_URL}/api/admin/dashboard`);
    const cards = [
      { label: 'Products', value: data.totalProducts, hint: 'catalog rows' },
      { label: 'Customers', value: data.totalCustomers, hint: 'registered accounts' },
      { label: 'Orders', value: data.totalOrders, hint: 'orders placed' },
      { label: 'Pending orders', value: data.pendingOrders, hint: 'awaiting confirmation', tone: 'warn' },
      { label: 'Revenue', value: formatMoney(data.totalRevenue), hint: 'captured payments only', tone: 'good' },
      { label: 'Payments captured', value: data.paymentsCaptured, hint: 'successful payments', tone: 'good' },
      { label: 'Payments pending', value: data.paymentsPending, hint: 'not captured yet', tone: 'warn' },
      { label: 'Payments failed', value: data.paymentsFailed, hint: 'failed attempts', tone: 'error' },
      { label: 'Missing price', value: data.productsMissingPrice, hint: 'needs manual entry', tone: 'warn' },
      { label: 'Out of stock', value: data.outOfStock, hint: 'unavailable or zero stock', tone: 'warn' },
      { label: 'Low stock', value: data.lowStock, hint: '1 to 5 units available', tone: 'warn' },
      { label: 'Active offers', value: data.activeOffers, hint: 'discount below price' },
    ];

    els.stats.replaceChildren();
    cards.forEach((card) => {
      const article = document.createElement('article');
      article.className = `stat-card${card.tone ? ' stat-' + card.tone : ''}`;
      const label = document.createElement('div');
      label.className = 'stat-label';
      label.textContent = card.label;
      const value = document.createElement('div');
      value.className = 'stat-value';
      value.textContent = card.value == null || card.value === '' ? '—' : String(card.value);
      const hint = document.createElement('div');
      hint.className = 'stat-hint';
      hint.textContent = card.hint;
      article.append(label, value, hint);
      els.stats.appendChild(article);
    });
  } catch (error) {
    showAlert('error', error.message);
    const errorCard = document.createElement('div');
    errorCard.className = 'stat-card stat-error';
    errorCard.textContent = 'Statistics could not be loaded.';
    els.stats.replaceChildren(errorCard);
  } finally {
    els.stats.setAttribute('aria-busy', 'false');
  }
}

async function loadRecentOrders() {
  els.recentOrders.replaceChildren(loadingRow('Loading recent orders…', 5));
  try {
    const data = await apiFetch(`${API_BASE_URL}/api/admin/dashboard`);
    const orders = data.recentOrders || [];
    els.recentOrders.replaceChildren();
    if (!orders.length) {
      els.recentOrders.appendChild(emptyRow('No customer orders yet.', 5));
      return;
    }
    orders.forEach((order) => {
      const row = document.createElement('tr');

      const idCell = document.createElement('td');
      const number = document.createElement('strong');
      number.className = 'cell-name';
      number.textContent = order.orderNumber || `#${order.orderId}`;
      idCell.appendChild(number);
      row.appendChild(idCell);
      row.appendChild(textCell(order.customerName || order.shippingName || 'Customer'));
      const statusCell = document.createElement('td');
      statusCell.appendChild(badge(order.status || 'UNKNOWN', statusTone(order.status)));
      row.appendChild(statusCell);
      row.appendChild(textCell(formatMoney(order.totalAmount) || '—'));
      row.appendChild(textCell(formatDate(order.createdAt)));
      els.recentOrders.appendChild(row);
    });
  } catch (error) {
    showAlert('error', error.message);
    els.recentOrders.replaceChildren(emptyRow('Recent orders could not be loaded.', 5));
  }
}

/* ------------------------------- products ---------------------------------- */

async function loadProducts() {
  els.productBody.replaceChildren(loadingRow('Loading products…', 8));
  const activeChip = document.querySelector('.filter-chip.active[data-filter]');
  const filter = activeChip ? activeChip.dataset.filter : 'all';
  const params = new URLSearchParams();
  if (filter === 'missing') params.set('missingPrice', 'true');
  if (filter === 'outofstock') params.set('outOfStock', 'true');
  if (state.category) params.set('category', state.category);
  if (state.search) params.set('search', state.search);

  try {
    state.products = await apiFetch(`${API_BASE_URL}/api/admin/products?${params.toString()}`);
    mergeCategories(state.products);
    renderProducts();
  } catch (error) {
    showAlert('error', error.message);
    els.productBody.replaceChildren(emptyRow('Products could not be loaded.', 8));
    els.productCount.textContent = 'Products could not be loaded.';
  }
}

function mergeCategories(products) {
  products.forEach((product) => {
    if (product.category) state.categories.add(product.category);
  });

  const current = els.categoryFilter.value;
  els.categoryFilter.replaceChildren();
  const all = document.createElement('option');
  all.value = '';
  all.textContent = 'All categories';
  els.categoryFilter.appendChild(all);
  [...state.categories].sort((a, b) => a.localeCompare(b)).forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = category;
    els.categoryFilter.appendChild(option);
  });
  els.categoryFilter.value = state.categories.has(current) ? current : '';

  els.categoryOptions.replaceChildren();
  [...state.categories].sort((a, b) => a.localeCompare(b)).forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    els.categoryOptions.appendChild(option);
  });
}

function visibleProducts() {
  const activeChip = document.querySelector('.filter-chip.active[data-filter]');
  const filter = activeChip ? activeChip.dataset.filter : 'all';
  return state.products.filter((product) => {
    if (filter === 'priced' && product.missingPrice) return false;
    if (filter === 'offers' && !product.offerActive) return false;
    return true;
  });
}

function renderProducts() {
  const products = visibleProducts();
  els.productBody.replaceChildren();
  els.productCount.textContent =
    `Showing ${products.length} of ${state.products.length} product${state.products.length === 1 ? '' : 's'}`;

  if (!products.length) {
    els.productBody.appendChild(emptyRow('No products match the selected filters.', 8));
    return;
  }

  products.forEach((product) => {
    const row = document.createElement('tr');

    const imageCell = document.createElement('td');
    const thumbWrap = document.createElement('div');
    thumbWrap.className = 'admin-thumb-wrap';
    thumbWrap.appendChild(createProductImage(
      { imageUrl: product.imageUrls && product.imageUrls[0], productName: product.productName },
      'admin-thumb',
    ));
    imageCell.appendChild(thumbWrap);
    row.appendChild(imageCell);
    row.appendChild(textCell(product.pid));

    const nameCell = document.createElement('td');
    const name = document.createElement('strong');
    name.className = 'cell-name';
    name.textContent = product.productName || 'Unnamed product';
    nameCell.appendChild(name);
    if (product.brand) {
      const brand = document.createElement('span');
      brand.className = 'cell-subtle';
      brand.textContent = product.brand;
      nameCell.appendChild(brand);
    }
    row.appendChild(nameCell);
    row.appendChild(textCell(product.category));
    row.appendChild(buildPriceCell(product));
    row.appendChild(buildStockCell(product));
    row.appendChild(buildStatusCell(product));
    row.appendChild(buildProductActions(product));
    els.productBody.appendChild(row);
  });
}

function buildPriceCell(product) {
  const cell = document.createElement('td');
  if (product.missingPrice) {
    cell.appendChild(badge('Price missing', 'warn'));
    return cell;
  }
  const effective = product.offerActive ? product.discountPrice : product.price;
  const current = document.createElement('strong');
  current.className = 'price-main';
  current.textContent = formatMoney(effective) || '—';
  cell.appendChild(current);
  if (product.offerActive) {
    const was = document.createElement('span');
    was.className = 'price-was-small';
    was.textContent = formatMoney(product.price);
    cell.appendChild(was);
    cell.appendChild(badge('Offer', 'good'));
  }
  return cell;
}

function buildStockCell(product) {
  const cell = document.createElement('td');
  if (product.stockQuantity == null) {
    cell.textContent = 'Not set';
    return cell;
  }
  const strong = document.createElement('strong');
  strong.textContent = String(product.stockQuantity);
  cell.appendChild(strong);
  const note = document.createElement('span');
  note.className = 'cell-subtle';
  note.textContent = 'units';
  cell.appendChild(note);
  return cell;
}

function buildStatusCell(product) {
  const cell = document.createElement('td');
  cell.appendChild(badge(product.available ? 'Available' : 'Unavailable',
    product.available ? 'good' : 'muted'));
  if (product.outOfStock) cell.appendChild(badge('Out of stock', 'warn'));
  else if (product.lowStock) cell.appendChild(badge('Low stock', 'warn'));
  return cell;
}

function buildProductActions(product) {
  const cell = document.createElement('td');
  const actions = document.createElement('div');
  actions.className = 'row-actions';

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'btn small outline';
  edit.textContent = 'Edit';
  edit.addEventListener('click', async () => {
    await navigate('edit');
    els.editProductSelect.value = String(product.pid);
    fillProductForm(product);
  });

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn small danger';
  remove.textContent = 'Delete';
  remove.addEventListener('click', () => deleteProduct(product));

  actions.append(edit, remove);
  cell.appendChild(actions);
  return cell;
}

/* ---------------------------- product form --------------------------------- */

function prepareAddForm() {
  showFormError('');
  els.form.reset();
  els.productId.value = '';
  els.saveProduct.textContent = 'Add product';
  els.available.checked = true;
  if (els.uploadStatus) els.uploadStatus.textContent = '';
  renderImageRows(['']);
}

async function prepareEditForm() {
  try {
    if (!state.products.length) {
      state.products = await apiFetch(`${API_BASE_URL}/api/admin/products`);
      mergeCategories(state.products);
    }
    const current = els.editProductSelect.value;
    els.editProductSelect.replaceChildren();
    const prompt = document.createElement('option');
    prompt.value = '';
    prompt.textContent = 'Select a product…';
    els.editProductSelect.appendChild(prompt);
    state.products.forEach((product) => {
      const option = document.createElement('option');
      option.value = String(product.pid);
      option.textContent = `#${product.pid} — ${product.productName}`;
      els.editProductSelect.appendChild(option);
    });
    if (current && [...els.editProductSelect.options].some((o) => o.value === current)) {
      els.editProductSelect.value = current;
      const selected = state.products.find((p) => String(p.pid) === current);
      if (selected) fillProductForm(selected);
    } else {
      prepareBlankEditForm();
    }
  } catch (error) {
    showAlert('error', error.message);
    els.editProductSelect.replaceChildren(new Option('Could not load products', ''));
  }
}

function prepareBlankEditForm() {
  showFormError('');
  els.form.reset();
  els.productId.value = '';
  els.saveProduct.textContent = 'Save changes';
  if (els.uploadStatus) els.uploadStatus.textContent = '';
  renderImageRows(['']);
}

function fillProductForm(product) {
  showFormError('');
  els.form.reset();
  els.productId.value = product.pid == null ? '' : String(product.pid);
  els.saveProduct.textContent = 'Save changes';
  els.name.value = product.productName || '';
  els.category.value = product.category || '';
  els.brand.value = product.brand || '';
  els.price.value = product.price == null ? '' : product.price;
  els.discountPrice.value = product.discountPrice == null ? '' : product.discountPrice;
  els.offerText.value = product.offerText || '';
  els.rating.value = product.rating == null ? '' : product.rating;
  els.stock.value = product.stockQuantity == null ? '' : product.stockQuantity;
  els.available.checked = Boolean(product.available);
  els.description.value = product.description || '';
  els.benefits.value = product.benefits || '';
  if (els.uploadStatus) els.uploadStatus.textContent = '';
  renderImageRows(product.imageUrls && product.imageUrls.length ? product.imageUrls : ['']);
}

function renderImageRows(urls) {
  els.imageRows.replaceChildren();
  urls.forEach((url) => els.imageRows.appendChild(createImageRow(url)));
}

function createImageRow(url = '') {
  const row = document.createElement('div');
  row.className = 'image-row';

  const input = document.createElement('input');
  input.type = 'url';
  input.className = 'image-url-input';
  input.maxLength = 2048;
  input.placeholder = 'https://example.com/product.jpg';
  input.value = url || '';
  input.setAttribute('aria-label', 'Product image URL');

  const preview = document.createElement('div');
  preview.className = 'image-preview';

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'link-btn danger-link';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => {
    if (els.imageRows.children.length === 1) {
      input.value = '';
      updateImagePreview(input, preview);
    } else {
      row.remove();
    }
  });

  let previewTimer = null;
  input.addEventListener('input', () => {
    window.clearTimeout(previewTimer);
    previewTimer = window.setTimeout(() => updateImagePreview(input, preview), 300);
  });

  row.append(input, preview, remove);
  updateImagePreview(input, preview);
  return row;
}

function updateImagePreview(input, preview) {
  preview.replaceChildren();
  const url = input.value.trim();
  if (!url) {
    preview.textContent = 'No image';
    preview.classList.add('empty');
    return;
  }
  let isValid = false;
  try {
    const parsed = new URL(url);
    isValid = parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (_) {
    isValid = false;
  }
  if (!isValid) {
    preview.textContent = 'Invalid URL';
    preview.classList.add('empty');
    return;
  }
  preview.classList.remove('empty');
  const image = document.createElement('img');
  image.src = url;
  image.alt = 'Image preview';
  image.loading = 'lazy';
  image.onerror = () => {
    preview.replaceChildren();
    preview.textContent = 'Preview unavailable';
    preview.classList.add('empty');
  };
  preview.appendChild(image);
}

function collectImageUrls() {
  const inputs = [...els.imageRows.querySelectorAll('.image-url-input')];
  const urls = [];
  const seen = new Set();
  for (const input of inputs) {
    const value = input.value.trim();
    if (!value) continue;
    let parsed;
    try {
      parsed = new URL(value);
    } catch (_) {
      throw new Error(`"${value}" is not a valid image URL.`);
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Image URLs must start with http:// or https://.');
    }
    if (!seen.has(value)) {
      seen.add(value);
      urls.push(value);
    }
  }
  if (urls.length > 1) throw new Error('A product can have at most 1 image.');
  return urls;
}

async function uploadProductImage() {
  const file = els.imageUpload && els.imageUpload.files && els.imageUpload.files[0];
  if (!file) {
    showAlert('error', 'Choose an image file first.');
    return;
  }

  els.uploadImageBtn.disabled = true;
  els.uploadImageBtn.textContent = 'Uploading…';
  if (els.uploadStatus) els.uploadStatus.textContent = '';

  try {
    const formData = new FormData();
    formData.append('file', file);
    const result = await apiFetch(`${API_BASE_URL}/api/admin/uploads/product-image`, {
      method: 'POST',
      body: formData,
    });

    const input = els.imageRows.querySelector('.image-url-input');
    if (input) {
      input.value = result.url;
      input.dispatchEvent(new Event('input'));
    } else {
      renderImageRows([result.url]);
    }
    if (els.imageUpload) els.imageUpload.value = '';
    if (els.uploadStatus) els.uploadStatus.textContent = 'Uploaded. Save the product to keep it.';
    showAlert('success', 'Image uploaded.');
  } catch (error) {
    showAlert('error', error.message);
    if (els.uploadStatus) els.uploadStatus.textContent = error.message;
  } finally {
    els.uploadImageBtn.disabled = false;
    els.uploadImageBtn.textContent = 'Upload image';
  }
}

async function saveProduct(event) {
  event.preventDefault();
  showFormError('');

  try {
    const name = els.name.value.trim();
    const category = els.category.value.trim();
    if (!name) throw new Error('Product name is required.');
    if (!category) throw new Error('Category is required.');

    const price = parseMoney(els.price.value);
    const discountPrice = parseMoney(els.discountPrice.value);
    if (discountPrice != null && price == null) {
      throw new Error('Enter an original price before entering a discount price.');
    }
    if (discountPrice != null && price != null && Number(discountPrice) > Number(price)) {
      throw new Error('Discount price cannot be greater than the original price.');
    }

    const payload = {
      productName: name,
      category,
      brand: els.brand.value.trim() || null,
      price,
      discountPrice,
      offerText: els.offerText.value.trim() || null,
      rating: parseRating(els.rating.value),
      stockQuantity: parseStock(els.stock.value),
      available: els.available.checked,
      description: els.description.value.trim() || null,
      benefits: els.benefits.value.trim() || null,
      imageUrls: collectImageUrls(),
    };

    const id = els.productId.value;
    const url = id
      ? `${API_BASE_URL}/api/admin/products/${encodeURIComponent(id)}`
      : `${API_BASE_URL}/api/admin/products`;

    els.saveProduct.disabled = true;
    els.saveProduct.textContent = 'Saving…';
    const saved = await apiFetch(url, {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    showAlert('success', id ? `Saved ${saved.productName}.` : `Added ${saved.productName}.`);
    await Promise.all([loadProducts(), loadStats(), loadInventory()]);
    if (id) {
      fillProductForm(saved);
    } else {
      prepareAddForm();
      await navigate('products');
    }
  } catch (error) {
    showFormError(error.message);
    showAlert('error', error.message);
  } finally {
    els.saveProduct.disabled = false;
    els.saveProduct.textContent = els.productId.value ? 'Save changes' : 'Add product';
  }
}

async function deleteProduct(product) {
  const confirmed = window.confirm(
    `Delete "${product.productName}"?\n\nProducts in a customer cart or in order history cannot be deleted. Set them unavailable instead.`
  );
  if (!confirmed) return;

  try {
    await apiFetch(`${API_BASE_URL}/api/admin/products/${encodeURIComponent(product.pid)}`, {
      method: 'DELETE',
    });
    showAlert('success', `Deleted ${product.productName}.`);
    await Promise.all([loadProducts(), loadStats(), loadInventory()]);
  } catch (error) {
    showAlert('error', error.message);
  }
}

/* -------------------------------- orders ----------------------------------- */

async function loadOrders() {
  els.orderBody.replaceChildren(loadingRow('Loading orders…', 7));
  const params = new URLSearchParams();
  if (state.orderStatus) params.set('status', state.orderStatus);
  if (state.orderSearch) params.set('search', state.orderSearch);

  try {
    state.orders = await apiFetch(`${API_BASE_URL}/api/admin/orders?${params.toString()}`);
    renderOrders();
  } catch (error) {
    showAlert('error', error.message);
    els.orderBody.replaceChildren(emptyRow('Orders could not be loaded.', 7));
    els.orderCount.textContent = 'Orders could not be loaded.';
  }
}

function renderOrders() {
  els.orderBody.replaceChildren();
  els.orderCount.textContent = `${state.orders.length} order${state.orders.length === 1 ? '' : 's'} found`;

  if (!state.orders.length) {
    els.orderBody.appendChild(emptyRow('No orders match the selected filters.', 7));
    return;
  }

  state.orders.forEach((order) => {
    const row = document.createElement('tr');

    const idCell = document.createElement('td');
    const number = document.createElement('strong');
    number.className = 'cell-name';
    number.textContent = order.orderNumber || `#${order.orderId}`;
    idCell.appendChild(number);
    const idNote = document.createElement('span');
    idNote.className = 'cell-subtle';
    idNote.textContent = `ID ${order.orderId}`;
    idCell.appendChild(idNote);
    row.appendChild(idCell);

    const customerCell = document.createElement('td');
    const customerName = document.createElement('span');
    customerName.className = 'cell-name';
    customerName.textContent = order.customerName || order.shippingName || 'Customer';
    customerCell.appendChild(customerName);
    if (order.customerEmail) {
      const email = document.createElement('span');
      email.className = 'cell-subtle';
      email.textContent = order.customerEmail;
      customerCell.appendChild(email);
    }
    row.appendChild(customerCell);

    const paymentCell = document.createElement('td');
    paymentCell.appendChild(badge(order.paymentStatus || 'NO PAYMENT',
      order.paymentStatus === 'CAPTURED' ? 'good' : 'muted'));
    row.appendChild(paymentCell);

    const statusCell = document.createElement('td');
    statusCell.appendChild(badge(order.status || 'UNKNOWN', statusTone(order.status)));
    row.appendChild(statusCell);
    row.appendChild(textCell(formatMoney(order.totalAmount) || '—'));
    row.appendChild(textCell(formatDate(order.createdAt)));

    const actions = document.createElement('td');
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';
    const details = document.createElement('button');
    details.type = 'button';
    details.className = 'btn small outline';
    details.textContent = 'Details';
    details.addEventListener('click', () => showOrderDetails(order.orderId));
    actionsWrap.append(details, buildOrderStatusControl(order));
    actions.appendChild(actionsWrap);
    row.appendChild(actions);

    els.orderBody.appendChild(row);
  });
}

function buildOrderStatusControl(order) {
  const wrap = document.createElement('div');
  wrap.className = 'status-control';

  const current = order.status || 'PENDING';
  const nextStatuses = ALLOWED_TRANSITIONS[current] || [];
  const select = document.createElement('select');
  select.className = 'status-select';
  select.setAttribute('aria-label', `Status for order ${order.orderNumber}`);
  [current, ...nextStatuses].forEach((status) => {
    const option = document.createElement('option');
    option.value = status;
    option.textContent = status;
    select.appendChild(option);
  });

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn small outline';
  button.textContent = 'Update';
  if (!nextStatuses.length) {
    select.disabled = true;
    button.disabled = true;
    button.title = 'This status is final';
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    select.disabled = true;
    try {
      await apiFetch(`${API_BASE_URL}/api/admin/orders/${encodeURIComponent(order.orderId)}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: select.value }),
      });
      showAlert('success', `Order ${order.orderNumber} is now ${select.value}.`);
      await Promise.all([loadOrders(), loadStats()]);
      if (state.currentOrder && state.currentOrder.orderId === order.orderId) {
        await showOrderDetails(order.orderId);
      }
    } catch (error) {
      showAlert('error', error.message);
      button.disabled = false;
      select.disabled = false;
    }
  });

  wrap.append(select, button);
  return wrap;
}

async function showOrderDetails(orderId) {
  try {
    const order = await apiFetch(`${API_BASE_URL}/api/admin/orders/${encodeURIComponent(orderId)}`);
    state.currentOrder = order;
    els.orderDetailPanel.hidden = false;
    els.orderDetailTitle.textContent = `Order ${order.orderNumber}`;
    els.orderDetailMeta.textContent = `Placed ${formatDate(order.createdAt)} · ${order.status}`;

    const facts = [
      ['Customer', [order.customerName, order.customerEmail].filter(Boolean).join(' · ') || '—'],
      ['Phone', order.customerPhone || order.shippingPhone || '—'],
      ['Shipping name', order.shippingName || '—'],
      ['Shipping address', order.shippingAddress || '—'],
      ['Payment', [order.paymentStatus, order.paymentMethod].filter(Boolean).join(' · ') || 'No payment recorded'],
      ['Amounts', `Subtotal ${formatMoney(order.subtotal) || '—'} · Shipping ${formatMoney(order.shippingFee) || '—'} · Total ${formatMoney(order.totalAmount) || '—'}`],
      ['Notes', order.notes || '—'],
    ];

    els.orderDetailGrid.replaceChildren();
    facts.forEach(([label, value]) => {
      const card = document.createElement('div');
      card.className = 'detail-card';
      const heading = document.createElement('span');
      heading.className = 'stat-label';
      heading.textContent = label;
      const body = document.createElement('strong');
      body.textContent = value;
      card.append(heading, body);
      els.orderDetailGrid.appendChild(card);
    });

    els.orderItemsBody.replaceChildren();
    if (!order.items || !order.items.length) {
      els.orderItemsBody.appendChild(emptyRow('No ordered products were recorded.', 4));
      return;
    }
    order.items.forEach((item) => {
      const row = document.createElement('tr');
      const name = document.createElement('td');
      const strong = document.createElement('strong');
      strong.className = 'cell-name';
      strong.textContent = item.productName || `#${item.productId}`;
      name.appendChild(strong);
      if (item.productImageUrl) {
        const link = document.createElement('a');
        link.className = 'cell-subtle';
        link.href = item.productImageUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'View image';
        name.appendChild(link);
      }
      row.append(name,
        textCell(formatMoney(item.unitPrice) || '—'),
        textCell(item.quantity),
        textCell(formatMoney(item.subtotal) || '—'));
      els.orderItemsBody.appendChild(row);
    });
  } catch (error) {
    showAlert('error', error.message);
  }
}

/* ------------------------------- customers --------------------------------- */

async function loadCustomers() {
  els.customerBody.replaceChildren(loadingRow('Loading customers…', 7));
  const params = new URLSearchParams();
  if (state.customerSearch) params.set('search', state.customerSearch);

  try {
    state.customers = await apiFetch(`${API_BASE_URL}/api/admin/customers?${params.toString()}`);
    renderCustomers();
  } catch (error) {
    showAlert('error', error.message);
    els.customerBody.replaceChildren(emptyRow('Customers could not be loaded.', 7));
    els.customerCount.textContent = 'Customers could not be loaded.';
  }
}

function renderCustomers() {
  const customers = state.customers || [];
  els.customerBody.replaceChildren();
  els.customerCount.textContent =
    `${customers.length} customer${customers.length === 1 ? '' : 's'} found`;

  if (!customers.length) {
    els.customerBody.appendChild(emptyRow('No customers match this search.', 7));
    return;
  }

  customers.forEach((customer) => {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    const name = document.createElement('strong');
    name.className = 'cell-name';
    name.textContent = customer.username || `Customer #${customer.userId}`;
    nameCell.appendChild(name);
    if (customer.email) {
      const email = document.createElement('span');
      email.className = 'cell-subtle';
      email.textContent = customer.email;
      nameCell.appendChild(email);
    }
    row.appendChild(nameCell);

    row.appendChild(textCell(customer.phone));
    row.appendChild(textCell(customer.orderCount));
    row.appendChild(textCell(customer.capturedPaymentCount));
    row.appendChild(textCell(formatMoney(customer.totalSpent) || '—'));
    row.appendChild(textCell(formatDate(customer.createdAt)));

    const actions = document.createElement('td');
    const actionsWrap = document.createElement('div');
    actionsWrap.className = 'row-actions';

    const details = document.createElement('button');
    details.type = 'button';
    details.className = 'btn small outline';
    details.textContent = 'Details';
    details.addEventListener('click', () => showCustomerDetails(customer.userId));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'btn small danger';
    remove.textContent = 'Delete';
    remove.addEventListener('click', () => deleteCustomer(customer));

    actionsWrap.append(details, remove);
    actions.appendChild(actionsWrap);
    row.appendChild(actions);

    els.customerBody.appendChild(row);
  });
}

async function showCustomerDetails(userId) {
  try {
    const detail = await apiFetch(`${API_BASE_URL}/api/admin/customers/${encodeURIComponent(userId)}`);
    state.currentCustomer = detail;
    const customer = detail.customer || {};

    els.customerDetailPanel.hidden = false;
    els.customerDetailTitle.textContent = customer.username || `Customer #${userId}`;
    els.customerDetailMeta.textContent =
      `Joined ${formatDate(customer.createdAt)} · ${customer.orderCount || 0} order${customer.orderCount === 1 ? '' : 's'}`;

    const facts = [
      ['Username', customer.username || '—'],
      ['Email', customer.email || '—'],
      ['Phone', customer.phone || '—'],
      ['Role', customer.role || '—'],
      ['Orders', String(customer.orderCount == null ? 0 : customer.orderCount)],
      ['Captured payments', String(customer.capturedPaymentCount == null ? 0 : customer.capturedPaymentCount)],
      ['Total spent', formatMoney(customer.totalSpent) || '—'],
      ['Last order', customer.lastOrderAt ? formatDate(customer.lastOrderAt) : '—'],
    ];

    els.customerDetailGrid.replaceChildren();
    facts.forEach(([label, value]) => {
      const card = document.createElement('div');
      card.className = 'detail-card';
      const heading = document.createElement('span');
      heading.className = 'stat-label';
      heading.textContent = label;
      const body = document.createElement('strong');
      body.textContent = value;
      card.append(heading, body);
      els.customerDetailGrid.appendChild(card);
    });

    const orders = detail.orders || [];
    els.customerOrdersBody.replaceChildren();
    if (!orders.length) {
      els.customerOrdersBody.appendChild(emptyRow('This customer has not placed any orders.', 5));
      return;
    }
    orders.forEach((order) => {
      const row = document.createElement('tr');

      const idCell = document.createElement('td');
      const number = document.createElement('strong');
      number.className = 'cell-name';
      number.textContent = order.orderNumber || `#${order.orderId}`;
      idCell.appendChild(number);
      row.appendChild(idCell);

      const statusCell = document.createElement('td');
      statusCell.appendChild(badge(order.status || 'UNKNOWN', statusTone(order.status)));
      row.appendChild(statusCell);

      const paymentCell = document.createElement('td');
      paymentCell.appendChild(badge(order.paymentStatus || 'NO PAYMENT',
        order.paymentStatus === 'CAPTURED' ? 'good' : 'muted'));
      row.appendChild(paymentCell);

      row.appendChild(textCell(formatMoney(order.totalAmount) || '—'));
      row.appendChild(textCell(formatDate(order.createdAt)));
      els.customerOrdersBody.appendChild(row);
    });
  } catch (error) {
    showAlert('error', error.message);
  }
}

async function deleteCustomer(customer) {
  const confirmed = window.confirm(
    `Delete customer "${customer.username}"?\n\nAccounts with orders or payment records cannot be deleted; those records must be preserved.`
  );
  if (!confirmed) return;

  try {
    await apiFetch(`${API_BASE_URL}/api/admin/customers/${encodeURIComponent(customer.userId)}`, {
      method: 'DELETE',
    });
    showAlert('success', `Deleted customer ${customer.username}.`);
    if (state.currentCustomer
      && state.currentCustomer.customer
      && state.currentCustomer.customer.userId === customer.userId) {
      els.customerDetailPanel.hidden = true;
      state.currentCustomer = null;
    }
    await Promise.all([loadCustomers(), loadStats()]);
  } catch (error) {
    showAlert('error', error.message);
  }
}

/* -------------------------------- payments --------------------------------- */

async function loadPayments() {
  els.paymentBody.replaceChildren(loadingRow('Loading payments…', 8));
  const params = new URLSearchParams();
  if (state.paymentStatus) params.set('status', state.paymentStatus);
  if (state.paymentSearch) params.set('search', state.paymentSearch);

  try {
    state.payments = await apiFetch(`${API_BASE_URL}/api/admin/payments?${params.toString()}`);
    renderPayments();
  } catch (error) {
    showAlert('error', error.message);
    els.paymentBody.replaceChildren(emptyRow('Payments could not be loaded.', 8));
    els.paymentCount.textContent = 'Payments could not be loaded.';
  }
}

function signatureBadge(payment) {
  if (!payment.signaturePresent) return badge('No signature', 'muted');
  if (payment.signatureVerified === true) return badge('Verified', 'good');
  if (payment.signatureVerified === false) return badge('Invalid', 'danger');
  return badge('Unverified', 'muted');
}

function renderPayments() {
  const payments = state.payments || [];
  els.paymentBody.replaceChildren();
  els.paymentCount.textContent =
    `${payments.length} payment${payments.length === 1 ? '' : 's'} found`;

  if (!payments.length) {
    els.paymentBody.appendChild(emptyRow('No payments match the selected filters.', 9));
    return;
  }

  payments.forEach((payment) => {
    const row = document.createElement('tr');

    const idCell = document.createElement('td');
    const id = document.createElement('strong');
    id.className = 'cell-name';
    id.textContent = `Payment #${payment.paymentId}`;
    idCell.appendChild(id);
    if (payment.razorpayPaymentId) {
      const ref = document.createElement('span');
      ref.className = 'cell-subtle';
      ref.textContent = payment.razorpayPaymentId;
      idCell.appendChild(ref);
    }
    row.appendChild(idCell);

    const orderCell = document.createElement('td');
    const order = document.createElement('strong');
    order.className = 'cell-name';
    order.textContent = payment.orderNumber || (payment.orderId ? `#${payment.orderId}` : '—');
    orderCell.appendChild(order);
    if (payment.orderStatus) {
      const note = document.createElement('span');
      note.className = 'cell-subtle';
      note.textContent = payment.orderStatus;
      orderCell.appendChild(note);
    }
    row.appendChild(orderCell);

    const customerCell = document.createElement('td');
    const customer = document.createElement('span');
    customer.className = 'cell-name';
    customer.textContent = payment.customerName || 'Customer';
    customerCell.appendChild(customer);
    if (payment.customerEmail) {
      const email = document.createElement('span');
      email.className = 'cell-subtle';
      email.textContent = payment.customerEmail;
      customerCell.appendChild(email);
    }
    row.appendChild(customerCell);

    row.appendChild(textCell(formatMoney(payment.amount) || '—'));

    const methodCell = document.createElement('td');
    methodCell.appendChild(badge(
      payment.method ? payment.method.toUpperCase() : 'RAZORPAY', 'muted'));
    row.appendChild(methodCell);

    const statusCell = document.createElement('td');
    statusCell.appendChild(badge(payment.status || 'UNKNOWN', paymentTone(payment.status)));
    row.appendChild(statusCell);

    const signatureCell = document.createElement('td');
    signatureCell.appendChild(signatureBadge(payment));
    row.appendChild(signatureCell);

    row.appendChild(textCell(formatDate(payment.createdAt)));

    const actions = document.createElement('td');
    const verify = document.createElement('button');
    verify.type = 'button';
    verify.className = 'btn small outline';
    verify.textContent = 'Verify';
    verify.disabled = !payment.signaturePresent;
    if (!payment.signaturePresent) verify.title = 'No stored signature to verify';
    verify.addEventListener('click', () => verifyPayment(payment, verify));
    actions.appendChild(verify);
    row.appendChild(actions);

    els.paymentBody.appendChild(row);
  });
}

async function verifyPayment(payment, button) {
  button.disabled = true;
  button.textContent = 'Checking…';
  try {
    const result = await apiFetch(
      `${API_BASE_URL}/api/admin/payments/${encodeURIComponent(payment.paymentId)}/verify`,
      { method: 'POST' },
    );
    showAlert(result.verified ? 'success' : 'error', result.message || 'Signature check finished.');
    await loadPayments();
  } catch (error) {
    showAlert('error', error.message);
    button.disabled = false;
    button.textContent = 'Verify';
  }
}

/* ------------------------------- inventory --------------------------------- */

async function loadInventory() {
  els.inventoryBody.replaceChildren(loadingRow('Loading inventory…', 5));
  try {
    state.products = await apiFetch(`${API_BASE_URL}/api/admin/products`);
    mergeCategories(state.products);
    renderInventory();
  } catch (error) {
    showAlert('error', error.message);
    els.inventoryBody.replaceChildren(emptyRow('Inventory could not be loaded.', 5));
    els.inventoryNote.textContent = 'Inventory could not be loaded.';
  }
}

function visibleInventory() {
  const query = state.inventorySearch.trim().toLowerCase();
  return state.products.filter((product) => {
    if (state.inventoryFilter === 'low' && !product.lowStock) return false;
    if (state.inventoryFilter === 'out' && !product.outOfStock) return false;
    if (!query) return true;
    return (product.productName || '').toLowerCase().includes(query);
  });
}

function renderInventory() {
  const products = visibleInventory();
  const lowCount = state.products.filter((product) => product.lowStock).length;
  const outCount = state.products.filter((product) => product.outOfStock).length;

  els.inventoryNote.textContent = `Showing ${products.length} of ${state.products.length} products`;
  els.inventoryStats.replaceChildren();
  [
    { label: 'Total products', value: state.products.length, tone: '' },
    { label: 'Low stock', value: lowCount, tone: 'stat-warn' },
    { label: 'Out of stock', value: outCount, tone: 'stat-error' },
  ].forEach((card) => {
    const article = document.createElement('article');
    article.className = `stat-card ${card.tone}`.trim();
    const label = document.createElement('div');
    label.className = 'stat-label';
    label.textContent = card.label;
    const value = document.createElement('div');
    value.className = 'stat-value';
    value.textContent = String(card.value);
    article.append(label, value);
    els.inventoryStats.appendChild(article);
  });

  els.inventoryBody.replaceChildren();
  if (!products.length) {
    els.inventoryBody.appendChild(emptyRow('No products match the selected inventory filters.', 5));
    return;
  }

  products.forEach((product) => {
    const row = document.createElement('tr');

    const nameCell = document.createElement('td');
    const strong = document.createElement('strong');
    strong.className = 'cell-name';
    strong.textContent = product.productName || `#${product.pid}`;
    nameCell.appendChild(strong);
    const id = document.createElement('span');
    id.className = 'cell-subtle';
    id.textContent = `ID ${product.pid}`;
    nameCell.appendChild(id);
    row.appendChild(nameCell);

    row.appendChild(textCell(product.stockQuantity == null ? 'Not set' : product.stockQuantity));

    const updateCell = document.createElement('td');
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.className = 'stock-input';
    input.value = product.stockQuantity == null ? '' : product.stockQuantity;
    input.setAttribute('aria-label', `Stock for ${product.productName}`);
    const update = document.createElement('button');
    update.type = 'button';
    update.className = 'btn small outline';
    update.textContent = 'Save';
    update.addEventListener('click', async () => {
      try {
        const quantity = parseStock(input.value);
        if (quantity == null) throw new Error('Enter a stock quantity first.');
        update.disabled = true;
        await apiFetch(`${API_BASE_URL}/api/admin/products/${encodeURIComponent(product.pid)}/stock`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stockQuantity: quantity }),
        });
        showAlert('success', `Stock updated for ${product.productName}.`);
        await Promise.all([loadInventory(), loadStats(), loadProducts()]);
      } catch (error) {
        showAlert('error', error.message);
        update.disabled = false;
      }
    });
    const updateWrap = document.createElement('div');
    updateWrap.className = 'row-actions';
    updateWrap.append(input, update);
    updateCell.appendChild(updateWrap);
    row.appendChild(updateCell);

    const availabilityCell = document.createElement('td');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'btn small outline';
    toggle.textContent = product.available ? 'Make unavailable' : 'Make available';
    toggle.addEventListener('click', async () => {
      toggle.disabled = true;
      try {
        await apiFetch(`${API_BASE_URL}/api/admin/products/${encodeURIComponent(product.pid)}/availability`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ available: !product.available }),
        });
        showAlert('success', `Availability updated for ${product.productName}.`);
        await Promise.all([loadInventory(), loadStats(), loadProducts()]);
      } catch (error) {
        showAlert('error', error.message);
        toggle.disabled = false;
      }
    });
    availabilityCell.appendChild(toggle);
    row.appendChild(availabilityCell);

    const stateCell = document.createElement('td');
    stateCell.appendChild(badge(product.available ? 'Available' : 'Unavailable',
      product.available ? 'good' : 'muted'));
    if (product.lowStock) stateCell.appendChild(badge('Low stock', 'warn'));
    if (product.outOfStock) stateCell.appendChild(badge('Out of stock', 'danger'));
    row.appendChild(stateCell);

    els.inventoryBody.appendChild(row);
  });
}

/* --------------------------------- init ------------------------------------ */

async function reloadAll() {
  els.refreshAll.disabled = true;
  els.refreshAll.textContent = 'Refreshing…';
  try {
    await Promise.all([
      loadStats(),
      loadRecentOrders(),
      loadProducts(),
      loadOrders(),
      loadCustomers(),
      loadPayments(),
      loadInventory(),
    ]);
    showAlert('success', 'All admin data refreshed.');
  } finally {
    els.refreshAll.disabled = false;
    els.refreshAll.textContent = 'Refresh data';
  }
}

async function init() {
  bindEvents();
  const allowed = await checkAdminAccess();
  if (!allowed) return;
  renderImageRows(['']);
  await navigate('dashboard');
}

init();
