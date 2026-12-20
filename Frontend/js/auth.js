import { AUTH_API_URL } from './api.js';

// The GlowBerrie backend returns access + refresh tokens in the login/refresh
// JSON bodies. We keep them here (localStorage so the session survives tab
// reloads; logout clears them) and always send the access token as a Bearer
// header. The backend ALSO sets an HttpOnly accessToken cookie for browser
// compatibility, but the Bearer header is the primary mechanism.
const ACCESS_KEY = 'glowberrie_access_token';
const REFRESH_KEY = 'glowberrie_refresh_token';

export const auth = {
  setTokens({ accessToken, refreshToken }) {
    if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  getAccessToken() {
    return localStorage.getItem(ACCESS_KEY);
  },
  getRefreshToken() {
    return localStorage.getItem(REFRESH_KEY);
  },
  clearTokens() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
  hasSession() {
    return Boolean(this.getAccessToken() || this.getRefreshToken());
  },
};

// Exchange the refresh token for a fresh access+refresh pair. The backend
// rotates the refresh token (the old one is revoked), so we store the new pair.
// Returns the new access token, or null when the session cannot be restored.
export async function refreshAccessToken() {
  const refreshToken = auth.getRefreshToken();
  if (!refreshToken) return null;

  try {
    const response = await fetch(AUTH_API_URL + '/api/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      auth.clearTokens();
      return null;
    }

    const data = await response.json();
    auth.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return data.accessToken;
  } catch (_) {
    return null;
  }
}

export function isNetworkError(error) {
  return Boolean(error) && (
    error instanceof TypeError ||
    /failed to fetch|networkerror|load failed|terminated/i.test(error.message || String(error))
  );
}

// A Render free-tier instance can be asleep when the first request after a
// quiet spell arrives. Retry ONLY safe/idempotent methods: replaying a POST
// could add the same cart item twice or create two orders.
async function fetchWithRetry(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const retryable = method === 'GET' || method === 'HEAD' || method === 'PUT' || method === 'DELETE';
  const attempts = retryable ? 2 : 1;
  let lastError;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fetch(url, { ...options, credentials: options.credentials || 'include' });
    } catch (error) {
      lastError = error;
      if (!retryable || attempt === attempts - 1 || !isNetworkError(error)) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, 450));
    }
  }

  throw lastError;
}

// fetch() that attaches the Bearer access token and the HttpOnly cookie,
// retries transient network failures for safe methods, and transparently
// retries once with a rotated token when the access token has expired (401).
export async function fetchWithAuth(url, options = {}) {
  let headers = { ...(options.headers || {}) };
  const accessToken = auth.getAccessToken();
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;

  let response = await fetchWithRetry(url, { ...options, headers });

  if (response.status === 401 && auth.getRefreshToken()) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      headers = { ...(options.headers || {}), Authorization: 'Bearer ' + newAccessToken };
      response = await fetchWithRetry(url, { ...options, headers });
    }
  }

  return response;
}