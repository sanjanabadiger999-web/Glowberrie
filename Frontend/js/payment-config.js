// Shared view of the server's Razorpay availability.
//
// Three states matter to the UI:
//   ready        - the backend can create a Razorpay order
//   unconfigured - the backend is running but its RAZORPAY_* keys are missing
//   error        - the check itself failed (network / sleeping free instance)
//
// Keeping them separate stops a transient network failure from being reported
// as "online payment is not available", and lets the customer retry from the
// Pay button instead of having payment permanently disabled after one miss.
import { isNetworkError } from './auth.js';
import { fetchRazorpayConfig } from './orders-api.js';

let cached = null;

export async function getPaymentConfig({ force = false } = {}) {
  if (!force && cached) return cached;

  try {
    const config = await fetchRazorpayConfig();
    cached = {
      configured: Boolean(config && config.configured),
      key: (config && config.key) || null,
      methods: (config && config.methods) || null,
      error: null,
    };
  } catch (error) {
    cached = {
      configured: false,
      key: null,
      methods: null,
      error: isNetworkError(error) ? 'network' : 'check',
    };
  }

  return cached;
}

export function paymentNoticeMessage(config) {
  if (!config) return '';
  if (config.error === 'network') {
    return 'Cannot reach the payment service right now. It may be waking up - please try again.';
  }
  if (config.error === 'check') {
    return 'We could not check whether online payment is available. Please try again.';
  }
  if (!config.configured) {
    return "Online payments aren't set up yet. Please contact support or choose cash on delivery.";
  }
  return '';
}
