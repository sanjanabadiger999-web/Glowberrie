import { auth } from './auth.js';
import { createPlaceholder, formatMoney } from './catalog.js';
import {
  cancelOrder,
  createRazorpayOrder,
  fetchOrder,
  fetchOrders,
  verifyRazorpayPayment,
} from './orders-api.js';
import { getPaymentConfig, paymentNoticeMessage } from './payment-config.js';
import { openRazorpayCheckout } from './razorpay.js';

const view = document.getElementById('ordersView');
const statusBox = document.getElementById('ordersStatus');
const alertBox = document.getElementById('alertBox');

const params = new URLSearchParams(window.location.search);
const selectedOrderId = params.get('order');
const paidFlag = params.get('paid') === '1';

let razorpayConfig = null;
let busy = false;
let checkingPaymentConfig = false;

/* ------------------------------- helpers -------------------------------- */

function showAlert(type, message) {
  alertBox.className = 'alert show ' + type;
  alertBox.textContent = message;
}

function clearAlert() {
  alertBox.className = 'alert';
  alertBox.textContent = '';
}

function setStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle('error', isError);
}

function label(value) {
  if (!value) return 'Unknown';
  return value.charAt(0) + value.slice(1).toLowerCase();
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusBadge(status) {
  const span = document.createElement('span');
  span.className = 'order-badge status-' + String(status || 'unknown').toLowerCase();
  span.textContent = label(status);
  return span;
}

function paymentBadge(paymentStatus, paymentMethod) {
  const span = document.createElement('span');

  if (paymentMethod === 'COD') {
    if (paymentStatus === 'CAPTURED') {
      span.className = 'order-badge pay-captured';
      span.textContent = 'Paid on delivery';
    } else if (paymentStatus === 'CANCELLED') {
      span.className = 'order-badge pay-cancelled';
      span.textContent = 'Cash order cancelled';
    } else {
      span.className = 'order-badge pay-cod';
      span.textContent = 'Cash on delivery';
    }
    return span;
  }

  if (!paymentStatus) {
    span.className = 'order-badge pay-none';
    span.textContent = 'Payment not started';
    return span;
  }
  span.className = 'order-badge pay-' + String(paymentStatus).toLowerCase();
  span.textContent = 'Payment: ' + label(paymentStatus);
  return span;
}

function canPay(order) {
  if (!order) return false;
  if (order.paymentMethod === 'COD') return false;
  if (order.status !== 'PENDING') return false;
  return order.paymentStatus !== 'CAPTURED' && order.paymentStatus !== 'AUTHORIZED';
}

function canCancel(order) {
  if (!order) return false;
  if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') return false;
  return order.paymentStatus !== 'CAPTURED' && order.paymentStatus !== 'AUTHORIZED';
}

function itemSummary(order) {
  const items = order.items || [];
  if (!items.length) return 'No items';
  const shown = items.slice(0, 3).map((item) => item.quantity + ' x ' + item.productName);
  const extra = items.length - shown.length;
  return shown.join(', ') + (extra > 0 ? ' and ' + extra + ' more' : '');
}

function createThumb(item) {
  const media = document.createElement('div');
  media.className = 'order-item-media';
  if (item.productImageUrl) {
    const img = document.createElement('img');
    img.src = item.productImageUrl;
    img.alt = item.productName;
    img.loading = 'lazy';
    img.onerror = () => img.replaceWith(createPlaceholder(item.productName));
    media.appendChild(img);
  } else {
    media.appendChild(createPlaceholder(item.productName));
  }
  return media;
}

/* ------------------------------ actions --------------------------------- */

async function ensureConfig(force = false) {
  if (!force && razorpayConfig) return razorpayConfig;
  razorpayConfig = await getPaymentConfig({ force });
  return razorpayConfig;
}

async function payOrder(order, button) {
  if (busy || checkingPaymentConfig) return;
  clearAlert();

  const original = button ? button.textContent : '';
  checkingPaymentConfig = true;
  if (button) {
    button.disabled = true;
    button.textContent = 'Checking payment...';
  }

  let config;
  try {
    // Fresh check on every attempt: a sleeping backend or keys added after
    // page load must not leave the customer stuck on a stale "unavailable".
    config = await ensureConfig(true);
  } finally {
    checkingPaymentConfig = false;
    if (button && !busy) {
      button.disabled = false;
      button.textContent = original;
    }
  }

  if (!config.configured) {
    showAlert('error', paymentNoticeMessage(config));
    return;
  }

  busy = true;
  if (button) {
    button.disabled = true;
    button.textContent = 'Opening payment...';
  }

  try {
    const payment = await createRazorpayOrder(order.orderId);

    await openRazorpayCheckout({
      key: payment.key || config.key,
      razorpayOrderId: payment.razorpay_order_id,
      amount: payment.amount,
      currency: payment.currency,
      orderNumber: payment.order_number || order.orderNumber,
      prefill: { name: order.shippingName, contact: order.shippingPhone },
      methods: config.methods,
      onSuccess: async (response) => {
        try {
          await verifyRazorpayPayment({
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          showAlert('success', 'Payment successful. Your order is confirmed.');
          setTimeout(() => {
            window.location.href =
              'orders.html?order=' + encodeURIComponent(order.orderId) + '&paid=1';
          }, 600);
        } catch (err) {
          showAlert('error', 'We could not confirm the payment automatically: ' + err.message);
          setTimeout(() => window.location.reload(), 1400);
        }
      },
      onDismiss: () => {
        busy = false;
        if (button) {
          button.disabled = false;
          button.textContent = original;
        }
        showAlert(
          'info',
          'Payment was cancelled. You can pay for this order from your orders list at any time.'
        );
      },
      onFailure: () => {
        showAlert(
          'error',
          'That payment attempt did not go through. Try another method, or close the window.'
        );
      },
    });
  } catch (err) {
    busy = false;
    if (button) {
      button.disabled = false;
      button.textContent = original;
    }
    showAlert('error', err.message || 'The payment could not be started.');
  }
}

async function cancelOrderFlow(order, button) {
  if (busy) return;
  const ok = window.confirm(
    'Cancel order ' + order.orderNumber +
      '? The reserved stock will be released. This cannot be undone.'
  );
  if (!ok) return;

  busy = true;
  button.disabled = true;
  button.textContent = 'Cancelling...';

  try {
    await cancelOrder(order.orderId);
    showAlert('success', 'Order ' + order.orderNumber + ' has been cancelled.');
    await load();
  } catch (err) {
    showAlert('error', err.message);
    button.disabled = false;
    button.textContent = 'Cancel order';
  } finally {
    busy = false;
  }
}

function actionButtons(order) {
  const wrap = document.createElement('div');
  wrap.className = 'order-actions';

  if (canPay(order)) {
    const pay = document.createElement('button');
    pay.type = 'button';
    pay.className = 'btn';
    pay.textContent = 'Pay now';
    pay.addEventListener('click', () => payOrder(order, pay));
    wrap.appendChild(pay);
  }

  if (canCancel(order)) {
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn outline';
    cancel.textContent = 'Cancel order';
    cancel.addEventListener('click', () => cancelOrderFlow(order, cancel));
    wrap.appendChild(cancel);
  }

  return wrap;
}

/* ------------------------------- list view ------------------------------ */

function renderEmpty() {
  view.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'empty-cart';

  const title = document.createElement('h2');
  title.textContent = 'No orders yet';

  const text = document.createElement('p');
  text.textContent = 'When you place an order it will appear here, with its payment and delivery status.';

  const link = document.createElement('a');
  link.className = 'btn';
  link.href = 'home.html';
  link.textContent = 'Start shopping';

  box.append(title, text, link);
  view.appendChild(box);
}

function orderCard(order) {
  const card = document.createElement('article');
  card.className = 'order-card';

  const head = document.createElement('header');
  head.className = 'order-card-head';

  const meta = document.createElement('div');
  const number = document.createElement('h2');
  number.className = 'order-number';
  number.textContent = order.orderNumber;
  const date = document.createElement('p');
  date.className = 'order-date';
  date.textContent = order.createdAt ? 'Placed ' + formatDate(order.createdAt) : '';
  meta.append(number, date);

  const badges = document.createElement('div');
  badges.className = 'order-badges';
  badges.append(statusBadge(order.status), paymentBadge(order.paymentStatus, order.paymentMethod));

  head.append(meta, badges);

  const items = document.createElement('p');
  items.className = 'order-card-items';
  items.textContent = itemSummary(order);

  const foot = document.createElement('footer');
  foot.className = 'order-card-foot';

  const total = document.createElement('div');
  total.className = 'order-total';
  total.textContent = 'Total ';
  const amount = document.createElement('strong');
  amount.textContent = formatMoney(order.totalAmount) || '-';
  total.appendChild(amount);

  const actions = document.createElement('div');
  actions.className = 'order-actions';

  const details = document.createElement('a');
  details.className = 'btn outline';
  details.href = 'orders.html?order=' + encodeURIComponent(order.orderId);
  details.textContent = 'View details';
  actions.appendChild(details);

  const extra = actionButtons(order);
  if (extra.children.length) actions.appendChild(extra);

  foot.append(total, actions);
  card.append(head, items, foot);
  return card;
}

function renderList(orders) {
  view.innerHTML = '';

  if (!orders.length) {
    renderEmpty();
    return;
  }

  const list = document.createElement('div');
  list.className = 'orders-list';
  for (const order of orders) {
    list.appendChild(orderCard(order));
  }
  view.appendChild(list);
}

/* ------------------------------ detail view ----------------------------- */

function renderDetail(order) {
  view.innerHTML = '';

  const back = document.createElement('a');
  back.className = 'back-link';
  back.href = 'orders.html';
  back.textContent = '\u2190 Back to orders';
  view.appendChild(back);

  const card = document.createElement('article');
  card.className = 'order-detail';

  const head = document.createElement('header');
  head.className = 'order-detail-head';

  const meta = document.createElement('div');
  const number = document.createElement('h2');
  number.className = 'order-number';
  number.textContent = order.orderNumber;
  const date = document.createElement('p');
  date.className = 'order-date';
  date.textContent = order.createdAt ? 'Placed ' + formatDate(order.createdAt) : '';
  meta.append(number, date);

  const badges = document.createElement('div');
  badges.className = 'order-badges';
  badges.append(statusBadge(order.status), paymentBadge(order.paymentStatus, order.paymentMethod));

  head.append(meta, badges);
  card.appendChild(head);

  if (paidFlag && order.paymentStatus === 'CAPTURED') {
    const success = document.createElement('div');
    success.className = 'alert show success order-paid-banner';
    success.textContent = 'Payment received. Your order is confirmed.';
    card.appendChild(success);
  }

  const items = document.createElement('div');
  items.className = 'order-detail-items';
  for (const item of order.items || []) {
    const row = document.createElement('div');
    row.className = 'order-item';

    const info = document.createElement('div');
    const name = document.createElement('a');
    name.className = 'order-item-name';
    name.href = 'product.html?pid=' + item.productId;
    name.textContent = item.productName;
    const qty = document.createElement('span');
    qty.className = 'order-item-qty';
    qty.textContent =
      item.quantity + ' x ' + (formatMoney(item.unitPrice) || 'price unavailable');
    info.append(name, qty);

    const subtotal = document.createElement('div');
    subtotal.className = 'order-item-subtotal';
    subtotal.textContent = formatMoney(item.subtotal) || '-';

    row.append(createThumb(item), info, subtotal);
    items.appendChild(row);
  }
  card.appendChild(items);

  const totals = document.createElement('div');
  totals.className = 'order-totals';
  totals.appendChild(totalRow('Subtotal', order.subtotal));
  totals.appendChild(totalRow('Shipping', order.shippingFee));
  const grand = totalRow('Total', order.totalAmount);
  grand.classList.add('order-total-grand');
  totals.appendChild(grand);
  card.appendChild(totals);

  const delivery = document.createElement('section');
  delivery.className = 'order-delivery';
  const deliveryTitle = document.createElement('h3');
  deliveryTitle.textContent = 'Delivery details';
  delivery.appendChild(deliveryTitle);

  const list = document.createElement('dl');
  list.appendChild(definition('Name', order.shippingName));
  list.appendChild(definition('Phone', order.shippingPhone));
  list.appendChild(definition('Address', order.shippingAddress));
  if (order.notes) list.appendChild(definition('Notes', order.notes));
  delivery.appendChild(list);
  card.appendChild(delivery);

  const actions = actionButtons(order);
  if (actions.children.length) {
    const actionWrap = document.createElement('footer');
    actionWrap.className = 'order-detail-actions';
    actionWrap.appendChild(actions);
    card.appendChild(actionWrap);
  }

  view.appendChild(card);
}

function totalRow(name, value) {
  const row = document.createElement('div');
  row.className = 'order-total-row';
  const labelEl = document.createElement('span');
  labelEl.textContent = name;
  const amount = document.createElement('span');
  amount.textContent = formatMoney(value) || '-';
  row.append(labelEl, amount);
  return row;
}

function definition(term, value) {
  const wrap = document.createElement('div');
  wrap.className = 'order-definition';
  const dt = document.createElement('dt');
  dt.textContent = term;
  const dd = document.createElement('dd');
  dd.textContent = value || '-';
  wrap.append(dt, dd);
  return wrap;
}

/* -------------------------------- load ---------------------------------- */

async function load() {
  setStatus('Loading your orders...');
  try {
    if (selectedOrderId) {
      const order = await fetchOrder(selectedOrderId);
      renderDetail(order);
      setStatus('Order ' + order.orderNumber);
    } else {
      const orders = await fetchOrders();
      renderList(orders);
      setStatus(
        orders.length
          ? orders.length + ' order' + (orders.length === 1 ? '' : 's')
          : 'No orders yet'
      );
    }
  } catch (err) {
    setStatus('Could not load your orders.', true);
    view.innerHTML = '';
    const box = document.createElement('div');
    box.className = 'empty-cart';
    const title = document.createElement('h2');
    title.textContent = 'We could not load this order';
    const text = document.createElement('p');
    text.textContent = err.message || 'Please try again in a moment.';
    const link = document.createElement('a');
    link.className = 'btn';
    link.href = 'orders.html';
    link.textContent = 'Back to your orders';
    box.append(title, text, link);
    view.appendChild(box);
    showAlert('error', err.message);
  }
}

if (auth.hasSession()) {
  load();
} else {
  window.location.href = 'login.html';
}
