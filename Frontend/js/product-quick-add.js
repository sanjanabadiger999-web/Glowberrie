// Compact quick-add control for homepage catalogue cards.
// Presentation/UX only: it reuses the existing cart API and auth session,
// does not change product data, routing, or backend behaviour.
import { auth } from './auth.js';
import { addToCart, refreshCartBadge } from './cart-api.js';

(() => {
  'use strict';

  const grid = document.getElementById('productGrid');
  if (!grid) return;

  let toastTimer = 0;
  const busyCards = new WeakSet();

  function toast(message, isError = false) {
    let el = document.querySelector('.gb-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'gb-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.toggle('is-error', Boolean(isError));
    el.classList.add('is-visible');
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 2400);
  }

  function productIdFromCard(card) {
    const link = card.querySelector('.view-details[href]');
    if (!link) return null;
    const href = link.getAttribute('href') || '';
    const match = href.match(/[?&]pid=(\d+)/i);
    return match ? Number(match[1]) : null;
  }

  function ensureButton(card) {
    if (!(card instanceof HTMLElement)) return;
    if (card.querySelector('.gb-quick-add')) return;
    const media = card.querySelector('.product-media');
    const pid = productIdFromCard(card);
    if (!media || !pid) return;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'gb-quick-add';
    button.dataset.pid = String(pid);
    button.setAttribute('aria-label', 'Add to cart');
    button.title = 'Add to cart';
    button.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M6 8h12l-1.2 11H7.2L6 8Z"></path>' +
      '<path d="M9 8a3 3 0 0 1 6 0"></path>' +
      '<path d="M12 11v4"></path>' +
      '<path d="M10 13h4"></path>' +
      '</svg><span class="gb-quick-add-label">Add to cart</span>';

    button.addEventListener('click', async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (busyCards.has(card)) return;

      if (!auth.hasSession()) {
        toast('Please sign in to add items to your cart.', true);
        return;
      }

      busyCards.add(card);
      button.disabled = true;
      try {
        await addToCart(pid, 1);
        await refreshCartBadge();
        toast('Added to cart');
      } catch (error) {
        const message = error && error.message ? error.message : 'Unable to add this item right now.';
        toast(message, true);
      } finally {
        busyCards.delete(card);
        button.disabled = false;
      }
    });

    media.appendChild(button);
  }

  function scan() {
    grid.querySelectorAll('.product-card').forEach(ensureButton);
  }

  scan();
  const observer = new MutationObserver(scan);
  observer.observe(grid, { childList: true, subtree: true });
})();
