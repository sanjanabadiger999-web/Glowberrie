/* ==========================================================================
   GlowBerrie — accessibility toolbar behaviour (Phase 1, Option B)
   --------------------------------------------------------------------------
   Runs only on the new independent policy pages (body.gb-legal-page) and only
   when the toolbar markup is present. Preferences are stored in localStorage
   under gb-a11y-preferences and applied as gb-a11y-* classes on <html>.
   ========================================================================== */
(function () {
  "use strict";

  var STORAGE_KEY = "gb-a11y-preferences";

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

    var toolbar = document.querySelector("[data-gb-a11y]");
    if (!toolbar) {
      return;
    }

    var root = document.documentElement;
    var toggle = toolbar.querySelector("[data-gb-a11y-toggle]");
    var panel = toolbar.querySelector("[data-gb-a11y-panel]");
    var status = toolbar.querySelector("[data-gb-a11y-status]");
    var optionButtons = toolbar.querySelectorAll("[data-gb-a11y-option]");
    var textButtons = toolbar.querySelectorAll("[data-gb-a11y-text]");
    var resetButton = toolbar.querySelector("[data-gb-a11y-reset]");

    var state = {
      text: "normal",
      contrast: false,
      motion: false,
      underline: false
    };

    function announce(message) {
      if (status) {
        status.textContent = message;
      }
    }

    function readState() {
      var raw;
      try {
        raw = window.localStorage.getItem(STORAGE_KEY);
      } catch (error) {
        return;
      }
      if (!raw) {
        return;
      }
      try {
        var saved = JSON.parse(raw);
        if (saved && typeof saved === "object") {
          if (saved.text === "lg" || saved.text === "xl" || saved.text === "normal") {
            state.text = saved.text;
          }
          state.contrast = Boolean(saved.contrast);
          state.motion = Boolean(saved.motion);
          state.underline = Boolean(saved.underline);
        }
      } catch (error) {
        /* Ignore malformed preferences and keep the defaults. */
      }
    }

    function saveState() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        /* Storage can be unavailable; the options still work for this page. */
      }
    }

    function syncButton(button, pressed) {
      if (button) {
        button.setAttribute("aria-pressed", pressed ? "true" : "false");
      }
    }

    function applyState() {
      root.classList.toggle("gb-a11y-text-lg", state.text === "lg");
      root.classList.toggle("gb-a11y-text-xl", state.text === "xl");
      root.classList.toggle("gb-a11y-contrast", state.contrast);
      root.classList.toggle("gb-a11y-reduce-motion", state.motion);
      root.classList.toggle("gb-a11y-underline", state.underline);

      for (var i = 0; i < optionButtons.length; i++) {
        var option = optionButtons[i].getAttribute("data-gb-a11y-option");
        syncButton(optionButtons[i], Boolean(state[option]));
      }
    }

    function setTextSize(direction) {
      if (direction === "reset") {
        state.text = "normal";
        announce("Text size reset to normal.");
      } else if (direction === "increase") {
        state.text = state.text === "normal" ? "lg" : "xl";
        announce(state.text === "lg" ? "Text size increased to large." : "Text size increased to extra large.");
      } else {
        state.text = state.text === "xl" ? "lg" : "normal";
        announce(state.text === "lg" ? "Text size reduced to large." : "Text size reduced to normal.");
      }
      saveState();
      applyState();
    }

    function setPanel(open, focusFirst) {
      if (!panel || !toggle) {
        return;
      }
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (open && focusFirst) {
        var first = panel.querySelector("button, a, input, select, textarea");
        if (first) {
          first.focus();
        }
      }
    }

    readState();
    applyState();

    if (toggle && panel) {
      toggle.addEventListener("click", function () {
        setPanel(panel.hidden, true);
      });
    }

    for (var i = 0; i < textButtons.length; i++) {
      textButtons[i].addEventListener("click", function (event) {
        setTextSize(event.currentTarget.getAttribute("data-gb-a11y-text"));
      });
    }

    for (var j = 0; j < optionButtons.length; j++) {
      optionButtons[j].addEventListener("click", function (event) {
        var option = event.currentTarget.getAttribute("data-gb-a11y-option");
        if (option !== "contrast" && option !== "motion" && option !== "underline") {
          return;
        }
        state[option] = !state[option];
        var labels = {
          contrast: "High contrast",
          motion: "Reduce motion",
          underline: "Underline links"
        };
        announce(labels[option] + (state[option] ? " enabled." : " disabled."));
        saveState();
        applyState();
      });
    }

    if (resetButton) {
      resetButton.addEventListener("click", function () {
        state.text = "normal";
        state.contrast = false;
        state.motion = false;
        state.underline = false;
        saveState();
        applyState();
        announce("All accessibility preferences reset.");
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && panel && !panel.hidden) {
        setPanel(false, false);
        if (toggle) {
          toggle.focus();
        }
      }
    });

    document.addEventListener("click", function (event) {
      if (panel && !panel.hidden && !toolbar.contains(event.target)) {
        setPanel(false, false);
      }
    });
  });
})();
