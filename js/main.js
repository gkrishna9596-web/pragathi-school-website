/**
 * Pragathi Composite High School — interactions & motion
 * Depends on: gsap, ScrollTrigger, Lenis, SplitType (assets/vendor)
 */
(function () {
  "use strict";

  var SCHOOL_EMAIL = "Pragathischoolcmy@gmail.com";
  var FOUNDED = 1994;
  var html = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGsap = typeof window.gsap !== "undefined";

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ------------------------------------------------------------------
     Small dynamic values
  ------------------------------------------------------------------ */
  var year = new Date().getFullYear();
  $$("[data-year]").forEach(function (el) { el.textContent = year; });
  $$("[data-years]").forEach(function (el) { el.textContent = year - FOUNDED; if (el.hasAttribute("data-count")) el.dataset.count = year - FOUNDED; });

  if (!hasGsap) { html.classList.remove("first-visit", "in-transition"); bindBasics(); return; }

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: "power3.out" });

  /* ------------------------------------------------------------------
     Smooth scrolling (Lenis) synced with ScrollTrigger
  ------------------------------------------------------------------ */
  var lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, smoothWheel: true, easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); } });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  function scrollTo(target) {
    if (lenis) lenis.scrollTo(target, { offset: -90 });
    else if (typeof target === "number") window.scrollTo({ top: target, behavior: "smooth" });
    else target.scrollIntoView({ behavior: "smooth" });
  }

  /* ------------------------------------------------------------------
     Preloader (first visit) / page curtain (internal navigation)
  ------------------------------------------------------------------ */
  var loader = $(".loader");
  var curtain = $(".curtain");
  if (curtain) gsap.set(curtain, { yPercent: html.classList.contains("in-transition") ? 0 : 100, visibility: "visible" });

  function pageEnter() {
    return new Promise(function (resolve) {
      if (html.classList.contains("first-visit") && loader) {
        lenis && lenis.stop();
        var count = { v: 0 };
        var countEl = $(".loader__count", loader);
        var tl = gsap.timeline({ onComplete: function () { html.classList.remove("first-visit"); lenis && lenis.start(); resolve(); } });
        tl.from(".loader__center > *", { y: 40, opacity: 0, stagger: .1, duration: .9 })
          .to(count, { v: 100, duration: 1.8, ease: "power2.inOut", onUpdate: function () { countEl.textContent = String(Math.round(count.v)).padStart(3, "0"); } }, 0)
          .to(".loader__bar", { scaleX: 1, duration: 1.8, ease: "power2.inOut" }, 0)
          .to(loader, { yPercent: -100, duration: 1.1, ease: "power4.inOut" }, "+=.15")
          .set(loader, { display: "none" });
        // let the intro start while the loader slides away
        tl.call(resolve, null, "-=.75");
      } else if (html.classList.contains("in-transition") && curtain) {
        gsap.set(curtain, { yPercent: 0 });
        gsap.set(".curtain img", { opacity: 1, scale: 1 });
        gsap.to(".curtain img", { opacity: 0, scale: .9, duration: .45, ease: "power2.in" });
        gsap.to(curtain, { yPercent: -100, duration: 1, ease: "power4.inOut", delay: .25, onComplete: function () {
          html.classList.remove("in-transition"); gsap.set(curtain, { yPercent: 100 });
        } });
        setTimeout(resolve, 450);
      } else resolve();
    });
  }

  // leave animation for internal links
  document.addEventListener("click", function (e) {
    var a = e.target.closest("a");
    if (!a || !curtain || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank" || a.hasAttribute("download")) return;
    var href = a.getAttribute("href") || "";
    if (/^(mailto:|tel:|https?:|#)/.test(href) || a.hasAttribute("data-lightbox") || a.hasAttribute("data-video")) return;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    if (url.pathname === location.pathname && url.hash) {
      e.preventDefault(); closeMenu();
      var t = document.getElementById(url.hash.slice(1)); if (t) scrollTo(t);
      return;
    }
    e.preventDefault();
    try { sessionStorage.setItem("pt", "1"); } catch (err) {}
    gsap.set(curtain, { yPercent: 100 });
    gsap.to(curtain, { yPercent: 0, duration: .8, ease: "power4.inOut", onComplete: function () { location.href = a.href; } });
    gsap.fromTo(".curtain img", { opacity: 0, scale: .85 }, { opacity: 1, scale: 1, duration: .5, delay: .35, ease: "power3.out" });
  });
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && curtain) { gsap.set(curtain, { yPercent: 100 }); gsap.set(".curtain img", { opacity: 0 }); }
  });

  /* ------------------------------------------------------------------
     Header behaviour
  ------------------------------------------------------------------ */
  var header = $(".header");
  var lastY = 0;
  function onScroll(y) {
    if (!header) return;
    header.classList.toggle("is-solid", y > 80);
    if (!html.classList.contains("menu-open")) header.classList.toggle("is-hidden", y > lastY && y > 400);
    lastY = y;
  }
  if (lenis) lenis.on("scroll", function (l) { onScroll(l.scroll); });
  else window.addEventListener("scroll", function () { onScroll(window.pageYOffset); }, { passive: true });
  onScroll(window.pageYOffset);

  /* Full-screen menu (tablet / phone) */
  var menu = $(".menu");
  var menuBtn = $(".menu-btn");
  var menuTl = null;
  if (menu) {
    menuTl = gsap.timeline({ paused: true, defaults: { ease: "power4.inOut" } })
      .set(menu, { visibility: "visible" })
      .to(menu, { clipPath: "inset(0 0 0% 0)", duration: .9 })
      .from(".menu__links a span", { yPercent: 110, duration: .9, stagger: .05, ease: "power4.out" }, "-=.45")
      .from(".menu__side > *", { opacity: 0, y: 20, stagger: .08, duration: .6, ease: "power2.out" }, "-=.6");
  }
  function openMenu() { html.classList.add("menu-open"); menuBtn && menuBtn.setAttribute("aria-expanded", "true"); lenis && lenis.stop(); menuTl && menuTl.timeScale(1).play(); }
  function closeMenu() {
    if (!html.classList.contains("menu-open")) return;
    html.classList.remove("menu-open"); menuBtn && menuBtn.setAttribute("aria-expanded", "false"); lenis && lenis.start();
    menuTl && menuTl.timeScale(1.6).reverse();
  }
  if (menuBtn) menuBtn.addEventListener("click", function () { html.classList.contains("menu-open") ? closeMenu() : openMenu(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });

  /* Current page in nav */
  var page = location.pathname.split("/").pop() || "index.html";
  $$("[data-nav]").forEach(function (a) { if (a.getAttribute("href") === page) a.classList.add("is-current"); });

  /* ------------------------------------------------------------------
     Text splitting helpers
  ------------------------------------------------------------------ */
  function splitLines(el) {
    var s = new SplitType(el, { types: "lines", lineClass: "line" });
    s.lines.forEach(function (line) {
      var mask = document.createElement("div");
      mask.className = "line-mask";
      line.parentNode.insertBefore(mask, line);
      mask.appendChild(line);
    });
    return s.lines;
  }

  /* ------------------------------------------------------------------
     Build all scroll animations (after fonts load so lines are right)
  ------------------------------------------------------------------ */
  function setupMotion() {
    var mm = gsap.matchMedia();

    // Intro elements (hero / page hero)
    var intro = gsap.timeline({ paused: true });
    $$("[data-split='intro']").forEach(function (el, i) {
      var lines = splitLines(el);
      intro.from(lines, { yPercent: 115, rotate: 3, duration: 1.3, stagger: .1, ease: "power4.out" }, i * .1);
    });
    intro.from("[data-intro]", { y: 30, opacity: 0, duration: 1, stagger: .1 }, .35);
    if ($(".page-hero__media")) {
      intro.from(".page-hero__media", { clipPath: "inset(30% 8% 0% 8%)", duration: 1.6, ease: "power4.inOut" }, .2)
           .from(".page-hero__media img", { scale: 1.35, duration: 2, ease: "power3.out" }, .2);
    }

    // Headings that reveal line by line on scroll
    $$("[data-split='lines']").forEach(function (el) {
      var lines = splitLines(el);
      gsap.from(lines, { yPercent: 115, duration: 1.2, stagger: .08, ease: "power4.out",
        scrollTrigger: { trigger: el, start: "top 88%" } });
    });

    // Scrubbed statement — words light up as you scroll
    $$("[data-scrub]").forEach(function (el) {
      var s = new SplitType(el, { types: "words" });
      gsap.fromTo(s.words, { opacity: .14 }, { opacity: 1, stagger: .1, ease: "none",
        scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true } });
    });

    // Simple fades
    $$("[data-reveal]").forEach(function (el) {
      gsap.from(el, { y: 50, opacity: 0, duration: 1.2, delay: parseFloat(el.dataset.reveal) || 0,
        scrollTrigger: { trigger: el, start: "top 90%" } });
    });
    $$("[data-stagger]").forEach(function (group) {
      gsap.from(group.children, { y: 50, opacity: 0, duration: 1.1, stagger: .12,
        scrollTrigger: { trigger: group, start: "top 88%" } });
    });

    // Image reveals (curtain wipe + settle)
    $$("[data-img]").forEach(function (box) {
      var img = $("img:not([data-parallax]), video", box);
      var tl = gsap.timeline({ scrollTrigger: { trigger: box, start: "top 85%" } });
      tl.from(box, { clipPath: "inset(100% 0% 0% 0%)", duration: 1.5, ease: "power4.inOut" });
      if (img) tl.from(img, { scale: 1.4, duration: 1.9, ease: "power3.out" }, 0);
    });

    // Parallax
    $$("[data-parallax]").forEach(function (el) {
      var amt = parseFloat(el.dataset.parallax) || 12;
      gsap.fromTo(el, { yPercent: -amt }, { yPercent: amt, ease: "none",
        scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
    });

    // Counters
    $$("[data-count]").forEach(function (el) {
      var target = parseFloat(el.dataset.count);
      var from = parseFloat(el.dataset.from || 0);
      var obj = { v: from };
      el.textContent = from;
      gsap.to(obj, { v: target, duration: 2.2, ease: "power2.out",
        scrollTrigger: { trigger: el, start: "top 90%" },
        onUpdate: function () { el.textContent = Math.round(obj.v); } });
    });

    // Drawing lines (timeline, steps)
    $$("[data-draw]").forEach(function (line) {
      var vertical = line.dataset.draw === "y";
      gsap.to(line, { [vertical ? "scaleY" : "scaleX"]: 1, ease: "none",
        scrollTrigger: { trigger: line.parentElement.parentElement, start: "top 75%", end: vertical ? "bottom 60%" : "top 30%", scrub: true } });
    });

    // Marquee — direction follows scroll
    $$(".marquee__inner").forEach(function (inner) {
      inner.innerHTML += inner.innerHTML;
      var loop = gsap.to(inner, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
      ScrollTrigger.create({ trigger: inner, start: "top bottom", end: "bottom top",
        onUpdate: function (self) { gsap.to(loop, { timeScale: self.direction * (1 + Math.min(Math.abs(self.getVelocity()) / 600, 4)), duration: .4, overwrite: true }); gsap.to(loop, { timeScale: self.direction, duration: 1.2, delay: .4 }); } });
    });

    // Parallax gallery columns (home)
    $$(".pgrid__col").forEach(function (col, i) {
      var speeds = [-6, 10, -14];
      gsap.fromTo(col, { yPercent: 0 }, { yPercent: speeds[i % 3], ease: "none",
        scrollTrigger: { trigger: col.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
    });

    // Footer wordmark
    $$(".footer__word").forEach(function (word) {
      var s = new SplitType(word, { types: "chars" });
      gsap.from(s.chars, { yPercent: 100, duration: 1.3, stagger: .05, ease: "power4.out",
        scrollTrigger: { trigger: word, start: "top 95%" } });
    });

    // Desktop-only heavy scenes
    mm.add("(min-width: 901px)", function () {
      // stacking cards
      var cards = $$(".stack__card");
      cards.forEach(function (card, i) {
        if (i === cards.length - 1) return;
        gsap.fromTo(card, { scale: 1, filter: "brightness(1)" }, { scale: .9 + i * .02, filter: "brightness(.8)", ease: "none",
          scrollTrigger: { trigger: cards[i + 1], start: "top bottom", end: "top 150px", scrub: true } });
      });

      // pinned horizontal facilities
      $$(".hscroll").forEach(function (sec) {
        var track = $(".hscroll__track", sec);
        var dist = function () { return track.scrollWidth - window.innerWidth; };
        var tween = gsap.to(track, { x: function () { return -dist(); }, ease: "none",
          scrollTrigger: { trigger: sec, start: "top top", end: function () { return "+=" + dist(); }, pin: true, scrub: 1, invalidateOnRefresh: true } });
        $$(".hcard__img img", sec).forEach(function (img) {
          gsap.to(img, { scale: 1, ease: "none",
            scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
        });
      });

      // expanding reel
      $$(".reel").forEach(function (reel) {
        gsap.timeline({ scrollTrigger: { trigger: reel, start: "top top", end: "+=100%", pin: true, scrub: 1 } })
          .to($(".reel__frame", reel), { clipPath: "inset(0% 0% round 0px)", ease: "none" })
          .from($(".reel__content", reel), { scale: .8, opacity: .4, ease: "none" }, 0);
      });
    });
    mm.add("(max-width: 900px)", function () {
      $$(".reel").forEach(function (reel) {
        gsap.to($(".reel__frame", reel), { clipPath: "inset(0% 0% round 0px)", ease: "none",
          scrollTrigger: { trigger: reel, start: "top 80%", end: "top 10%", scrub: true } });
      });
    });

    return intro;
  }

  /* ------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------ */
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  var intro;
  fontsReady.then(function () {
    intro = reduced ? null : setupMotion();
    return pageEnter();
  }).then(function () {
    if (intro) intro.play();
    ScrollTrigger.refresh();
  });
  window.addEventListener("load", function () { ScrollTrigger.refresh(); });

  bindBasics();

  /* ------------------------------------------------------------------
     Things that work with or without GSAP
  ------------------------------------------------------------------ */
  function bindBasics() {
    // back to top
    $$("[data-top]").forEach(function (b) { b.addEventListener("click", function (e) { e.preventDefault(); typeof scrollTo === "function" ? scrollTo(0) : window.scrollTo(0, 0); }); });

    // background videos play only on screen
    $$("video[data-autoplay]").forEach(function (v) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) v.play().catch(function () {}); else v.pause(); });
      }).observe(v);
    });

    // accordion
    $$(".acc__btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var item = btn.parentElement, panel = btn.nextElementSibling;
        var open = !item.classList.contains("is-open");
        $$(".acc__item.is-open", item.parentElement).forEach(function (o) {
          if (o === item) return;
          o.classList.remove("is-open"); o.firstElementChild.setAttribute("aria-expanded", "false");
          window.gsap ? gsap.to(o.lastElementChild, { height: 0, duration: .6, ease: "power3.inOut" }) : (o.lastElementChild.style.height = 0);
        });
        item.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", open);
        if (window.gsap) gsap.to(panel, { height: open ? "auto" : 0, duration: .7, ease: "power3.inOut", onComplete: function () { window.ScrollTrigger && ScrollTrigger.refresh(); } });
        else panel.style.height = open ? "auto" : 0;
      });
    });

    // gallery filters
    var filters = $(".filters");
    if (filters) filters.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      $$("button", filters).forEach(function (x) { x.classList.toggle("is-active", x === b); });
      var cat = b.dataset.filter;
      var items = $$(".masonry__item");
      items.forEach(function (it) { it.classList.toggle("is-hidden", !(cat === "all" || it.dataset.category === cat)); });
      if (window.gsap) {
        gsap.fromTo(items.filter(function (i) { return !i.classList.contains("is-hidden"); }), { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .8, stagger: .04, ease: "power3.out" });
        ScrollTrigger.refresh();
      }
    });

    // lightbox
    var lb = $(".lightbox");
    if (lb) {
      var media = $(".lightbox__media", lb), cap = $(".lightbox__cap", lb), idx = 0;
      var list = function () { return $$("[data-lightbox]").filter(function (x) { return !x.classList.contains("is-hidden"); }); };
      var show = function (i) {
        var l = list(); if (!l.length) return;
        idx = (i + l.length) % l.length;
        var it = l[idx];
        media.innerHTML = "";
        var img = new Image(); img.src = it.getAttribute("href"); img.alt = it.dataset.caption || "";
        media.appendChild(img);
        cap.textContent = it.dataset.caption || "";
        if (window.gsap) gsap.fromTo(img, { opacity: 0, scale: .96 }, { opacity: 1, scale: 1, duration: .6, ease: "power3.out" });
      };
      var open = function () {
        lenis && lenis.stop();
        lb.style.visibility = "visible";
        window.gsap ? gsap.to(lb, { opacity: 1, duration: .4 }) : (lb.style.opacity = 1);
      };
      var close = function () {
        lenis && lenis.start();
        var done = function () { lb.style.visibility = "hidden"; media.innerHTML = ""; };
        window.gsap ? gsap.to(lb, { opacity: 0, duration: .35, onComplete: done }) : (lb.style.opacity = 0, done());
      };
      $$("[data-lightbox]").forEach(function (a) {
        a.addEventListener("click", function (e) { e.preventDefault(); lb.classList.remove("is-video"); show(list().indexOf(a)); open(); });
      });
      $$("[data-video]").forEach(function (a) {
        a.addEventListener("click", function (e) {
          e.preventDefault(); lb.classList.add("is-video");
          media.innerHTML = '<video controls autoplay playsinline poster="video/poster.jpg"><source src="' + a.dataset.video + '" type="video/mp4"></video>';
          cap.textContent = "Pragathi Composite High School — campus film";
          open();
        });
      });
      $(".lb-close", lb).addEventListener("click", close);
      $(".lb-prev", lb).addEventListener("click", function () { show(idx - 1); });
      $(".lb-next", lb).addEventListener("click", function () { show(idx + 1); });
      lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
      document.addEventListener("keydown", function (e) {
        if (lb.style.visibility !== "visible") return;
        if (e.key === "Escape") close();
        if (lb.classList.contains("is-video")) return;
        if (e.key === "ArrowLeft") show(idx - 1);
        if (e.key === "ArrowRight") show(idx + 1);
      });
    }

    // open / closed (IST)
    var st = $("[data-open-status]");
    if (st) {
      var upd = function () {
        var now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
        var m = now.getHours() * 60 + now.getMinutes();
        var open = now.getDay() !== 0 && m >= 540 && m < 930;
        st.textContent = open ? "Open now" : "Closed now";
        st.className = "status " + (open ? "status--open" : "status--closed");
      };
      upd(); setInterval(upd, 60000);
    }

    // forms → mail app (static site, no server)
    $$("select").forEach(function (s) { s.addEventListener("change", function () { s.classList.toggle("has-value", !!s.value); }); });
    $$("form[data-mail-form]").forEach(function (form) {
      form.setAttribute("novalidate", "");
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var ok = true;
        $$("[required]", form).forEach(function (f) {
          var valid = f.checkValidity() && f.value.trim() !== "";
          f.closest(".field").classList.toggle("has-error", !valid);
          if (!valid) ok = false;
        });
        if (!ok) { var first = $(".has-error input, .has-error select, .has-error textarea", form); first && first.focus(); return; }
        var lines = [];
        $$("input, select, textarea", form).forEach(function (f) {
          if (!f.value.trim()) return;
          var label = $("label[for='" + f.id + "']", form);
          lines.push((label ? label.textContent.replace("*", "").trim() : f.name) + ": " + f.value.trim());
        });
        var subject = form.dataset.subject || "Website enquiry";
        var who = $("[name='student'], [name='name']", form);
        if (who && who.value.trim()) subject += " - " + who.value.trim();
        location.href = "mailto:" + SCHOOL_EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines.join("\n"));
        var okEl = $(".form__ok", form); okEl && okEl.classList.add("is-visible");
        form.reset();
        $$("select", form).forEach(function (s) { s.classList.remove("has-value"); });
      });
      $$("input, select, textarea", form).forEach(function (f) {
        f.addEventListener("input", function () { f.closest(".field").classList.remove("has-error"); });
      });
    });
  }
})();
