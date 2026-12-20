import { AUTH_API_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';
import {
  addToCart,
  clearCart,
  fetchCart,
  removeFromCart,
  setCartBadge,
  setCartQuantity,
} from './cart-api.js';
import { createPlaceholder, formatMoney, resolveProductImageUrl } from './catalog.js';
import {
  abortRazorpayPayment,
  cancelOrder,
  createOrder,
  createRazorpayOrder,
  verifyRazorpayPayment,
} from './orders-api.js';
import { getPaymentConfig, paymentNoticeMessage } from './payment-config.js';
import { openRazorpayCheckout } from './razorpay.js';

const view = document.getElementById('cartView');
const statusBox = document.getElementById('cartStatus');
const alertBox = document.getElementById('alertBox');

const checkoutSection = document.getElementById('checkoutSection');
const checkoutForm = document.getElementById('checkoutForm');
const checkoutSummary = document.getElementById('checkoutSummary');
const paymentNotice = document.getElementById('paymentNotice');
const checkoutSecureNote = document.getElementById('checkoutSecureNote');
const placeOrderBtn = document.getElementById('placeOrderBtn');

const shipName = document.getElementById('shipName');
const shipPhone = document.getElementById('shipPhone');
const shipAddress = document.getElementById('shipAddress');
const shipNotes = document.getElementById('shipNotes');
const shipNameError = document.getElementById('shipNameError');
const shipPhoneError = document.getElementById('shipPhoneError');
const shipAddressError = document.getElementById('shipAddressError');

let currentCart = null;
let razorpayConfig = { configured: false, key: null, methods: null, error: null };
let configLoaded = false;
let paymentInFlight = false;
let checkingConfig = false;

function selectedPaymentMethod() {
  const checked = document.querySelector('input[name="paymentMethod"]:checked');
  return checked ? checked.value : 'RAZORPAY';
}

function isCashOnDelivery() {
  return selectedPaymentMethod() === 'COD';
}

function checkoutButtonLabel() {
  return isCashOnDelivery() ? 'Place order \u2014 Pay on delivery' : 'Pay securely with Razorpay';
}

/* ------------------------------- alerts -------------------------------- */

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

/* ----------------------------- cart rendering -------------------------- */

function createItemCard(item) {
  const row = document.createElement('article');
  row.className = 'cart-item';

  const media = document.createElement('div');
  media.className = 'cart-item-media';
  const imageUrl = resolveProductImageUrl(item.imageUrl);
  if (imageUrl) {
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = item.productName || 'Product image';
    // Cart thumbnails are few and above the fold: load them immediately.
    img.loading = 'eager';
    img.fetchPriority = 'high';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.width = 300;
    img.height = 300;
    img.onerror = () => img.replaceWith(createPlaceholder(item.productName));
    media.appendChild(img);
  } else {
    media.appendChild(createPlaceholder(item.productName));
  }

  const info = document.createElement('div');

  const name = document.createElement('a');
  name.className = 'cart-item-name';
  name.href = 'product.html?pid=' + item.productId;
  name.textContent = item.productName;

  info.appendChild(name);

  if (item.category) {
    const category = document.createElement('span');
    category.className = 'product-category';
    category.textContent = item.category;
    info.appendChild(category);
  }

  // Unit price, so the customer sees the per-item cost as well as the line total.
  const unitPrice = formatMoney(item.unitPrice);
  if (unitPrice) {
    const unit = document.createElement('div');
    unit.className = 'cart-item-unit';
    unit.textContent = unitPrice + ' each';
    info.appendChild(unit);
  }

  const actions = document.createElement('div');
  actions.className = 'cart-item-actions';

  const decrement = document.createElement('button');
  decrement.type = 'button';
  decrement.className = 'qty-btn';
  decrement.dataset.action = 'dec';
  decrement.textContent = '-';
  decrement.setAttribute('aria-label', 'Decrease quantity of ' + item.productName);

  const quantity = document.createElement('span');
  quantity.className = 'qty-value';
  quantity.dataset.role = 'qty';
  quantity.textContent = String(item.quantity);
  quantity.setAttribute('aria-live', 'polite');

  const increment = document.createElement('button');
  increment.type = 'button';
  increment.className = 'qty-btn';
  increment.dataset.action = 'inc';
  increment.textContent = '+';
  increment.setAttribute('aria-label', 'Increase quantity of ' + item.productName);

  decrement.disabled = item.quantity <= 1;
  decrement.addEventListener('click', () => changeQuantity(item, item.quantity - 1));
  increment.addEventListener('click', () => changeQuantity(item, item.quantity + 1));

  const stepper = document.createElement('div');
  stepper.className = 'qty-stepper';
  stepper.append(decrement, quantity, increment);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'link-btn';
  remove.dataset.action = 'remove';
  remove.textContent = 'Remove';
  remove.setAttribute('aria-label', 'Remove ' + item.productName + ' from cart');
  remove.addEventListener('click', () => removeItem(item));

  actions.append(stepper, remove);
  info.appendChild(actions);

  row.append(media, info);

  // Only render a price when the cart snapshot actually has one.
  const money = formatMoney(item.totalPrice);
  if (money) {
    const total = document.createElement('div');
    total.className = 'cart-item-total';
    total.textContent = money;
    row.appendChild(total);
  }

  return row;
}

function renderEmptyCart() {
  view.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'empty-cart';

  const title = document.createElement('h2');
  title.textContent = 'Your cart is empty';

  const text = document.createElement('p');
  text.textContent = 'Browse the catalog and add the products you like.';

  const link = document.createElement('a');
  link.className = 'btn';
  link.href = 'home.html';
  link.textContent = 'Start shopping';

  box.append(title, text, link);
  view.appendChild(box);
}

function renderCart(cart) {
  view.innerHTML = '';

  if (!cart.items.length) {
    renderEmptyCart();
    return;
  }

  const list = document.createElement('div');
  list.className = 'cart-list';
  for (const item of cart.items) {
    list.appendChild(createItemCard(item));
  }
  view.appendChild(list);

  const summary = document.createElement('div');
  summary.className = 'cart-summary';

  const totals = document.createElement('div');
  totals.className = 'cart-summary-totals';

  // itemCount is the total number of units (sum of quantities).
  const countLine = document.createElement('div');
  countLine.className = 'cart-summary-line';
  countLine.textContent = 'Total items: ' + cart.itemCount;
  totals.appendChild(countLine);

  const totalAmount = formatMoney(cart.totalAmount);
  if (totalAmount) {
    const amountLine = document.createElement('div');
    amountLine.className = 'cart-summary-line';
    amountLine.textContent = 'Total amount: ';
    const strong = document.createElement('strong');
    strong.textContent = totalAmount;
    amountLine.appendChild(strong);
    totals.appendChild(amountLine);
  }

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'btn outline';
  clearBtn.id = 'clearCartBtn';
  clearBtn.textContent = 'Clear cart';
  clearBtn.addEventListener('click', handleClear);

  summary.append(totals, clearBtn);
  view.appendChild(summary);
}

/* ---------------------------- checkout panel --------------------------- */

function renderCheckoutSummary(cart) {
  checkoutSummary.innerHTML = '';

  for (const item of cart.items) {
    const line = document.createElement('div');
    line.className = 'checkout-summary-line';

    const label = document.createElement('span');
    label.className = 'checkout-summary-label';
    label.textContent = item.productName + ' x ' + item.quantity;

    const amount = document.createElement('span');
    amount.className = 'checkout-summary-amount';
    amount.textContent = formatMoney(item.totalPrice) || '-';

    line.append(label, amount);
    checkoutSummary.appendChild(line);
  }

  const total = document.createElement('div');
  total.className = 'checkout-summary-total';

  const totalLabel = document.createElement('span');
  totalLabel.textContent = 'Total';

  const totalAmount = document.createElement('strong');
  totalAmount.textContent = formatMoney(cart.totalAmount) || 'Calculated at checkout';

  total.append(totalLabel, totalAmount);
  checkoutSummary.appendChild(total);
}

function renderCheckout(cart) {
  if (!cart.items.length) {
    checkoutSection.hidden = true;
    return;
  }

  checkoutSection.hidden = false;
  renderCheckoutSummary(cart);

  // Some catalogue rows may have no price yet. Checkout would be refused by
  // the backend, so say so instead of letting the customer submit and fail.
  if (cart.totalAmount == null) {
    paymentNotice.className = 'payment-notice warn';
    paymentNotice.textContent = 'Some items do not have a price yet. An administrator must set prices before checkout.';
    placeOrderBtn.disabled = true;
    return;
  }

  ensureCheckoutConfig();
}

function applyPaymentAvailability() {
  if (paymentInFlight || checkingConfig) return;

  if (isCashOnDelivery()) {
    paymentNotice.className = 'payment-notice';
    paymentNotice.textContent =
      'Your order is confirmed now. Please keep the total ready to pay when it arrives.';
    checkoutSecureNote.textContent =
      'Cash is collected by the delivery partner. GlowBerrie never asks for card or UPI details on a cash order.';
    placeOrderBtn.disabled = false;
    placeOrderBtn.textContent = checkoutButtonLabel();
    return;
  }

  checkoutSecureNote.textContent =
    'Payments are processed by Razorpay. GlowBerrie never sees your payment details.';

  const notice = paymentNoticeMessage(razorpayConfig);
  paymentNotice.className = notice ? 'payment-notice warn' : 'payment-notice';
  paymentNotice.textContent = notice;

  // Never disable Pay permanently because of one failed check. Clicking Pay
  // re-checks the server, so a waking backend or newly added keys are picked up.
  placeOrderBtn.disabled = false;
  placeOrderBtn.textContent = checkoutButtonLabel();
}

async function ensureCheckoutConfig(force = false) {
  if (!force && configLoaded) return;
  if (checkingConfig) return;

  checkingConfig = true;
  paymentNotice.className = 'payment-notice warn';
  paymentNotice.textContent = 'Checking payment availability...';
  try {
    razorpayConfig = await getPaymentConfig({ force });
    configLoaded = true;
  } finally {
    checkingConfig = false;
    applyPaymentAvailability();
  }
}

function setBusy(busy, label) {
  paymentInFlight = busy;
  placeOrderBtn.disabled = busy || (!isCashOnDelivery() && checkingConfig);
  placeOrderBtn.textContent = busy ? (label || 'Please wait...') : checkoutButtonLabel();
}

function setFieldError(input, errorEl, message) {
  input.classList.add('error');
  errorEl.textContent = message;
  errorEl.classList.add('show');
}

function clearFieldErrors() {
  for (const [input, errorEl] of [
    [shipName, shipNameError],
    [shipPhone, shipPhoneError],
    [shipAddress, shipAddressError],
  ]) {
    input.classList.remove('error');
    errorEl.textContent = '';
    errorEl.classList.remove('show');
  }
}

function validateForm() {
  clearFieldErrors();

  const shippingName = shipName.value.trim();
  const shippingPhone = shipPhone.value.trim();
  const shippingAddress = shipAddress.value.trim();
  const notes = shipNotes.value.trim();
  let valid = true;

  if (shippingName.length < 2) {
    setFieldError(shipName, shipNameError, 'Please enter the full name for delivery.');
    valid = false;
  }
  if (!/^[+]?[0-9][0-9\s()-]{6,19}$/.test(shippingPhone)) {
    setFieldError(shipPhone, shipPhoneError, 'Please enter a valid phone number.');
    valid = false;
  }
  if (shippingAddress.length < 5) {
    setFieldError(shipAddress, shipAddressError, 'Please enter the delivery address.');
    valid = false;
  }

  return valid ? { shippingName, shippingPhone, shippingAddress, notes } : null;
}

async function prefillCustomer() {
  try {
    const response = await fetchWithAuth(AUTH_API_URL + '/api/me');
    if (!response.ok) return;
    const me = await response.json();
    if (me.phone && !shipPhone.value) shipPhone.value = me.phone;
    if (me.username && !shipName.value && /^[A-Za-z][A-Za-z .'-]{1,60}$/.test(me.username)) {
      shipName.value = me.username;
    }
  } catch (_) {
    // Prefill is a convenience; a failure never blocks checkout.
  }
}

/* --------------------------- payment lifecycle ------------------------- */

async function handleCheckout(event) {
  event.preventDefault();
  clearAlert();

  if (paymentInFlight || checkingConfig) return;

  const values = validateForm();
  if (!values) {
    showAlert('error', 'Please complete the delivery details.');
    return;
  }

  const cashOnDelivery = isCashOnDelivery();

  // Always re-check at click time: the backend may have been asleep when the
  // cart loaded, or its Razorpay keys may have been added since then.
  if (!cashOnDelivery) {
    await ensureCheckoutConfig(true);
    if (!razorpayConfig.configured) {
      showAlert(
        'error',
        paymentNoticeMessage(razorpayConfig) || 'Online payment is not available right now.'
      );
      return;
    }
  }

  setBusy(true, 'Creating your order...');

  let order = null;
  let payment = null;

  try {
    order = await createOrder({
      ...values,
      paymentMethod: cashOnDelivery ? 'COD' : 'RAZORPAY',
    });

    if (cashOnDelivery) {
      setCartBadge(0);
      showAlert('success', 'Order placed. Please pay the total on delivery.');
      setBusy(true, 'Order placed');
      setTimeout(() => {
        window.location.href =
          'orders.html?order=' + encodeURIComponent(order.orderId);
      }, 700);
      return;
    }

    setBusy(true, 'Opening secure payment...');

    try {
      payment = await createRazorpayOrder(order.orderId);
    } catch (err) {
      // The order exists but no payment could be started. Release the
      // reservation and put the items back so nothing is lost.
      await releaseOrder(order, currentCart);
      throw new Error(
        'We could not start the payment. Your items are back in your cart - please try again.'
      );
    }

    setBusy(true, 'Waiting for payment...');

    await openRazorpayCheckout({
      key: payment.key || razorpayConfig.key,
      razorpayOrderId: payment.razorpay_order_id,
      amount: payment.amount,
      currency: payment.currency,
      orderNumber: payment.order_number || order.orderNumber,
      prefill: { name: values.shippingName, contact: values.shippingPhone },
      methods: razorpayConfig.methods,
      onSuccess: (response) => handlePaymentSuccess(order, response),
      onDismiss: () => handlePaymentDismissed(payment),
      onFailure: handlePaymentFailed,
    });
  } catch (err) {
    setBusy(false);
    showAlert('error', err.message || 'Checkout could not be completed. Please try again.');
    loadCart();
  }
}

async function handlePaymentSuccess(order, response) {
  try {
    await verifyRazorpayPayment({
      razorpayOrderId: response.razorpay_order_id,
      razorpayPaymentId: response.razorpay_payment_id,
      razorpaySignature: response.razorpay_signature,
    });

    setCartBadge(0);
    showAlert('success', 'Payment successful. Your order is confirmed.');
    setBusy(true, 'Payment confirmed');

    setTimeout(() => {
      window.location.href =
        'orders.html?order=' + encodeURIComponent(order.orderId) + '&paid=1';
    }, 700);
  } catch (err) {
    // The signature could not be confirmed. Never cancel here: the payment may
    // still exist on Razorpay's side. Send the customer to the order to check.
    showAlert(
      'error',
      'We could not confirm the payment automatically: ' + err.message
    );
    setBusy(true, 'Checking your order...');

    setTimeout(() => {
      window.location.href = 'orders.html?order=' + encodeURIComponent(order.orderId);
    }, 1800);
  }
}

async function handlePaymentDismissed(payment) {
  setBusy(true, 'Restoring your cart...');
  try {
    await abortRazorpayPayment(payment.razorpay_order_id, 'Checkout dismissed by customer');
    showAlert(
      'info',
      'Payment cancelled. Your items are back in your cart and the reserved stock was released.'
    );
  } catch (err) {
    showAlert('error', 'The payment was not completed. ' + err.message);
  }
  await loadCart();
  setBusy(false);
  applyPaymentAvailability();
}

function handlePaymentFailed() {
  // Keep the modal open: the customer can retry with another method. If they
  // close it instead, ondismiss runs and the order/cart are restored.
  showAlert(
    'error',
    'That payment attempt did not go through. Try another method, or close the window to return to your cart.'
  );
}

async function releaseOrder(order, snapshot) {
  try {
    await cancelOrder(order.orderId);
  } catch (_) {
    // Best effort - the customer will still see the order in their history.
  }
  if (snapshot && Array.isArray(snapshot.items)) {
    for (const item of snapshot.items) {
      try {
        await addToCart(item.productId, item.quantity);
      } catch (_) {
        // Best effort restore; the customer can add the item again.
      }
    }
  }
}

/* ------------------------------- cart data ----------------------------- */

function applyCart(cart) {
  currentCart = cart;
  setCartBadge(cart.itemCount);
  renderCart(cart);
  setStatus(
    cart.items.length
      ? cart.itemCount + ' item' + (cart.itemCount === 1 ? '' : 's') + ' in your cart'
      : 'Your cart is empty'
  );
  renderCheckout(cart);
}

async function loadCart() {
  setStatus('Loading your cart...');
  try {
    applyCart(await fetchCart());
  } catch (err) {
    setStatus('Cannot load your cart right now.', true);
    showAlert('error', err.message);
  }
}

async function changeQuantity(item, quantity) {
  clearAlert();
  try {
    applyCart(await setCartQuantity(item.productId, quantity));
  } catch (err) {
    showAlert('error', err.message);
    loadCart();
  }
}

async function removeItem(item) {
  clearAlert();
  try {
    applyCart(await removeFromCart(item.productId));
  } catch (err) {
    showAlert('error', err.message);
    loadCart();
  }
}

async function handleClear() {
  clearAlert();
  try {
    applyCart(await clearCart());
  } catch (err) {
    showAlert('error', err.message);
  }
}

/* ------------------------------- start-up ------------------------------ */

checkoutForm.addEventListener('submit', handleCheckout);

for (const radio of document.querySelectorAll('input[name="paymentMethod"]')) {
  radio.addEventListener('change', applyPaymentAvailability);
}

for (const [input, errorEl] of [
  [shipName, shipNameError],
  [shipPhone, shipPhoneError],
  [shipAddress, shipAddressError],
]) {
  input.addEventListener('input', () => {
    input.classList.remove('error');
    errorEl.textContent = '';
    errorEl.classList.remove('show');
  });
}

if (auth.hasSession()) {
  prefillCustomer();
  loadCart();
} else {
  currentCart = { items: [], itemCount: 0, totalAmount: null };
  setCartBadge(0);
  renderEmptyCart();
  setStatus('Your cart is empty');
  checkoutSection.hidden = true;
}
