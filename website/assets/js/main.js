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

  // Carrousel des écrans : une bande qui défile à plat (défilement natif du
  // navigateur, donc le doigt et la molette marchent partout). Le script
  // ajoute les flèches, les points, la légende et un défilement automatique
  // lent, qui s'arrête dès que la personne touche au carrousel.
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
    var DELAY = 6000;
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var index = -1;
    var timer = null;
    var stopped = false; // seul le bouton pause arrête le défilement automatique
    var holding = false; // doigt ou clic en cours sur la bande
    var visible = false;
    var announce = false;

    root.style.setProperty("--carousel-delay", DELAY + "ms");
    root.classList.add("is-ready");
    controls.hidden = false;

    var dots = slides.map(function (slide, i) {
      var dot = document.createElement("button");
      dot.type = "button";
      dot.className = "carousel-dot";
      dot.setAttribute("aria-label", "Écran " + (i + 1) + " : " + slide.dataset.label);
      dot.addEventListener("click", function () {
        userGo(i);
      });
      dotsBox.appendChild(dot);
      slide.addEventListener("click", function () {
        if (i !== index) userGo(i);
      });
      return dot;
    });

    // Fait défiler la bande pour centrer l'écran i.
    // L'écran visé devient actif tout de suite ; pendant l'animation, les
    // écrans traversés ne sont pas pris pour l'écran actif.
    var target = null;
    var targetTimer = null;
    function scrollToSlide(i) {
      i = (i + n) % n;
      var slide = slides[i];
      var left = slide.offsetLeft - (track.clientWidth - slide.offsetWidth) / 2;
      target = i;
      window.clearTimeout(targetTimer);
      targetTimer = window.setTimeout(function () {
        target = null;
      }, 1200);
      track.scrollTo({ left: left, behavior: reduced ? "auto" : "smooth" });
      if (i !== index) setActive(i);
    }

    // L'écran le plus proche du centre devient l'écran actif.
    function detect() {
      if (target !== null) return;
      var center = track.scrollLeft + track.clientWidth / 2;
      var best = 0;
      var bestDist = Infinity;
      slides.forEach(function (slide, i) {
        var d = Math.abs(slide.offsetLeft + slide.offsetWidth / 2 - center);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      if (best !== index) setActive(best);
    }

    function setActive(i) {
      index = i;
      slides.forEach(function (slide, k) {
        slide.classList.toggle("is-active", k === i);
        dots[k].setAttribute("aria-current", k === i ? "true" : "false");
      });
      var active = slides[i];
      caption.setAttribute("aria-live", announce ? "polite" : "off");
      label.textContent = active.dataset.label;
      title.textContent = active.dataset.title;
      text.textContent = active.dataset.text;
      schedule();
    }

    var ticking = false;
    track.addEventListener(
      "scroll",
      function () {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          detect();
        });
      },
      { passive: true }
    );

    function running() {
      return !stopped && !holding && visible && !document.hidden;
    }

    function schedule() {
      window.clearTimeout(timer);
      root.classList.remove("is-playing");
      root.classList.toggle("is-paused", !running());
      if (!running()) return;
      void root.offsetWidth; // relance la barre de progression
      root.classList.add("is-playing");
      timer = window.setTimeout(function () {
        announce = false;
        scrollToSlide(index + 1);
      }, DELAY);
    }

    function setStopped(value) {
      stopped = value;
      pauseBtn.setAttribute("aria-label", value ? "Reprendre le défilement" : "Mettre en pause le défilement");
      pauseBtn.querySelector("use").setAttribute("href", value ? "#i-resume" : "#i-pause");
      schedule();
    }

    // Le défilement automatique ne s'arrête pas quand la personne s'en sert :
    // chaque action relance simplement le délai (6 s) avant l'écran suivant.
    function userGo(i) {
      announce = true;
      scrollToSlide(i);
      schedule();
    }
    function hold() {
      announce = true;
      target = null; // la personne reprend la main sur le défilement
      holding = true;
      schedule();
    }
    function release() {
      if (!holding) return;
      holding = false;
      schedule();
    }
    track.addEventListener("pointerdown", hold, { passive: true });
    track.addEventListener("touchstart", hold, { passive: true });
    ["pointerup", "pointercancel", "touchend", "touchcancel"].forEach(function (type) {
      window.addEventListener(type, release, { passive: true });
    });
    // Molette horizontale (pavé tactile) : on relance le délai. La molette
    // verticale fait défiler la page et ne touche pas au carrousel.
    track.addEventListener(
      "wheel",
      function (e) {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          announce = true;
          target = null;
          schedule();
        }
      },
      { passive: true }
    );

    root.querySelectorAll(".carousel-btn[data-dir]").forEach(function (b) {
      b.addEventListener("click", function () {
        userGo(index + Number(b.dataset.dir));
      });
    });
    pauseBtn.addEventListener("click", function () {
      setStopped(!stopped);
    });
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") userGo(index - 1);
      else if (e.key === "ArrowRight") userGo(index + 1);
      else return;
      e.preventDefault();
    });

    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("resize", function () {
      scrollToSlide(index);
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          visible = entries[0].isIntersecting;
          schedule();
        },
        { threshold: 0.25 }
      ).observe(root);
    } else {
      visible = true;
    }

    // Départ sur le 2e écran : un téléphone de chaque côté dès l'arrivée.
    var first = slides[1];
    track.scrollLeft = first.offsetLeft - (track.clientWidth - first.offsetWidth) / 2;
    detect();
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
