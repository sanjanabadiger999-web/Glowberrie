// Razorpay Checkout loader.
//
// The checkout script is only fetched when a customer actually starts paying,
// so browsing the catalogue never depends on Razorpay being reachable.
// The key id and the Razorpay order id both come from the backend; nothing
// about the amount is decided here.

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';

// Checkout shows every method enabled on the Razorpay account. We list them
// explicitly so adding UPI cannot silently hide the methods customers already
// use. Razorpay still decides what is available for the account and the
// customer's region.
const DEFAULT_PAYMENT_METHODS = Object.freeze({
  upi: true,
  card: true,
  netbanking: true,
  wallet: true,
  emi: true,
});

let scriptPromise = null;

export function loadRazorpay() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay checkout is only available in a browser.'));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        scriptPromise = null;
        reject(new Error('Razorpay checkout did not initialise.'));
      }
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error(
        'Could not load the Razorpay checkout. Check your connection and try again.'
      ));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Open the Razorpay modal for an order created by the backend.
 *
 * @param {object} options
 * @param {string} options.key              public Razorpay key id
 * @param {string} options.razorpayOrderId  rzp_... order id from the backend
 * @param {string|number} options.amount    order total in rupees (display only)
 * @param {string} [options.currency]       ISO currency, defaults to INR
 * @param {string} [options.orderNumber]    GlowBerrie order number
 * @param {object} [options.prefill]        { name, contact, email }
 * @param {object} [options.methods]        Razorpay Checkout method flags
 * @param {Function} options.onSuccess      ({ razorpay_payment_id, ... })
 * @param {Function} [options.onDismiss]    modal closed without paying
 * @param {Function} [options.onFailure]    a payment attempt failed (modal stays open)
 * @returns {Promise<object>} the Razorpay instance once the modal is open
 */
export function openRazorpayCheckout(options) {
  const {
    key,
    razorpayOrderId,
    amount,
    currency,
    orderNumber,
    prefill,
    methods,
    onSuccess,
    onDismiss,
    onFailure,
  } = options;

  return loadRazorpay().then((Razorpay) => {
    const config = {
      key,
      order_id: razorpayOrderId,
      amount: Math.round(Number(amount) * 100),
      currency: currency || 'INR',
      name: 'GlowBerrie',
      description: orderNumber ? 'Order ' + orderNumber : 'GlowBerrie order',
      prefill: prefill || {},
      method: { ...DEFAULT_PAYMENT_METHODS, ...(methods || {}) },
      notes: orderNumber ? { order_number: orderNumber } : {},
      theme: { color: '#82718f' },
      handler(response) {
        if (onSuccess) onSuccess(response);
      },
      modal: {
        confirm_close: true,
        escape: true,
        ondismiss() {
          if (onDismiss) onDismiss();
        },
      },
    };

    const checkout = new Razorpay(config);

    // A failed attempt keeps the modal open so the customer can retry with
    // another method. The order is only cancelled if they close the modal.
    checkout.on('payment.failed', (response) => {
      if (onFailure) onFailure(response);
    });

    checkout.open();
    return checkout;
  });
}
