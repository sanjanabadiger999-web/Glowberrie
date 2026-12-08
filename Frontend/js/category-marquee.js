// Minimal, reversible category marquee enhancement for #categoryFilter.
// Moves category chips continuously right-to-left with equal dimensions.
// Decorative clone group is aria-hidden and non-interactive.
(() => {
  const FILTER_ID = 'categoryFilter';
  const READY_CLASS = 'marquee-ready';
  const TRACK_CLASS = 'marquee-track';
  const GROUP_CLASS = 'marquee-group';

  function setup() {
    const container = document.getElementById(FILTER_ID);
    if (!container) return;

    // Avoid rebuilding if already built with same children count/state.
    if (container.classList.contains(READY_CLASS) && container.querySelector('.' + TRACK_CLASS)) {
      syncActive(container);
      return;
    }

    const chips = Array.from(container.children).filter((el) => el.classList && el.classList.contains('chip'));
    if (chips.length < 2) return; // nothing meaningful to marquee

    // Build track with two groups for seamless -50% loop.
    const track = document.createElement('div');
    track.className = TRACK_CLASS;

    const groupA = document.createElement('div');
    groupA.className = GROUP_CLASS;
    groupA.setAttribute('data-marquee-group', 'primary');

    const groupB = document.createElement('div');
    groupB.className = GROUP_CLASS;
    groupB.setAttribute('data-marquee-group', 'clone');
    groupB.setAttribute('aria-hidden', 'true');

    chips.forEach((chip) => {
      groupA.appendChild(chip);
      const clone = chip.cloneNode(true);
      clone.tabIndex = -1;
      clone.removeAttribute('id');
      clone.setAttribute('aria-hidden', 'true');
      // Prevent decorative clones from triggering filter actions.
      clone.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
      clone.style.pointerEvents = 'none';
      groupB.appendChild(clone);
    });

    track.appendChild(groupA);
    track.appendChild(groupB);

    container.innerHTML = '';
    container.appendChild(track);
    container.classList.add(READY_CLASS);

    // Duration based on width for consistent speed.
    const updateDuration = () => {
      const groupWidth = groupA.getBoundingClientRect().width;
      // ~80px/sec, clamp for usability.
      const duration = Math.max(18, Math.min(45, groupWidth / 80));
      container.style.setProperty('--gb-marquee-duration', duration + 's');
    };
    updateDuration();
    window.addEventListener('resize', updateDuration, { passive: true });

    syncActive(container);
    observeActive(container);
  }

  function syncActive(container) {
    const primary = container.querySelector('[data-marquee-group="primary"]');
    const cloneGroup = container.querySelector('[data-marquee-group="clone"]');
    if (!primary || !cloneGroup) return;
    const pChips = Array.from(primary.querySelectorAll('.chip'));
    const cChips = Array.from(cloneGroup.querySelectorAll('.chip'));
    pChips.forEach((chip, i) => {
      const c = cChips[i];
      if (!c) return;
      c.classList.toggle('active', chip.classList.contains('active'));
    });
  }

  function observeActive(container) {
    const primary = container.querySelector('[data-marquee-group="primary"]');
    if (!primary || primary.__gbObserved) return;
    primary.__gbObserved = true;
    const obs = new MutationObserver(() => syncActive(container));
    obs.observe(primary, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  // Category chips are rendered async; observe container until chips appear/re-render.
  function boot() {
    const container = document.getElementById(FILTER_ID);
    if (!container) return;
    setup();
    const obs = new MutationObserver(() => {
      // If chips were re-rendered directly into container (no track), rebuild.
      const hasTrack = container.querySelector('.' + TRACK_CLASS);
      const hasDirectChips = Array.from(container.children).some((el) => el.classList && el.classList.contains('chip'));
      if (!hasTrack && hasDirectChips) setup();
      else if (hasTrack) syncActive(container);
    });
    obs.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
