import { AUTH_API_URL } from './api.js';
import { auth, fetchWithAuth } from './auth.js';
import { refreshCartBadge, setCartBadge } from './cart-api.js';
import { fetchCategories } from './catalog.js';

// Shared header behaviour for storefront pages: sidebar drawer, profile
// dropdown, cart badge, header search and footer category links.
// Logout keeps the original semantics: POST /api/logout with the refresh
// token (server revokes it), clear local auth state, then redirect to home.

export async function logout(button) {
  const target = button || document.querySelector('[data-logout-btn]');
  const originalLabel = target ? target.textContent : '';
  if (target) {
    target.disabled = true;
    target.textContent = 'Signing out...';
  }

  const finalize = () => {
    auth.clearTokens();
    window.__gbUser = null;
    closeProfileDropdown();
    renderProfileDropdown(null);
    setCartBadge(0);
    window.location.href = 'home.html';
  };

  try {
    const headers = { 'Content-Type': 'application/json' };
    const accessToken = auth.getAccessToken();
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;

    const refreshToken = auth.getRefreshToken();
    const response = await fetch(AUTH_API_URL + '/api/logout', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: refreshToken ? JSON.stringify({ refreshToken }) : null,
    });

    if (response.ok || response.status === 401) {
      finalize();
      return;
    }
  } catch (_) {
    // fall through and re-enable the control
  }

  if (target) {
    target.disabled = false;
    target.textContent = originalLabel || 'Log out';
  }
  finalize();
}

function icon(name) {
  const common = 'xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  switch (name) {
    case 'home':
      return `<svg ${common}><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5h4v5"/></svg>`;
    case 'shop':
      return `<svg ${common}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M9 13h6"/></svg>`;
    case 'new':
      return `<svg ${common}><path d="M12 3 14.6 8.4 20.5 9.2 16.2 13.3 17.2 19.2 12 16.4 6.8 19.2 7.8 13.3 3.5 9.2 9.4 8.4Z"/></svg>`;
    case 'best':
      return `<svg ${common}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/></svg>`;
    case 'offers':
      return `<svg ${common}><path d="M20 12V7a2 2 0 0 0-2-2h-5L4 14l6 6 9-9Z"/><circle cx="14.5" cy="9.5" r="1.2"/></svg>`;
    case 'user':
      return `<svg ${common}><circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>`;
    case 'orders':
      return `<svg ${common}><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 13h5"/><path d="M10 17h5"/></svg>`;
    case 'logout':
      return `<svg ${common}><path d="M15 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/></svg>`;
    case 'admin':
      return `<svg ${common}><path d="M12 3 4 7v5c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10V7z"/><path d="M9.5 12.5 11 14l3.5-4"/></svg>`;
    case 'login':
      return `<svg ${common}><path d="M15 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/></svg>`;
    default:
      return '';
  }
}

function closeSidebar() {
  const sidebar = document.getElementById('navSidebar');
  const overlay = document.getElementById('navOverlay');
  const toggle = document.getElementById('menuToggle');
  if (sidebar) {
    sidebar.classList.remove('open');
    sidebar.setAttribute('aria-hidden', 'true');
  }
  if (overlay) {
    overlay.classList.remove('open');
    overlay.hidden = true;
  }
  if (toggle) {
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open menu');
  }
  document.body.classList.remove('nav-open');
}

function openSidebar() {
  const sidebar = document.getElementById('navSidebar');
  const overlay = document.getElementById('navOverlay');
  const toggle = document.getElementById('menuToggle');
  if (sidebar) {
    sidebar.classList.add('open');
    sidebar.setAttribute('aria-hidden', 'false');
  }
  if (overlay) {
    overlay.hidden = false;
    requestAnimationFrame(() => overlay.classList.add('open'));
  }
  if (toggle) {
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close menu');
  }
  document.body.classList.add('nav-open');
  const closeBtn = document.getElementById('sidebarClose');
  if (closeBtn) closeBtn.focus();
}

function initSidebar() {
  const toggle = document.getElementById('menuToggle');
  const closeBtn = document.getElementById('sidebarClose');
  const overlay = document.getElementById('navOverlay');
  const sidebar = document.getElementById('navSidebar');
  if (!sidebar) return;

  const list = sidebar.querySelector('.sidebar-nav');
  if (list && !list.dataset.ready) {
    const items = [
      { href: 'home.html', label: 'Home', icon: 'home' },
      { href: 'home.html?tab=all', label: 'Shop All', icon: 'shop' },
      { href: 'home.html?tab=new', label: 'New Arrivals', icon: 'new' },
      { href: 'home.html?tab=best', label: 'Best Sellers', icon: 'best' },
      { href: 'home.html?tab=offers', label: 'Offers', icon: 'offers' },
    ];
    list.innerHTML = '';
    for (const item of items) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.className = 'sidebar-link';
      a.href = item.href;
      a.innerHTML = `<span class="sidebar-icon">${icon(item.icon)}</span><span>${item.label}</span>`;
      a.addEventListener('click', () => closeSidebar());
      li.appendChild(a);
      list.appendChild(li);
    }
    list.dataset.ready = 'true';
  }

  if (toggle) {
    toggle.addEventListener('click', () => {
      const open = sidebar.classList.contains('open');
      if (open) closeSidebar(); else openSidebar();
    });
  }
  if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
  if (overlay) overlay.addEventListener('click', closeSidebar);

  sidebar.addEventListener('click', (e) => {
    if (e.target.closest('a')) closeSidebar();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (sidebar.classList.contains('open')) closeSidebar();
      closeProfileDropdown();
    }
  });
}

function closeProfileDropdown() {
  const dropdown = document.getElementById('profileDropdown');
  const toggle = document.getElementById('profileToggle');
  if (dropdown) dropdown.hidden = true;
  if (toggle) toggle.setAttribute('aria-expanded', 'false');
}

function toggleProfileDropdown() {
  const dropdown = document.getElementById('profileDropdown');
  const toggle = document.getElementById('profileToggle');
  if (!dropdown) return;
  const willOpen = dropdown.hidden;
  dropdown.hidden = !willOpen;
  if (toggle) toggle.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

function renderProfileDropdown(user) {
  const dropdown = document.getElementById('profileDropdown');
  const toggle = document.getElementById('profileToggle');
  if (!dropdown) return;

  dropdown.innerHTML = '';

  if (!user) {
    const signIn = document.createElement('a');
    signIn.className = 'profile-menu-item';
    signIn.href = 'login.html';
    signIn.innerHTML = `<span class="profile-menu-icon">${icon('login')}</span><span>Sign in</span>`;
    signIn.addEventListener('click', closeProfileDropdown);

    const signUp = document.createElement('a');
    signUp.className = 'profile-menu-item';
    signUp.href = 'signup.html';
    signUp.innerHTML = `<span class="profile-menu-icon">${icon('user')}</span><span>Create an account</span>`;
    signUp.addEventListener('click', closeProfileDropdown);

    dropdown.append(signIn, signUp);
    if (toggle) toggle.setAttribute('aria-label', 'Account menu');
    return;
  }

  if (toggle) toggle.setAttribute('aria-label', 'Account menu for ' + (user.username || 'customer'));

  const head = document.createElement('div');
  head.className = 'profile-menu-head';
  const name = document.createElement('span');
  name.className = 'profile-menu-name';
  name.textContent = user.username || 'Account';
  head.appendChild(name);
  if (user.email) {
    const email = document.createElement('span');
    email.className = 'profile-menu-email';
    email.textContent = user.email;
    head.appendChild(email);
  }
  dropdown.appendChild(head);

  const profile = document.createElement('a');
  profile.className = 'profile-menu-item';
  profile.href = 'profile.html';
  profile.dataset.navPage = 'profile';
  profile.innerHTML = `<span class="profile-menu-icon">${icon('user')}</span><span>My Profile</span>`;

  const orders = document.createElement('a');
  orders.className = 'profile-menu-item';
  orders.href = 'orders.html';
  orders.dataset.navPage = 'orders';
  orders.innerHTML = `<span class="profile-menu-icon">${icon('orders')}</span><span>My Orders</span>`;

  [profile, orders].forEach((el) => el.addEventListener('click', closeProfileDropdown));
  dropdown.append(profile, orders);

  if (user.role === 'ADMIN') {
    const admin = document.createElement('a');
    admin.className = 'profile-menu-item';
    admin.href = 'admin.html';
    admin.innerHTML = `<span class="profile-menu-icon">${icon('admin')}</span><span>Admin</span>`;
    admin.addEventListener('click', closeProfileDropdown);
    dropdown.appendChild(admin);
  }

  const divider = document.createElement('div');
  divider.className = 'profile-menu-divider';
  dropdown.appendChild(divider);

  const out = document.createElement('button');
  out.type = 'button';
  out.className = 'profile-menu-item profile-menu-logout';
  out.setAttribute('data-logout-btn', '');
  out.innerHTML = `<span class="profile-menu-icon">${icon('logout')}</span><span>Log out</span>`;
  out.addEventListener('click', () => logout(out));
  dropdown.appendChild(out);
}

function initProfileDropdown() {
  const toggle = document.getElementById('profileToggle');
  const dropdown = document.getElementById('profileDropdown');
  const wrap = document.getElementById('profileMenuWrap');
  if (!toggle || !dropdown) return;

  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleProfileDropdown();
  });

  dropdown.addEventListener('click', (e) => e.stopPropagation());

  document.addEventListener('click', (e) => {
    if (wrap && !wrap.contains(e.target)) closeProfileDropdown();
  });
}

async function initAccount() {
  const dropdown = document.getElementById('profileDropdown');
  if (!dropdown) return;

  if (!auth.hasSession()) {
    renderProfileDropdown(null);
    return;
  }

  try {
    const response = await fetchWithAuth(AUTH_API_URL + '/api/me');
    if (response.ok) {
      const user = await response.json();
      window.__gbUser = user;
      renderProfileDropdown(user);
      window.dispatchEvent(new CustomEvent('glowberrie:user', { detail: user }));
      return;
    }
  } catch (_) {
    // network problem: fall through to signed-out rendering
  }

  renderProfileDropdown(null);
}

function initSearch() {
  const form = document.getElementById('headerSearch');
  if (!form) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = form.querySelector('input[name="q"]');
    const value = input ? input.value.trim() : '';
    window.location.href = 'home.html' + (value ? '?q=' + encodeURIComponent(value) : '');
  });
}

async function initNavCategories() {
  try {
    const categories = await fetchCategories();
    if (!Array.isArray(categories) || !categories.length) return;

    const footer = document.getElementById('footerCategories');
    if (footer) {
      footer.innerHTML = '';
      for (const entry of categories) {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.href = 'home.html?category=' + encodeURIComponent(entry.category);
        link.textContent = entry.category;
        item.appendChild(link);
        footer.appendChild(item);
      }
    }
  } catch (_) {
    // leave defaults
  }
}

function setCurrentPage() {
  const page = document.body.dataset.page;
  if (!page) return;

  for (const link of document.querySelectorAll('[data-nav-page]')) {
    if (link.dataset.navPage === page) link.setAttribute('aria-current', 'page');
  }
}

function setYear() {
  const year = String(new Date().getFullYear());
  for (const el of document.querySelectorAll('[data-year]')) {
    el.textContent = year;
  }
}

setYear();
setCurrentPage();
initSidebar();
initProfileDropdown();
initAccount();
initSearch();
initNavCategories();

// Only ask for the cart count when a session exists: /api/cart/count is a
// protected endpoint and a 401 would bounce a signed-out visitor to login.
if (auth.hasSession()) refreshCartBadge();
