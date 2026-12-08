import { AUTH_API_URL, REGISTER_API_URL } from './api.js';
import { auth } from './auth.js';

const byId = (id) => document.getElementById(id);

const usernameInput = byId('username');
const passwordInput = byId('password');
const confirmInput = byId('confirmPassword');
const emailInput = byId('email');
const phoneInput = byId('phone');
const signupBtn = byId('signupBtn');
const alertBox = byId('alertBox');

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// 10 digits starting 6-9, optionally prefixed with +91. Spaces/dashes between
// digits are tolerated (same rule the registration API enforces).
const phoneRegex = /^(?:\+?91[-\s]?)?[6-9](?:[-\s]?\d){9}$/;

const errorSpans = {
  username: byId('usernameError'),
  password: byId('passwordError'),
  confirmPassword: byId('confirmPasswordError'),
  email: byId('emailError'),
  phone: byId('phoneError'),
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

const FIELD_LABELS = {
  username: 'Username',
  password: 'Password',
  confirmPassword: 'Confirm Password',
  email: 'Email',
  phone: 'Phone',
};

function validateForm() {
  const errors = [];
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  const confirm = confirmInput.value;
  const email = emailInput.value.trim();
  const phone = phoneInput.value.trim();

  if (!username || username.length < 3) {
    setError('username', 'Username must be at least 3 characters.');
    errors.push('username');
  } else {
    setError('username', '');
  }

  if (!password || password.length < 6) {
    setError('password', 'Password must be at least 6 characters.');
    errors.push('password');
  } else {
    setError('password', '');
  }

  if (!confirm) {
    setError('confirmPassword', 'Please confirm your password.');
    errors.push('confirmPassword');
  } else if (password !== confirm) {
    setError('confirmPassword', 'Password and Confirm Password do not match.');
    errors.push('confirmPassword');
  } else {
    setError('confirmPassword', '');
  }

  if (!emailRegex.test(email)) {
    setError('email', 'Enter a valid email address.');
    errors.push('email');
  } else {
    setError('email', '');
  }

  if (!phoneRegex.test(phone)) {
    setError('phone', 'Enter a valid 10-digit mobile number.');
    errors.push('phone');
  } else {
    setError('phone', '');
  }

  return errors;
}

function showAlert(type, message) {
  alertBox.className = 'alert show ' + type;
  alertBox.textContent = message;
}

// Sign in with the credentials that were just registered.
async function signIn(username, password) {
  try {
    const response = await fetch(AUTH_API_URL + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ usernameOrEmail: username, password }),
    });
    if (!response.ok) return false;
    const data = await response.json();
    auth.setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return true;
  } catch (_) {
    return false;
  }
}

document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  alertBox.className = 'alert';

  const errors = validateForm();
  if (errors.length) {
    // Name the first problem instead of a generic "fix the fields" message.
    const first = errors[0];
    showAlert('error', FIELD_LABELS[first] + ': ' + errorSpans[first].textContent);
    return;
  }

  const payload = {
    username: usernameInput.value.trim(),
    email: emailInput.value.trim(),
    phone: phoneInput.value.trim(),
    password: passwordInput.value,
    confirmPassword: confirmInput.value,
  };

  signupBtn.disabled = true;
  signupBtn.textContent = 'Creating account...';

  try {
    const response = await fetch(REGISTER_API_URL + '/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload),
    });

    if (response.status === 201) {
      const data = await response.json();
      document.getElementById('signupForm').reset();

      // Sign the new account straight in so the shopper lands in the storefront
      // already authenticated. If the sign-in fails we fall back to the login
      // page instead of stranding them on a signed-out storefront.
      const signedIn = await signIn(payload.username, payload.password);
      if (signedIn) {
        showAlert('success', data.message || 'Account created. Taking you to the shop...');
        setTimeout(() => { window.location.href = 'home.html'; }, 800);
        return;
      }

      showAlert('success', (data.message || 'Account created.') + ' Please sign in.');
      setTimeout(() => { window.location.href = 'login.html'; }, 1200);
    } else {
      let message = 'Registration failed. Please try again.';
      try {
        const data = await response.json();
        if (data.message) message = data.message;
      } catch (_) { /* non-JSON error body */ }
      showAlert('error', message);
    }
  } catch (err) {
    showAlert('error', 'Cannot reach the registration service at ' + REGISTER_API_URL + '. Is it running?');
  } finally {
    signupBtn.disabled = false;
    signupBtn.textContent = 'Sign Up';
  }
});