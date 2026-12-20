import { auth, fetchWithAuth, isNetworkError } from './auth.js';

const CART_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '') + '/api/cart';

// Client for the GlowBerrie cart endpoints (single backend on :8080).
// Every call carries the Bearer access token via fetchWithAuth, which also
// refreshes an expired token transparently. A 401 means the session is gone:
// tokens are cleared and the customer is sent back to the login page.
//
// The add-to-cart body is only { productId, quantity }. The backend reads the
// product name, category, image and price from the catalog, so nothing the
// client sends can be spoofed into the cart.
async function cartRequest(path, options = {}) {
  let response;
  try {
    response = await fetchWithAuth(CART_URL + path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
  } catch (error) {
    if (isNetworkError(error)) {
      const friendly = new Error('Cannot reach the backend right now. It may be waking up; please retry.');
      friendly.isNetworkError = true;
      throw friendly;
    }
    throw error;
  }

  if (response.status === 401) {
    auth.clearTokens();
    window.location.href = 'login.html';
    throw new Error('Your session has expired. Please sign in again.');
  }

  if (!response.ok) {
    let message = 'Cart request failed (HTTP ' + response.status + ')';
    try {
      const body = await response.json();
      if (body && body.message) message = body.message;
    } catch (_) {
      // Response was not JSON - keep the generic message.
    }
    throw new Error(message);
  }

  return response.json();
}

export function fetchCart() {
  return cartRequest('');
}

export async function addToCart(productId, quantity) {
  try {
    return await cartRequest('', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    });
  } catch (error) {
    if (!error.isNetworkError) throw error;

    // A POST is never replayed automatically (that could double the quantity).
    // Check with a safe GET in case the backend actually saved it before the
    // connection was lost.
    try {
      const cart = await fetchCart();
      const saved = (cart.items || []).some(
        (item) => String(item.productId) === String(productId)
      );
      if (saved) return cart;
    } catch (_) {
      // Fall through to the friendly retry message.
    }
    throw new Error('Cannot reach the backend right now. It may be waking up; please try again.');
  }
}

export function setCartQuantity(productId, quantity) {
  return cartRequest('/' + productId, {
    method: 'PUT',
    body: JSON.stringify({ quantity }),
  });
}

export function removeFromCart(productId) {
  return cartRequest('/' + productId, { method: 'DELETE' });
}

// Header badge count = TOTAL ITEM QUANTITY (3 units of one product = 3).
// This hits /api/cart/count so the badge does not download the whole cart.
export async function fetchCartCount() {
  const result = await cartRequest('/count');
  return result.count;
}

export function clearCart() {
  return cartRequest('', { method: 'DELETE' });
}

export function setCartBadge(count) {
  for (const badge of document.querySelectorAll('[data-cart-badge]')) {
    badge.textContent = String(count);
    badge.hidden = !count;
  }
  // Keep the nav link labelled for screen readers and assistive tech.
  for (const link of document.querySelectorAll('[data-cart-link]')) {
    link.setAttribute('aria-label', 'Cart');
  }
}

// Refresh the header cart count. Used on every authenticated page; failures
// are ignored so a cart hiccup never blocks browsing.
export async function refreshCartBadge() {
  try {
    const count = await fetchCartCount();
    setCartBadge(count);
    return count;
  } catch (_) {
    return null;
  }
}
