// Lahiyar Ouwa Da Yara — interactions du site vitrine (menu mobile, en-tête, animations).
// Aucun traceur, aucun appel réseau.
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.remove("no-js");

  // Année du copyright
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  // Menu mobile
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("menu");
  if (toggle && menu) {
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Fermer le menu" : "Ouvrir le menu");
      menu.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setOpen(false);
    });
  }

  // Bordure de l'en-tête au défilement
  var header = document.querySelector(".site-header");
  if (header) {
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  // Carrousel des écrans de l'application : défilement automatique (en pause
  // au survol, au focus, hors de l'écran ou si l'on préfère moins
  // d'animations), flèches, points, glisser du doigt et flèches du clavier.
  var carousel = document.getElementById("carousel");
  if (carousel) setupCarousel(carousel);

  function setupCarousel(root) {
    var track = root.querySelector(".carousel-track");
    var slides = Array.prototype.slice.call(root.querySelectorAll(".carousel-slide"));
    var n = slides.length;
    if (!track || n < 2) return;
    var label = root.querySelector(".carousel-label");
    var title = root.querySelector(".carousel-title");
    var text = root.querySelector(".carousel-text");
    var caption = root.querySelector(".carousel-caption");
    var controls = root.querySelector(".carousel-controls");
    var dotsBox = root.querySelector(".carousel-dots");
    var pauseBtn = root.querySelector(".carousel-pause");
    var DELAY = 5000;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var index = 0;
    var timer = null;
    var userPaused = reduced; // pas de défilement automatique si moins d'animations
    var hovered = false;
    var focused = false;
    var visible = false;

    root.style.setProperty("--carousel-delay", DELAY + "ms");
    root.classList.add("is-ready");
    controls.hidden = false;

    var dots = slides.map(function (slide, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot";
      dot.setAttribute("aria-label", "Écran " + (i + 1) + " : " + slide.dataset.label);
      dot.addEventListener("click", function () {
        go(i, true);
      });
      dotsBox.appendChild(dot);
      // Toucher un écran voisin l'amène au centre.
      slide.addEventListener("click", function () {
        if (i !== index && !dragged) go(i, true);
      });
      // Les écrans sont empilés au même endroit : le chargement différé du
      // navigateur ne les verrait pas tous, on les charge donc d'emblée.
      slide.querySelector("img").loading = "eager";
      return dot;
    });

    function offset(i) {
      var d = i - index;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      return d;
    }

    function render() {
      slides.forEach(function (slide, i) {
        var off = offset(i);
        var abs = Math.abs(off);
        slide.style.setProperty("--off", off);
        slide.style.setProperty("--abs", Math.min(abs, 3));
        slide.classList.toggle("is-active", off === 0);
        slide.classList.toggle("is-hidden", abs > 2);
        slide.setAttribute("aria-hidden", off === 0 ? "false" : "true");
        dots[i].setAttribute("aria-current", off === 0 ? "true" : "false");
      });
      var active = slides[index];
      label.textContent = active.dataset.label;
      title.textContent = active.dataset.title;
      text.textContent = active.dataset.text;
      // Relance la barre de progression.
      root.classList.remove("is-playing");
      void root.offsetWidth;
      schedule();
    }

    function go(i, byUser) {
      index = (i + n) % n;
      // Annonce le changement seulement quand il vient de la personne.
      caption.setAttribute("aria-live", byUser ? "polite" : "off");
      render();
    }

    function running() {
      return !userPaused && !hovered && !focused && visible && !document.hidden;
    }

    function schedule() {
      window.clearTimeout(timer);
      root.classList.toggle("is-paused", !running());
      if (!userPaused) root.classList.add("is-playing");
      if (running()) {
        timer = window.setTimeout(function () {
          go(index + 1, false);
        }, DELAY);
      }
    }

    function setPaused(paused) {
      userPaused = paused;
      pauseBtn.setAttribute("aria-label", paused ? "Reprendre le défilement" : "Mettre en pause le défilement");
      pauseBtn.querySelector("use").setAttribute("href", paused ? "#i-resume" : "#i-pause");
      if (paused) root.classList.remove("is-playing");
      render();
    }

    root.querySelectorAll(".carousel-btn[data-dir]").forEach(function (b) {
      b.addEventListener("click", function () {
        go(index + Number(b.dataset.dir), true);
      });
    });
    pauseBtn.addEventListener("click", function () {
      setPaused(!userPaused);
    });

    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") go(index - 1, true);
      else if (e.key === "ArrowRight") go(index + 1, true);
      else return;
      e.preventDefault();
    });

    // Glisser du doigt ou de la souris.
    var startX = null;
    var dragged = false;
    track.addEventListener("pointerdown", function (e) {
      startX = e.clientX;
      dragged = false;
    });
    track.addEventListener("pointermove", function (e) {
      if (startX !== null && Math.abs(e.clientX - startX) > 8) dragged = true;
    });
    window.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1), true);
      window.setTimeout(function () {
        dragged = false;
      }, 0);
    });

    root.addEventListener("mouseenter", function () {
      hovered = true;
      schedule();
    });
    root.addEventListener("mouseleave", function () {
      hovered = false;
      schedule();
    });
    root.addEventListener("focusin", function () {
      focused = true;
      schedule();
    });
    root.addEventListener("focusout", function (e) {
      if (!root.contains(e.relatedTarget)) {
        focused = false;
        schedule();
      }
    });
    document.addEventListener("visibilitychange", schedule);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          visible = entries[0].isIntersecting;
          schedule();
        },
        { threshold: 0.35 }
      ).observe(root);
    } else {
      visible = true;
    }

    if (reduced) setPaused(true);
    else render();
  }

  // Apparition des sections au défilement
  var items = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    items.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }
  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  items.forEach(function (el) {
    observer.observe(el);
  });
})();
