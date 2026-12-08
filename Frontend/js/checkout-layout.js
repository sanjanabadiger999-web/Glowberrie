// Checkout summary enhancement for cart.html.
//
// The live cart bundle is a hashed asset, so this module never patches it. It
// only reads the authenticated cart snapshot and renders a richer order summary
// inside the existing #checkoutSummary container: real product thumbnail, name,
// quantity, unit price, line total, subtotal, shipping and final total.
//
// No price is sent anywhere and no payment/order logic is changed. The backend
// remains the only source of the amount that is actually charged.

import { fetchCart } from './cart-api.js';
import { createPlaceholder, formatMoney, resolveProductImageUrl } from './catalog.js';

const checkoutSection = document.getElementById('checkoutSection');
const checkoutForm = document.getElementById('checkoutForm');
const checkoutSummary = document.getElementById('checkoutSummary');
const paymentNotice = document.getElementById('paymentNotice');
const cartView = document.getElementById('cartView');

let refreshScheduled = false;
let selfRendering = false;

function tagFormField(id, className) {
  const group = document.getElementById(id)?.closest('.form-group');
  if (group) group.classList.add(className);
}

function prepareForm() {
  if (!checkoutForm) return;

  tagFormField('shipAddress', 'gb-checkout-address');
  tagFormField('shipNotes', 'gb-checkout-notes');

  if (paymentNotice && !checkoutForm.querySelector('.gb-checkout-status-label')) {
    const label = document.createElement('p');
    label.className = 'gb-checkout-status-label';
    label.textContent = 'Payment status';
    paymentNotice.before(label);
  }
}

function summaryRow(label, value, className = '') {
  const row = document.createElement('div');
  row.className = 'checkout-summary-line' + (className ? ' ' + className : '');

  const labelEl = document.createElement('span');
  labelEl.className = 'checkout-summary-label';
  labelEl.textContent = label;

  const valueEl = document.createElement('span');
  valueEl.className = 'checkout-summary-amount';
  valueEl.textContent = value || '—';

  row.append(labelEl, valueEl);
  return row;
}

function renderItem(item) {
  const row = document.createElement('article');
  row.className = 'gb-checkout-item';

  const media = document.createElement('div');
  media.className = 'gb-checkout-item-media';
  const imageUrl = resolveProductImageUrl(item.imageUrl);
  if (imageUrl) {
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = item.productName || 'Product image';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 54;
    img.height = 54;
    img.onerror = () => img.classList.add('is-broken');
    media.appendChild(img);
  } else {
    media.appendChild(createPlaceholder(item.productName));
  }

  const info = document.createElement('div');
  info.className = 'gb-checkout-item-info';

  const name = document.createElement('a');
  name.className = 'gb-checkout-item-name';
  name.href = 'product.html?pid=' + encodeURIComponent(item.productId);
  name.textContent = item.productName || 'Product';

  const quantity = Number(item.quantity) || 0;
  const unitPrice = item.unitPrice != null
    ? item.unitPrice
    : (quantity ? Number(item.totalPrice) / quantity : item.totalPrice);
  const meta = document.createElement('span');
  meta.className = 'gb-checkout-item-meta';
  meta.textContent = 'Qty ' + quantity + ' · ' + (formatMoney(unitPrice) || 'Price unavailable') + ' each';

  info.append(name, meta);

  const total = document.createElement('div');
  total.className = 'gb-checkout-item-total';
  total.textContent = formatMoney(item.totalPrice) || '—';

  row.append(media, info, total);
  return row;
}

function renderSummary(cart) {
  if (!cart || !Array.isArray(cart.items) || !cart.items.length) return;

  selfRendering = true;
  checkoutSummary.replaceChildren();

  const items = document.createElement('div');
  items.className = 'gb-checkout-items';
  for (const item of cart.items) {
    items.appendChild(renderItem(item));
  }
  checkoutSummary.appendChild(items);

  const subtotal = cart.items.reduce((sum, item) => sum + (Number(item.totalPrice) || 0), 0);
  const total = cart.totalAmount == null ? null : Number(cart.totalAmount);
  const shipping = total == null || Number.isNaN(total) ? null : Math.max(0, total - subtotal);

  const breakdown = document.createElement('div');
  breakdown.className = 'gb-checkout-breakdown';
  breakdown.append(
    summaryRow('Subtotal', formatMoney(subtotal)),
    summaryRow('Shipping', shipping == null ? 'Calculated at confirmation' : formatMoney(shipping))
  );
  checkoutSummary.appendChild(breakdown);

  const totalRow = document.createElement('div');
  totalRow.className = 'checkout-summary-total';

  const totalLabel = document.createElement('span');
  totalLabel.textContent = 'Final total';

  const totalAmount = document.createElement('strong');
  totalAmount.textContent = formatMoney(total) || 'Calculated at checkout';

  totalRow.append(totalLabel, totalAmount);
  checkoutSummary.appendChild(totalRow);

  setTimeout(() => {
    selfRendering = false;
  }, 0);
}

async function refreshSummary() {
  if (!checkoutSummary || !checkoutSection || checkoutSection.hidden) return;
  try {
    renderSummary(await fetchCart());
  } catch (_) {
    // A cart read failure must not break the existing checkout. The hashed
    // bundle's original summary stays in place as the fallback.
  }
}

function scheduleSummaryRender() {
  if (refreshScheduled || selfRendering) return;
  refreshScheduled = true;
  setTimeout(() => {
    refreshScheduled = false;
    refreshSummary();
  }, 0);
}

if (checkoutSection && checkoutForm && checkoutSummary) {
  prepareForm();
  scheduleSummaryRender();

  const observer = new MutationObserver(() => {
    if (!selfRendering) scheduleSummaryRender();
  });
  observer.observe(checkoutSummary, { childList: true });
  if (cartView) observer.observe(cartView, { childList: true, subtree: true });
}
