import { API_BASE_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';

// Client for the authenticated GlowBerrie order + payment endpoints.
//
// The browser never sends prices, totals or a payment amount: checkout posts
// only the delivery details and the chosen payment method, and every amount is
// read server-side from the persisted order. Online payment success is decided
// by the backend signature check, never by the browser.
const ORDERS_URL = API_BASE_URL + '/api/orders';
const PAYMENTS_URL = API_BASE_URL + '/api/payments/razorpay';

async function request(url, options = {}) {
  const response = await fetchWithAuth(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });

  if (response.status === 401) {
    auth.clearTokens();
    window.location.href = 'login.html';
    throw new Error('Your session has expired. Please sign in again.');
  }

  if (!response.ok) {
    let message = 'Request failed (HTTP ' + response.status + ')';
    try {
      const body = await response.json();
      if (body && body.message) message = body.message;
    } catch (_) {
      // Non-JSON error body - keep the generic message.
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

/* ------------------------------- orders -------------------------------- */

export function fetchOrders() {
  return request(ORDERS_URL);
}

export function fetchOrder(orderId) {
  return request(ORDERS_URL + '/' + encodeURIComponent(orderId));
}

export function createOrder({ shippingName, shippingPhone, shippingAddress, notes, paymentMethod }) {
  return request(ORDERS_URL, {
    method: 'POST',
    body: JSON.stringify({
      shippingName,
      shippingPhone,
      shippingAddress,
      notes,
      paymentMethod: paymentMethod || 'RAZORPAY',
    }),
  });
}

export function cancelOrder(orderId) {
  return request(ORDERS_URL + '/' + encodeURIComponent(orderId) + '/cancel', {
    method: 'POST',
  });
}

/* ------------------------------ payments ------------------------------- */

// { configured: boolean, key: string|null, methods: object } - the key id is public.
// no-store means a backend redeploy with new keys is picked up immediately.
export function fetchRazorpayConfig() {
  return request(PAYMENTS_URL + '/config', { cache: 'no-store' });
}

export function createRazorpayOrder(orderId) {
  return request(PAYMENTS_URL + '/create-order', {
    method: 'POST',
    body: JSON.stringify({ orderId }),
  });
}

export function verifyRazorpayPayment({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
  return request(PAYMENTS_URL + '/verify', {
    method: 'POST',
    body: JSON.stringify({
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    }),
  });
}

// Cancel an unpaid order after the customer dismissed or failed the Razorpay
// modal. The backend restores tracked stock and puts the items back in the cart.
export function abortRazorpayPayment(razorpayOrderId, reason) {
  return request(PAYMENTS_URL + '/abort', {
    method: 'POST',
    body: JSON.stringify({ razorpay_order_id: razorpayOrderId, reason }),
  });
}
