// Cute login interactions. Purely decorative and accessibility-friendly:
// the existing login.js still owns validation, auth and redirects.

(() => {
  'use strict';

  const card = document.querySelector('.auth-form-card');
  const form = document.getElementById('loginForm');
  const alertBox = document.getElementById('alertBox');
  const usernameInput = document.getElementById('usernameOrEmail');
  const passwordInput = document.getElementById('password');
  const peekButton = document.getElementById('passwordPeek');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initFocusStates() {
    if (!card) return;

    document.querySelectorAll('.auth-form-card .form-group').forEach((group) => {
      const input = group.querySelector('input');
      if (input) group.classList.toggle('is-focused', Boolean(input.value));
      input?.addEventListener('input', () => {
        group.classList.toggle('is-focused', Boolean(input.value));
      });
    });

    card.addEventListener('focusin', (event) => {
      const group = event.target.closest('.form-group');
      if (group) group.classList.add('is-focused');
    });

    card.addEventListener('focusout', (event) => {
      const group = event.target.closest('.form-group');
      if (!group || group.contains(event.relatedTarget)) return;
      const input = group.querySelector('input');
      group.classList.toggle('is-focused', Boolean(input?.value));
    });
  }

  function initPasswordPeek() {
    if (!peekButton || !passwordInput) return;

    peekButton.addEventListener('click', () => {
      const show = passwordInput.type === 'password';
      passwordInput.type = show ? 'text' : 'password';
      peekButton.textContent = show ? '🙈' : '👀';
      peekButton.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      peekButton.setAttribute('aria-pressed', String(show));
      passwordInput.focus();
    });
  }

  function restartClass(element, className) {
    if (!element) return;
    element.classList.remove(className);
    // Reading offsetWidth restarts the CSS animation.
    void element.offsetWidth;
    element.classList.add(className);
  }

  function sparkleBurst() {
    if (reduceMotion || !card) return;
    const layer = card.querySelector('.cute-sparkles');
    if (!layer) return;

    const rect = card.getBoundingClientRect();
    const colors = ['#f2a3ba', '#c9a6e4', '#9ed4b4', '#f7d5a0'];
    const count = 12;

    for (let index = 0; index < count; index += 1) {
      const spark = document.createElement('span');
      spark.className = 'cute-sparkle-burst';

      const angle = (Math.PI * 2 * index) / count + (Math.random() - 0.5) * 0.35;
      const distance = 46 + Math.random() * 64;
      spark.style.setProperty('--x', `${rect.width / 2}px`);
      spark.style.setProperty('--y', `${Math.min(rect.height / 2, 150)}px`);
      spark.style.setProperty('--tx', `${Math.cos(angle) * distance}px`);
      spark.style.setProperty('--ty', `${Math.sin(angle) * distance}px`);
      spark.style.setProperty('--cute-color', colors[index % colors.length]);
      spark.addEventListener('animationend', () => spark.remove(), { once: true });
      layer.appendChild(spark);
    }
  }

  function initSubmitMotion() {
    if (!form) return;

    form.addEventListener('submit', () => {
      const empty = !usernameInput?.value.trim() || !passwordInput?.value;
      if (empty) {
        restartClass(card, 'cute-nudge');
        return;
      }
      sparkleBurst();
    });
  }

  function initAlertMotion() {
    if (!alertBox || typeof MutationObserver === 'undefined') return;

    let lastMessage = '';
    const observer = new MutationObserver(() => {
      const message = alertBox.textContent.trim();
      if (message && message !== lastMessage && alertBox.classList.contains('show')) {
        restartClass(alertBox, 'cute-pop');
      }
      lastMessage = message;
    });

    observer.observe(alertBox, {
      attributes: true,
      childList: true,
      characterData: true,
      subtree: true,
    });
  }

  document.body.classList.add('cute-login-ready');
  initFocusStates();
  initPasswordPeek();
  initSubmitMotion();
  initAlertMotion();
})();
