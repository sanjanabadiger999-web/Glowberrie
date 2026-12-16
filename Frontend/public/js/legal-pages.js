/* ==========================================================================
   GlowBerrie — legal page helpers (Phase 1, Option B)
   --------------------------------------------------------------------------
   Runs only on the new independent policy pages (body.gb-legal-page).
   Adds: automatic copyright year, a generated table of contents, a
   back-to-top control and a print control. No globals are exported and no
   existing page loads this file.
   ========================================================================== */
(function () {
  "use strict";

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

    // Copyright year
    var year = String(new Date().getFullYear());
    var yearNodes = document.querySelectorAll("[data-gb-year]");
    for (var i = 0; i < yearNodes.length; i++) {
      yearNodes[i].textContent = year;
    }

    // Generated table of contents
    var tocHost = document.querySelector("[data-gb-toc]");
    if (tocHost) {
      var headings = document.querySelectorAll(".gb-legal-shell h2[id]");
      if (headings.length) {
        var list = document.createElement("ol");
        for (var h = 0; h < headings.length; h++) {
          var heading = headings[h];
          var item = document.createElement("li");
          var link = document.createElement("a");
          link.href = "#" + heading.id;
          link.textContent = heading.textContent.trim();
          item.appendChild(link);
          list.appendChild(item);
        }
        tocHost.appendChild(list);
        tocHost.hidden = false;
      }
    }

    // Back to top
    var backToTop = document.querySelector("[data-gb-back-to-top]");
    if (backToTop) {
      backToTop.hidden = false;
      backToTop.addEventListener("click", function (event) {
        event.preventDefault();
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, left: 0, behavior: reduce ? "auto" : "smooth" });
        var main = document.getElementById("gb-legal-main");
        if (main) {
          main.setAttribute("tabindex", "-1");
          main.focus({ preventScroll: true });
        }
      });
    }

    // Print
    var printButton = document.querySelector("[data-gb-print]");
    if (printButton) {
      printButton.hidden = false;
      printButton.addEventListener("click", function () {
        window.print();
      });
    }
  });
})();
