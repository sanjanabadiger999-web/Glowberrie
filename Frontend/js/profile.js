import { AUTH_API_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';
import { logout } from './site.js';

// Customer profile screen. All writes go through PUT /api/me, which validates
// the fields server-side, never accepts a role, and returns rotated tokens
// after a username change so the browser does not keep a stale JWT.

const statusBox = document.getElementById('profileStatus');
const alertBox = document.getElementById('alertBox');
const form = document.getElementById('profileForm');
const saveBtn = document.getElementById('saveProfileBtn');
const logoutBtn = document.getElementById('profileLogoutBtn');
const roleBadge = document.getElementById('roleBadge');
const summary = document.getElementById('profileSummary');

const fields = {
  username: document.getElementById('profileUsername'),
  email: document.getElementById('profileEmail'),
  phone: document.getElementById('profilePhone'),
  currentPassword: document.getElementById('currentPassword'),
  newPassword: document.getElementById('newPassword'),
  confirmPassword: document.getElementById('confirmPassword'),
};

const errors = {
  username: document.getElementById('profileUsernameError'),
  email: document.getElementById('profileEmailError'),
  phone: document.getElementById('profilePhoneError'),
  newPassword: document.getElementById('newPasswordError'),
};

function showAlert(type, message) {
  alertBox.className = 'alert show ' + type;
  alertBox.textContent = message;
}

function clearAlert() {
  alertBox.className = 'alert';
  alertBox.textContent = '';
}

function setStatus(message, isError = false) {
  statusBox.textContent = message;
  statusBox.classList.toggle('error', isError);
}

function clearErrors() {
  for (const el of Object.values(errors)) {
    if (el) el.textContent = '';
  }
  for (const el of Object.values(fields)) {
    if (el) el.classList.remove('error');
  }
}

function setFieldError(key, message) {
  const errorEl = errors[key];
  const input = fields[key];
  if (errorEl) errorEl.textContent = message;
  if (input) input.classList.add('error');
}

function applyUser(user) {
  if (!user) return;

  fields.username.value = user.username || '';
  fields.email.value = user.email || '';
  fields.phone.value = user.phone || '';

  if (roleBadge) {
    roleBadge.textContent = user.role || 'CUSTOMER';
    roleBadge.hidden = false;
  }
  if (summary) {
    summary.textContent = user.username
      ? `${user.username} · ${user.email || 'No email on file'}`
      : 'Your details will appear here once your profile loads.';
  }

  const accountName = document.querySelector('.account-name');
  if (accountName && user.username) {
    accountName.textContent = user.username;
    accountName.title = 'View your profile';
    accountName.setAttribute('aria-label', 'View profile for ' + user.username);
  }

  window.__gbUser = user;
  setStatus('Signed in as ' + (user.username || 'customer'));
}

async function loadProfile() {
  setStatus('Loading your profile…');
  try {
    const response = await fetchWithAuth(AUTH_API_URL + '/api/me');
    if (response.status === 401) {
      auth.clearTokens();
      window.location.href = 'login.html';
      return;
    }
    if (!response.ok) {
      setStatus('Could not load your profile.', true);
      showAlert('error', 'We could not load your profile. Please refresh the page.');
      return;
    }
    applyUser(await response.json());
  } catch (err) {
    setStatus('Could not load your profile.', true);
    showAlert('error', 'The profile service is unavailable right now.');
  }
}

function validate() {
  clearErrors();
  let valid = true;

  const username = fields.username.value.trim();
  const email = fields.email.value.trim();
  const phone = fields.phone.value.trim();
  const currentPassword = fields.currentPassword.value;
  const newPassword = fields.newPassword.value;
  const confirmPassword = fields.confirmPassword.value;
  const changingPassword = Boolean(newPassword || confirmPassword || currentPassword);

  if (username.length < 3) {
    setFieldError('username', 'Username must be at least 3 characters.');
    valid = false;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldError('email', 'Enter a valid email address.');
    valid = false;
  }
  if (!/^(?:\+?91[-\s]?)?[6-9](?:[-\s]?\d){9}$/.test(phone)) {
    setFieldError('phone', 'Enter a valid 10-digit mobile number.');
    valid = false;
  }

  if (changingPassword) {
    if (!currentPassword) {
      setFieldError('newPassword', 'Enter your current password first.');
      valid = false;
    } else if (newPassword.length < 6) {
      setFieldError('newPassword', 'New password must be at least 6 characters.');
      valid = false;
    } else if (newPassword !== confirmPassword) {
      setFieldError('newPassword', 'New passwords do not match.');
      valid = false;
    }
  }

  return valid;
}

async function handleSubmit(event) {
  event.preventDefault();
  clearAlert();
  if (!validate()) {
    showAlert('error', 'Please correct the highlighted fields.');
    return;
  }

  const payload = {
    username: fields.username.value.trim(),
    email: fields.email.value.trim(),
    phone: fields.phone.value.trim(),
  };

  const currentPassword = fields.currentPassword.value;
  const newPassword = fields.newPassword.value;
  if (newPassword || fields.confirmPassword.value || currentPassword) {
    payload.currentPassword = currentPassword;
    payload.newPassword = newPassword;
    payload.confirmPassword = fields.confirmPassword.value;
  }

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  try {
    const response = await fetchWithAuth(AUTH_API_URL + '/api/me', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (response.status === 401) {
      auth.clearTokens();
      window.location.href = 'login.html';
      return;
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      showAlert('error', data.message || 'Could not save your profile. Please try again.');
      return;
    }

    // The backend rotates both tokens on every successful update.
    auth.setTokens(data);
    applyUser(data.user);
    fields.currentPassword.value = '';
    fields.newPassword.value = '';
    fields.confirmPassword.value = '';
    window.dispatchEvent(new CustomEvent('glowberrie:user', { detail: data.user }));
    showAlert('success', data.message || 'Profile updated successfully.');
  } catch (err) {
    showAlert('error', 'The profile service is unavailable right now.');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save changes';
  }
}

form.addEventListener('submit', handleSubmit);

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => logout(logoutBtn));
}

if (auth.hasSession()) {
  loadProfile();
} else {
  window.location.href = 'login.html';
}
