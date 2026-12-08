import { AUTH_API_URL } from './api.js';
import { auth } from './auth.js';

const byId = (id) => document.getElementById(id);

const usernameInput = byId('usernameOrEmail');
const passwordInput = byId('password');
const loginBtn = byId('loginBtn');
const alertBox = byId('alertBox');

const errorSpans = {
  usernameOrEmail: byId('usernameOrEmailError'),
  password: byId('passwordError'),
};

function setError(field, message) {
  const input = byId(field);
  const span = errorSpans[field];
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

// Where to go after a successful login. Only local pages are allowed so a
// crafted ?next= link cannot bounce users to another site.
const nextParam = new URLSearchParams(window.location.search).get('next') || '';
const NEXT_PAGE =
  /^[a-z0-9-]+\.html$/i.test(nextParam) && nextParam.toLowerCase() !== 'login.html'
    ? nextParam
    : 'home.html';

// Already signed in? Go straight to the requested page (admin, cart, home).
if (auth.hasSession()) {
  window.location.replace(NEXT_PAGE);
} else {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.className = 'alert';

    const usernameOrEmail = usernameInput.value.trim();
    const password = passwordInput.value;

    let valid = true;
    if (!usernameOrEmail) {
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

    if (!valid) {
      showAlert('error', 'Please fill in both fields.');
      return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = 'Logging in...';

    try {
      const response = await fetch(AUTH_API_URL + '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ usernameOrEmail, password }),
      });

      if (response.ok) {
        const data = await response.json();
        auth.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
        window.location.href = NEXT_PAGE;
      } else {
        let message = 'Login failed. Please try again.';
        try {
          const data = await response.json();
          if (data.message) message = data.message;
        } catch (_) { /* non-JSON error body */ }
        showAlert('error', message);
      }
    } catch (err) {
      showAlert('error', 'Cannot reach the authentication service at ' + AUTH_API_URL + '. Is it running?');
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Login';
    }
  });
}