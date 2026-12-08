import { AUTH_API_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';

const byId = (id) => document.getElementById(id);

const form = byId('adminLoginForm');
const usernameInput = byId('usernameOrEmail');
const passwordInput = byId('password');
const loginBtn = byId('adminLoginBtn');
const alertBox = byId('alertBox');

const errorSpans = {
  usernameOrEmail: byId('usernameOrEmailError'),
  password: byId('passwordError'),
};

function setError(field, message) {
  const input = byId(field);
  const span = errorSpans[field];
  if (!input || !span) return;
  if (message) {
    input.classList.add('error');
    span.textContent = message;
    span.classList.add('show');
  } else {
    input.classList.remove('error');
    span.textContent = '';
    span.classList.remove('show');
  }
}

function showAlert(type, message) {
  alertBox.className = 'alert show ' + type;
  alertBox.textContent = message;
}

function clearAlert() {
  alertBox.className = 'alert';
  alertBox.textContent = '';
}

// Only a live ADMIN session may open the console. Anything else is cleared so
// the page cannot be used to hand out customer sessions by accident.
async function currentUser() {
  if (!auth.hasSession()) return null;
  try {
    const response = await fetchWithAuth(AUTH_API_URL + '/api/me');
    if (!response.ok) return null;
    return await response.json();
  } catch (_) {
    return null;
  }
}

async function redirectIfAlreadyAdmin() {
  const user = await currentUser();
  if (user && user.role === 'ADMIN') {
    window.location.replace('/admin.html');
    return true;
  }
  if (user) {
    const forbidden = new URLSearchParams(window.location.search).get('reason') === 'forbidden';
    showAlert(
      forbidden ? 'error' : 'info',
      forbidden
        ? 'Access denied. Administrator privileges are required to open the console.'
        : `Signed in as ${user.username || 'a customer'}, but this account is not an administrator. Enter an admin account to continue.`
    );
  }
  return false;
}

function validate() {
  let valid = true;
  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username) {
    setError('usernameOrEmail', 'Username or email is required.');
    valid = false;
  } else {
    setError('usernameOrEmail', '');
  }

  if (!password) {
    setError('password', 'Password is required.');
    valid = false;
  } else {
    setError('password', '');
  }

  if (!valid) showAlert('error', 'Please fill in both fields.');
  return valid;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearAlert();
  if (!validate()) return;

  const usernameOrEmail = usernameInput.value.trim();
  const password = passwordInput.value;

  loginBtn.disabled = true;
  loginBtn.textContent = 'Signing in…';

  try {
    const response = await fetch(AUTH_API_URL + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ usernameOrEmail, password }),
    });

    if (!response.ok) {
      let message = 'Sign in failed. Please check your credentials.';
      try {
        const data = await response.json();
        if (data && data.message) message = data.message;
      } catch (_) { /* non-JSON error body */ }
      if (response.status === 401) {
        message = message.replace(/[.!?]+$/, '')
          + '. Check for extra spaces or Caps Lock, then try again.';
        passwordInput.focus();
        passwordInput.select();
      }
      showAlert('error', message);
      return;
    }

    const data = await response.json();
    auth.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });

    // The role is read from the database, never trusted from the login body.
    const user = await currentUser();
    if (!user || user.role !== 'ADMIN') {
      auth.clearTokens();
      showAlert('error', 'Access denied. This account does not have administrator privileges.');
      return;
    }

    window.location.replace('/admin.html');
  } catch (_) {
    auth.clearTokens();
    showAlert('error', 'Cannot reach the authentication service at ' + AUTH_API_URL + '. Is it running?');
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Sign in to console';
  }
});

redirectIfAlreadyAdmin();
