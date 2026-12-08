const trimSlash = (url) => url.replace(/\/+$/, '');

// GlowBerrie is a modular monolith: ONE Spring Boot app on :8080 serves auth,
// /api/me, the product catalog, reviews and the cart. There is no second
// service and no second port.
const DEFAULT_API_PORT = '8080';

// When the page is opened from another device on the same network, "localhost"
// would point at THAT device, not at this machine. So the API origin follows
// the hostname the page was served from. VITE_API_URL still wins when set.
function defaultApiUrl() {
  if (typeof window === 'undefined' || !window.location) {
    return 'http://localhost:' + DEFAULT_API_PORT;
  }
  const { protocol, hostname } = window.location;
  if (!hostname) return 'http://localhost:' + DEFAULT_API_PORT;
  return protocol + '//' + hostname + ':' + DEFAULT_API_PORT;
}

const baseUrl = trimSlash(import.meta.env.VITE_API_URL || defaultApiUrl());

// Exposed so the UI can name the exact endpoint it is talking to (used in
// error messages) instead of showing a vague "something went wrong".
export const API_BASE_URL = baseUrl;

// Auth + user (register, login, refresh, logout, /api/me)
export const AUTH_API_URL = baseUrl;

// Registration lives on the same backend: POST /api/register
export const REGISTER_API_URL = trimSlash(import.meta.env.VITE_REGISTER_URL || baseUrl);

// Catalog + reviews (public GETs) also come from the same backend.
// VITE_PRODUCTS_API_URL is still accepted so existing .env files keep working,
// but it defaults to the single backend rather than a second service.
export const PRODUCTS_API_URL = trimSlash(
  import.meta.env.VITE_PRODUCTS_API_URL || baseUrl
);
