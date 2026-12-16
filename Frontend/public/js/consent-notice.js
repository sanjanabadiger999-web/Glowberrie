/* ==========================================================================
   GlowBerrie — essential-storage notice behaviour (Phase 1, Option B)
   --------------------------------------------------------------------------
   Runs only on the new independent policy pages and only when the notice is
   present. This is an informational, non-blocking notice: it never blocks the
   page, never loads tracking, and only remembers that it was dismissed.
   ========================================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "gb-consent-dismissed";

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once: true });
    } else {
      fn();
    }
  }

  ready(function () {
    if (!document.body || !document.body.classList.contains("gb-legal-page")) {
      return;
    }

    var notice = document.querySelector("[data-gb-consent]");
    if (!notice) {
      return;
    }

    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "1") {
        notice.hidden = true;
        return;
      }
    } catch (error) {
      /* If storage is blocked, keep the notice visible for this page. */
    }

    var dismiss = notice.querySelector("[data-gb-consent-dismiss]");
    if (!dismiss) {
      return;
    }

    dismiss.addEventListener("click", function () {
      try {
        window.localStorage.setItem(STORAGE_KEY, "1");
      } catch (error) {
        /* Dismissal still applies to this page view. */
      }
      notice.hidden = true;

      var main = document.getElementById("gb-legal-main");
      if (main) {
        main.setAttribute("tabindex", "-1");
        main.focus({ preventScroll: true });
      }
    });
  });
})();
