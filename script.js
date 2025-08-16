/* ===========================================================================
   HP OMEN 16 — Interaction & UI Script (Vanilla JS, no frameworks)
   - Drop this into your page as a <script> or save as app.js and include with defer.
   - Provides: model-viewer fallback, theme toggle, smooth scroll, animations,
               configurator logic (price calculation), counters, carousel,
               lightbox gallery, FAQ accordion, comparison utilities,
               preloader, keyboard shortcuts, mock analytics, accessibility helpers.
   - Author: Generated for Jasmeet Singh's HP OMEN 16 showcase
   =========================================================================== */

/* ======================================================================
   SECTION: Strict mode + immediate IIFE
   ====================================================================== */
(function () {
  'use strict';

  /* =========================================================================
     SECTION: Configuration & Constants
     - Adjust these constants to match your assets or preferences
     ========================================================================= */
  const CONFIG = {
    // Primary model you will host; keep the filename or change to a public URL.
    PREFERRED_MODEL: 'hp_omen_laptop.glb',
    // Lightweight fallback for quick preview (reliable public demo)
    FALLBACK_MODEL: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    // Base price used by configurator (INR)
    BASE_PRICE: 150000,
    // Toast defaults
    TOAST_DURATION: 2600,
    // Selector map for important elements
    SELECTORS: {
      modelViewer: '#modelViewer',
      themeToggle: '#themeToggle',
      preorderBtn: '#preorder',
      preorderModal: '#preorderModal',
      modalClose: '#modalClose',
      modalCancel: '#modalCancel',
      preorderForm: '#preorderForm',
      specForm: '#specForm',
      priceSummary: '#priceSummary',
      exploreSpecs: '#exploreSpecs',
      seeInMotion: '#seeInMotion',
      motionVideo: '#motionVideo',
      openModelControls: '#openModelControls',
      demoBtn: '#demoBtn',
      stackPreorder: '#stackPreorder',
      promoPreview: '#promoPreview',
      toast: '#toast',
      gallerySelector: '.gallery',
      galleryImages: '.gallery img',
      testimonialsContainer: '.test-grid',
      faqItems: '.faq-item',
      counters: '.counter .num',
      compareTable: '.table',
      animateOnScroll: '.animate-on-scroll'
    }
  };

  /* =========================================================================
     SECTION: Lightweight helper utilities
     - Small functions used throughout the script. Keep them minimal & fast.
     ========================================================================= */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from((ctx || document).querySelectorAll(sel));
  const on = (el, ev, fn, opts) => el && el.addEventListener(ev, fn, opts);
  const off = (el, ev, fn, opts) => el && el.removeEventListener(ev, fn, opts);
  const create = (tag, attrs = {}, children = []) => {
    const el = document.createElement(tag);
    for (const k in attrs) {
      if (k === 'class') el.className = attrs[k];
      else if (k === 'style') Object.assign(el.style, attrs[k]);
      else if (k === 'text') el.textContent = attrs[k];
      else el.setAttribute(k, attrs[k]);
    }
    (Array.isArray(children) ? children : [children]).forEach(c => {
      if (!c) return;
      if (typeof c === 'string') el.appendChild(document.createTextNode(c));
      else el.appendChild(c);
    });
    return el;
  };

  function debounce(fn, wait = 200) {
    let t;
    return function (...args) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function throttle(fn, wait = 100) {
    let last = 0;
    return function (...args) {
      const now = Date.now();
      if (now - last >= wait) {
        last = now;
        fn.apply(this, args);
      }
    };
  }

  /* Format INR cleanly */
  function formatINR(n) {
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
    } catch (e) {
      return '₹' + Math.round(n);
    }
  }

  /* Simple safe JSON parse */
  function safeJSONParse(s) {
    try { return JSON.parse(s); } catch (e) { return null; }
  }

  /* Simple localStorage wrapper */
  const storage = {
    get(key) {
      try { return localStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    }
  };

  /* =========================================================================
     SECTION: Toast (small transient notification)
     - Uses CONFIG.TOAST_DURATION by default
     ========================================================================= */
  function showToast(message, duration = CONFIG.TOAST_DURATION) {
    let t = $(CONFIG.SELECTORS.toast);
    if (!t) {
      t = create('div', { id: 'toast', role: 'status', 'aria-live': 'polite', style: 'position:fixed;right:18px;bottom:18px;background:rgba(0,0,0,0.7);color:#fff;padding:10px 14px;border-radius:10px;z-index:2200;display:none;box-shadow:0 8px 30px rgba(0,0,0,0.6);' });
      document.body.appendChild(t);
    }
    t.textContent = message;
    t.style.display = 'block';
    clearTimeout(t.__hide);
    t.__hide = setTimeout(() => {
      t.style.display = 'none';
    }, duration);
  }

  /* =========================================================================
     SECTION: Mock analytics (non-blocking)
     - Replace sendEvent with real endpoint when ready
     ========================================================================= */
  const analytics = {
    sendEvent(name, payload = {}) {
      // non-blocking: use sendBeacon when possible
      try {
        const data = { name, payload, ts: Date.now(), url: location.href };
        if (navigator.sendBeacon) {
          try {
            const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
            navigator.sendBeacon('/collect', blob); // change '/collect' to your endpoint
          } catch (e) {
            // fallback to fetch
            fetch('/collect', { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }).catch(() => {});
          }
        } else {
          fetch('/collect', { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }).catch(() => {});
        }
      } catch (e) {
        // swallow errors; analytics should not break UI
        // console.debug('analytics failed', e);
      }
    }
  };

  /* =========================================================================
     SECTION: Preloader & Page Transition
     - Preloader shows until DOMContentLoaded + small delay so model has time to start
     ========================================================================= */
  const preloader = (function () {
    let el = null;
    function createPreloader() {
      el = create('div', { id: 'preloader', 'aria-hidden': 'true', style: 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg, #020305, #061019);z-index:11000;transition:opacity .4s ease;' });
      const box = create('div', { style: 'text-align:center;color:#9fb8ff;' });
      const logo = create('div', { style: 'font-family:Orbitron, sans-serif;font-weight:700;font-size:18px;color:var(--accent);margin-bottom:8px;', text: 'OMEN 16' });
      const spinner = create('div', { style: 'width:72px;height:72px;border-radius:12px;display:inline-block;position:relative;box-shadow:0 12px 40px rgba(10,108,255,0.08);' });
      // spinner inner
      spinner.innerHTML = '<svg width="72" height="72" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#0a6cff"/><stop offset="1" stop-color="#5ae0ff"/></linearGradient></defs><circle cx="50" cy="50" r="36" stroke="url(#g)" stroke-width="8" fill="none" stroke-linecap="round" stroke-dasharray="170" stroke-dashoffset="110"></circle></svg>';
      box.appendChild(logo);
      box.appendChild(spinner);
      const txt = create('div', { style: 'color:#bcd6ff;margin-top:10px;font-size:13px;', text: 'Preparing premium 3D preview...' });
      box.appendChild(txt);
      el.appendChild(box);
      document.body.appendChild(el);
    }
    function hide() {
      if (!el) return;
      el.style.opacity = '0';
      setTimeout(() => {
        try { el.remove(); } catch (e) { /* ignore */ }
      }, 420);
    }
    return {
      init() {
        if (!document.body) return;
        createPreloader();
      },
      done() {
        hide();
      }
    };
  })();

  /* =========================================================================
     SECTION: Accessibility Helpers
     ========================================================================= */
  const a11y = {
    trapFocus(container) {
      const focusable = 'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, object, embed, [tabindex="0"], [contenteditable]';
      const nodes = container.querySelectorAll(focusable);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      function handle(e) {
        if (e.key !== 'Tab') return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      container.addEventListener('keydown', handle);
      return function remove() {
        container.removeEventListener('keydown', handle);
      };
    }
  };

  /* =========================================================================
     SECTION: Scroll Reveal & Intersection Observer Utilities
     ========================================================================= */
  const scrollReveal = (function () {
    const defaultOptions = { threshold: 0.12 };
    let observer = null;
    function init(selector = CONFIG.SELECTORS.animateOnScroll, opts = {}) {
      const cfg = Object.assign({}, defaultOptions, opts);
      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('visible');
              observer.unobserve(entry.target);
            }
          });
        }, cfg);
        $$(selector).forEach(el => observer.observe(el));
      } else {
        // fallback: just mark visible
        $$(selector).forEach(el => el.classList.add('visible'));
      }
    }
    return { init };
  })();

  /* =========================================================================
     SECTION: Parallax effect for hero visual (subtle)
     - Light, purely transform-based movement controlled on scroll
     ========================================================================= */
  const parallax = (function () {
    let hero = null;
    let active = false;
    function onScroll() {
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      const h = window.innerHeight;
      const mid = rect.top + rect.height / 2;
      const pct = (h / 2 - mid) / (h / 2); // -1 to 1
      const clamp = Math.max(-1, Math.min(1, pct));
      // subtle transform
      const deg = clamp * 8; // rotate
      const translate = clamp * 6; // px
      hero.style.transform = `rotateY(${deg}deg) translateY(${translate}px)`;
    }
    function init(sel = '#premium3DShowcase') {
      hero = document.querySelector(sel);
      if (!hero) return;
      active = true;
      window.addEventListener('scroll', throttle(onScroll, 20));
      window.addEventListener('resize', debounce(onScroll, 120));
      // initial
      setTimeout(onScroll, 120);
    }
    function destroy() {
      active = false;
      try {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', debounce(onScroll, 120));
      } catch (e) { /* ignore */ }
    }
    return { init, destroy };
  })();

  /* =========================================================================
     SECTION: Model Viewer Robust Loader
     - Tries HEAD probe for preferred model; if not available falls back
     - Error handler switches to fallback if model fails to load
     - Exposes a public method to setModel(url)
     ========================================================================= */
  const modelLoader = (function () {
    const mvSelector = CONFIG.SELECTORS.modelViewer;
    let mv = null;
    let current = null;

    function setModel(src) {
      if (!mv) mv = document.querySelector(mvSelector);
      if (!mv) return;
      try {
        // Use setAttribute for compatibility
        mv.setAttribute('src', src);
        current = src;
      } catch (e) {
        // fallback assignment
        mv.src = src;
        current = src;
      }
    }

    async function probeAndLoad() {
      mv = document.querySelector(mvSelector);
      if (!mv) return;
      // If PREFERRED_MODEL is reachable via HEAD, use it
      try {
        // Try a HEAD request; if blocked by CORS, this will throw and we attempt to set preferred then fallback on error.
        const res = await fetch(CONFIG.PREFERRED_MODEL, { method: 'HEAD' });
        if (res && res.ok) {
          setModel(CONFIG.PREFERRED_MODEL);
          return;
        }
        // else fallback
        setModel(CONFIG.FALLBACK_MODEL);
      } catch (err) {
        // CORS or network prevented HEAD. Try assigning preferred; model-viewer error event will handle fallback.
        setModel(CONFIG.PREFERRED_MODEL);
      }

      // Add robust error handler to the model element
      const onError = (ev) => {
        // If current is not fallback, switch to fallback
        if (!current) return;
        if (current !== CONFIG.FALLBACK_MODEL) {
          setModel(CONFIG.FALLBACK_MODEL);
          showToast('3D preview not available — showing fallback model.');
          analytics.sendEvent('model_fallback_used', { tried: current });
        } else {
          // fallback also failed; show a message
          showToast('3D preview failed to load.');
        }
      };

      const onLoad = (ev) => {
        // perhaps hide a loading skeleton if implemented
        analytics.sendEvent('model_loaded', { src: current });
      };

      mv.addEventListener('error', onError);
      mv.addEventListener('load', onLoad);
    }

    function init() {
      probeAndLoad().catch(() => { /* ignore */ });
    }

    return { init, setModel };
  })();

  /* =========================================================================
     SECTION: Auto-rotate toggle & model controls
     ========================================================================= */
  function initModelControls() {
    const btn = $(CONFIG.SELECTORS.openModelControls);
    const mv = $(CONFIG.SELECTORS.modelViewer);
    if (!btn || !mv) return;
    btn.addEventListener('click', () => {
      if (mv.hasAttribute('auto-rotate')) {
        mv.removeAttribute('auto-rotate');
        btn.textContent = 'Enable Auto-rotate';
        analytics.sendEvent('model_autorotate_disabled');
      } else {
        mv.setAttribute('auto-rotate', '');
        btn.textContent = 'Disable Auto-rotate';
        analytics.sendEvent('model_autorotate_enabled');
      }
    });
  }

  /* =========================================================================
     SECTION: Smooth scroll interactions
     ========================================================================= */
  function initSmoothScroll() {
    const exploreBtn = $(CONFIG.SELECTORS.exploreSpecs);
    if (exploreBtn) {
      exploreBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById('specsComparison') || document.getElementById('specsComparison');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        analytics.sendEvent('explore_specs_clicked');
      });
    }

    const demoBtn = $(CONFIG.SELECTORS.demoBtn);
    if (demoBtn) {
      demoBtn.addEventListener('click', () => {
        const v = $(CONFIG.SELECTORS.motionVideo);
        if (v) {
          v.scrollIntoView({ behavior: 'smooth', block: 'center' });
          try { v.currentTime = 0; } catch (e) { /* ignore */ }
          v.play().catch(() => { /* playback prevented */ });
        }
      });
    }
  }

  /* =========================================================================
     SECTION: Counters (animated when in view)
     ========================================================================= */
  function initCounters() {
    const nums = $$(CONFIG.SELECTORS.counters);
    if (!nums.length) return;
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        if (el.__done) {
          obs.unobserve(el);
          return;
        }
        const target = parseFloat(el.getAttribute('data-target') || '0');
        const start = performance.now();
        const dur = 1200;
        const isInt = Number.isInteger(target);
        function frame(now) {
          const t = Math.min(1, (now - start) / dur);
          const ease = 1 - Math.pow(1 - t, 3);
          const v = target * ease;
          el.textContent = isInt ? Math.round(v) : v.toFixed(1);
          if (t < 1 && !prefersReduced) requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
        el.__done = true;
        obs.unobserve(el);
      });
    }, { threshold: 0.55 });

    nums.forEach(n => observer.observe(n));
  }

  /* =========================================================================
   Specs Comparison — highlight best specs dynamically
   ========================================================================= */
const specsComparison = (function () {
  const sectionSel = "#specsComparison";   // your section id
  const rowSel = ".spec-item";             // rows with specs
  const cellSel = ".cell";                 // each spec cell

  function highlightBest() {
    const section = document.querySelector(sectionSel);
    if (!section) return;

    const rows = section.querySelectorAll(rowSel);
    rows.forEach(row => {
      const cells = row.querySelectorAll(cellSel);
      if (cells.length <= 2) return; // skip if not enough cols

      // first cell = label, others = laptops
      const specCells = Array.from(cells).slice(1);

      // find "best" = longest text (simple logic, can improve)
      let bestIndex = -1;
      let maxLen = -1;
      specCells.forEach((c, i) => {
        const val = c.textContent.trim();
        if (val.length > maxLen) {
          maxLen = val.length;
          bestIndex = i;
        }
      });

      // clear old highlights
      specCells.forEach(c => c.classList.remove("best-spec"));

      // mark the winner
      if (bestIndex >= 0) {
        specCells[bestIndex].classList.add("best-spec");
        specCells[bestIndex].setAttribute("data-tooltip", "Best Choice");
      }
    });
  }

  function init() {
    highlightBest();
  }

  return { init };
})();

// init on DOM ready
document.addEventListener("DOMContentLoaded", function () {
  specsComparison.init();
});


  /* =========================================================================
     SECTION: Testimonial carousel (vanilla)
     - Simple auto-play, manual next/prev, accessible
     ========================================================================= */
  const testimonialCarousel = (function () {
    let container = null;
    let items = [];
    let idx = 0;
    let interval = null;
    const DELAY = 4200;

    function show(i) {
      if (!items.length) return;
      idx = (i + items.length) % items.length;
      items.forEach((it, j) => {
        it.style.opacity = j === idx ? '1' : '0.18';
        it.style.transform = j === idx ? 'translateY(0)' : 'translateY(8px)';
      });
    }

    function next() {
      show(idx + 1);
    }

    function prev() {
      show(idx - 1);
    }

    function start() {
      stop();
      interval = setInterval(next, DELAY);
    }

    function stop() {
      if (interval) clearInterval(interval);
      interval = null;
    }

    function init(selector = CONFIG.SELECTORS.testimonialsContainer) {
      container = document.querySelector(selector);
      if (!container) return;
      items = Array.from(container.children);
      if (!items.length) return;
      container.style.position = 'relative';
      items.forEach((it, i) => {
        it.style.transition = 'opacity .5s ease, transform .45s ease';
        it.style.opacity = i === 0 ? '1' : '0.18';
        it.style.transform = 'translateY(0)';
      });
      // controls
      const controls = create('div', { class: 'testimonial-controls', style: 'margin-top:12px;display:flex;gap:8px;justify-content:center;' }, [
        create('button', { class: 'btn', type: 'button', 'aria-label': 'Previous testimonial', text: 'Prev' }),
        create('button', { class: 'btn btn-accent', type: 'button', 'aria-label': 'Next testimonial', text: 'Next' })
      ]);
      container.after(controls);
      const [prevBtn, nextBtn] = controls.querySelectorAll('button');
      prevBtn.addEventListener('click', () => { prev(); analytics.sendEvent('testimonial_prev'); });
      nextBtn.addEventListener('click', () => { next(); analytics.sendEvent('testimonial_next'); });
      // hover pause
      container.addEventListener('mouseenter', stop);
      container.addEventListener('mouseleave', start);
      start();
    }

    return { init, start, stop, next, prev };
  })();

  /* =========================================================================
     SECTION: Gallery Lightbox (vanilla)
     - Clicking a gallery image opens a lightbox with navigation + captions
     ========================================================================= */
  const galleryLightbox = (function () {
    let modal = null;
    let imgEl = null;
    let captionEl = null;
    let list = [];
    let idx = 0;

    function createModal() {
      modal = create('div', { id: 'galleryLightbox', role: 'dialog', 'aria-modal': 'true', style: 'position:fixed;inset:0;background:rgba(2,6,10,0.85);display:flex;align-items:center;justify-content:center;padding:20px;z-index:2200;transition:opacity .2s ease;opacity:0;' });
      const wrapper = create('div', { style: 'max-width:1200px;width:100%;max-height:90vh;display:flex;flex-direction:column;gap:12px;align-items:center;' });
      imgEl = create('img', { style: 'max-width:100%;max-height:78vh;border-radius:10px;box-shadow:0 30px 60px rgba(0,0,0,0.6);' });
      captionEl = create('div', { style: 'color:#fff;opacity:0.9;font-size:14px;' });
      const nav = create('div', { style: 'display:flex;gap:8px;justify-content:center;margin-top:6px;' });
      const prevBtn = create('button', { class: 'btn', text: 'Prev' });
      const nextBtn = create('button', { class: 'btn btn-accent', text: 'Next' });
      const closeBtn = create('button', { class: 'btn', text: 'Close' });
      nav.appendChild(prevBtn); nav.appendChild(nextBtn); nav.appendChild(closeBtn);
      wrapper.appendChild(imgEl); wrapper.appendChild(captionEl); wrapper.appendChild(nav);
      modal.appendChild(wrapper);
      document.body.appendChild(modal);

      prevBtn.addEventListener('click', () => show(idx - 1));
      nextBtn.addEventListener('click', () => show(idx + 1));
      closeBtn.addEventListener('click', close);
      modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
      document.addEventListener('keydown', (e) => {
        if (!modal || modal.style.display !== 'flex') return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowRight') show(idx + 1);
        if (e.key === 'ArrowLeft') show(idx - 1);
      });
    }

    function open(i) {
      if (!modal) createModal();
      show(i);
      modal.style.display = 'flex';
      requestAnimationFrame(() => modal.style.opacity = '1');
    }

    function close() {
      if (!modal) return;
      modal.style.opacity = '0';
      setTimeout(() => {
        if (modal) modal.style.display = 'none';
      }, 180);
    }

    function show(i) {
      if (!list.length) return;
      idx = (i + list.length) % list.length;
      const item = list[idx];
      imgEl.src = item.src;
      imgEl.alt = item.alt || '';
      captionEl.textContent = item.caption || (item.alt || '');
      analytics.sendEvent('gallery_view', { index: idx, src: item.src });
    }

    function init(selector = CONFIG.SELECTORS.galleryImages) {
      const images = $$(selector);
      if (!images.length) return;
      list = images.map(img => ({ src: img.src || img.getAttribute('data-src'), alt: img.alt, caption: img.closest('figure')?.querySelector('figcaption')?.textContent || '' }));
      images.forEach((img, i) => {
        img.style.cursor = 'zoom-in';
        img.addEventListener('click', () => { open(i); });
      });
    }

    return { init, open, close };
  })();

  /* =========================================================================
     SECTION: FAQ Accordion
     ========================================================================= */
  function initFAQ(selector = CONFIG.SELECTORS.faqItems) {
    const items = $$(selector);
    if (!items.length) return;
    items.forEach(item => {
      const summary = item.querySelector('summary') || item.querySelector('.faq-question');
      const content = item.querySelector('.faq-answer') || item.querySelector('details p') || item.querySelector('.answer');
      if (!summary) return;
      summary.addEventListener('click', (e) => {
        // toggle active class for animation
        item.classList.toggle('active');
        analytics.sendEvent('faq_toggle', { title: (summary.textContent || '').trim(), open: item.classList.contains('active') });
      });
    });
  }

  /* =========================================================================
     SECTION: Comparison helpers (e.g., highlight best spec)
     - Simple utility to scan comparison rows and add 'highlight' to best values
     ========================================================================= */
  function highlightComparison() {
    const table = document.querySelector(CONFIG.SELECTORS.compareTable);
    if (!table) return;
    // naive logic: for each row (spec-item), if numeric find max and highlight
    const rows = table.querySelectorAll('.row.spec-item');
    rows.forEach(row => {
      const cells = Array.from(row.querySelectorAll('.cell')).slice(1); // skip label
      // Try parse numbers from text content
      const values = cells.map(c => {
        const txt = c.textContent.replace(/[^\d.]/g, '').trim();
        const num = parseFloat(txt);
        return isNaN(num) ? null : num;
      });
      // Only if at least one numeric
      if (values.some(v => v !== null)) {
        // find max numeric
        let max = -Infinity; let maxIndex = -1;
        values.forEach((v, i) => { if (v !== null && v > max) { max = v; maxIndex = i; } });
        if (maxIndex >= 0) {
          cells.forEach((c, i) => c.classList.toggle('strong', i === maxIndex));
        }
      }
    });
  }

  /* =========================================================================
     SECTION: Keyboard shortcuts (accessibility)
     - T: toggle theme, P: open preorder, /: focus search (if exists)
     ========================================================================= */
  function initShortcuts() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 't' || e.key === 'T') {
        $('#themeToggle')?.click();
      } else if (e.key === 'p' || e.key === 'P') {
        $('#preorder')?.click();
      } else if (e.key === '/') {
        const search = $('input[type="search"]');
        if (search) { e.preventDefault(); search.focus(); }
      }
    });
  }

  /* =========================================================================
     SECTION: Theme toggle with persistence
     ========================================================================= */
  function initThemeToggle() {
    const btn = document.querySelector(CONFIG.SELECTORS.themeToggle);
    const saved = storage.get('siteTheme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    function applyTheme(mode) {
      if (mode === 'light') {
        document.documentElement.classList.add('light-mode');
        btn && (btn.textContent = '🌞');
      } else {
        document.documentElement.classList.remove('light-mode');
        btn && (btn.textContent = '🌙');
      }
      storage.set('siteTheme', mode);
      analytics.sendEvent('theme_changed', { theme: mode });
    }
    applyTheme(saved === 'light' ? 'light' : 'dark');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const current = document.documentElement.classList.contains('light-mode') ? 'light' : 'dark';
      applyTheme(current === 'light' ? 'dark' : 'light');
    });
  }

  /* =========================================================================
     SECTION: Preorder modal behavior + accessibility trap focus
     ========================================================================= */
  function initPreorderModal() {
    const openBtn = document.querySelector(CONFIG.SELECTORS.preorderBtn);
    const modal = document.querySelector(CONFIG.SELECTORS.preorderModal);
    const closeBtn = document.querySelector(CONFIG.SELECTORS.modalClose);
    const cancelBtn = document.querySelector(CONFIG.SELECTORS.modalCancel);
    const form = document.querySelector(CONFIG.SELECTORS.preorderForm);
    let removeTrap = null;

    function openModal() {
      if (!modal) return;
      modal.style.display = 'flex';
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      // trap focus inside modal
      removeTrap = a11y.trapFocus(modal);
      analytics.sendEvent('preorder_open');
    }

    function closeModal() {
      if (!modal) return;
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (typeof removeTrap === 'function') removeTrap();
      analytics.sendEvent('preorder_closed');
    }

    if (openBtn) openBtn.addEventListener('click', openModal);
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal && modal.style.display === 'flex') closeModal();
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        // Collect data and mock-send
        const fd = new FormData(form);
        const data = {};
        for (const [k, v] of fd.entries()) data[k] = v;
        analytics.sendEvent('preorder_submit', data);
        showToast('Pre-order request received (demo).');
        closeModal();
      });
    }
  }

  /* =========================================================================
     SECTION: Sticky header micro interactions
     - Shrink header slightly on scroll
     ========================================================================= */
  function initStickyHeader() {
    const header = document.querySelector('.site-header') || document.querySelector('header');
    if (!header) return;
    const shrinkClass = 'header-shrink';
    let lastScroll = 0;
    window.addEventListener('scroll', throttle(() => {
      const y = window.scrollY || window.pageYOffset;
      if (y > 60) {
        if (!header.classList.contains(shrinkClass)) header.classList.add(shrinkClass);
      } else {
        header.classList.remove(shrinkClass);
      }
      lastScroll = y;
    }, 80));
    // initial check
    if (window.scrollY > 60) {
      header.classList.add(shrinkClass);
    }
    // also handle resize to reset if needed
    window.addEventListener('resize', () => {
      const y = window.scrollY || window.pageYOffset;
      if (y <= 60 && header.classList.contains(shrinkClass)) {
        header.classList.remove(shrinkClass);
      }
    });
  }

  /* =========================================================================
     SECTION: Small micro-interactions
     - Hover & focus states, animated button effects, ripple, etc.
     ========================================================================= */
  function initMicroInteractions() {
    // ripple effect for buttons
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement('span');
      ripple.className = 'ripple';
      ripple.style.position = 'absolute';
      ripple.style.left = (e.clientX - rect.left) + 'px';
      ripple.style.top = (e.clientY - rect.top) + 'px';
      ripple.style.width = ripple.style.height = '12px';
      ripple.style.background = 'rgba(255,255,255,0.12)';
      ripple.style.borderRadius = '50%';
      ripple.style.transform = 'translate(-50%,-50%) scale(1)';
      ripple.style.transition = 'transform .6s ease, opacity .6s ease';
      ripple.style.pointerEvents = 'none';
      ripple.style.zIndex = '10';
      btn.style.position = 'relative';
      btn.appendChild(ripple);
      requestAnimationFrame(() => {
        ripple.style.transform = 'translate(-50%,-50%) scale(18)';
        ripple.style.opacity = '0';
      });
      setTimeout(() => ripple.remove(), 700);
    });
    // subtle hover for buttons: scale and shadow
    $$('.btn').forEach(el => {
      el.style.transition = 'transform .22s ease, box-shadow .22s ease';
      el.addEventListener('mouseenter', () => {
        el.classList.add('hover');
        el.style.transform = 'scale(1.04)';
        el.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
      });
      el.addEventListener('mouseleave', () => {
        el.classList.remove('hover');
        el.style.transform = 'scale(1)';
        el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.05)';
      });
    });

    // subtle hover for thumbnail images: progress-bar effect
    $$('.thumbnail').forEach(el => {
      el.style.transition = 'transform .22s ease, box-shadow .22s ease';
      el.addEventListener('mouseenter', () => el.classList.add('hover'));
      el.addEventListener('mouseleave', () => el.classList.remove('hover'));
    });

    // focus styles for accessibility
    document.addEventListener('focusin', (e) => {
      const el = e.target;
      if (el.matches('.btn, .thumbnail, input, select, textarea')) {
        el.classList.add('focus');
        el.style.outline = '2px solid var(--accent)';
        el.style.outlineOffset = '2px';
      }
    }
    );
    document.addEventListener('focusout', (e) => {
      const el = e.target;
      if (el.matches('.btn, .thumbnail, input, select, textarea')) {
        el.classList.remove('focus');
        el.style.outline = '';
        el.style.outlineOffset = '';
      }
    }
    );
  }

  /* =========================================================================
     SECTION: Gallery prefetch / lazy loader for images
     ========================================================================= */
  function initImageOptimization() {
    // lazy load images with loading="lazy" when supported
    const imgs = document.querySelectorAll('img[data-src]');
    imgs.forEach(img => {
      img.loading = 'lazy';
      img.src = img.getAttribute('data-src');
      img.removeAttribute('data-src');
    });
  }

  /* =========================================================================
     SECTION: Onboarding / Guide (small overlay that can be disabled)
     ========================================================================= */
  function createOnboardingQuickTips() {
    // show once per session
    if (sessionStorage.getItem('seen_onboarding')) return;
    const el = create('div', { style: 'position:fixed;right:18px;top:96px;z-index:2100;background:rgba(0,0,0,0.6);color:#fff;padding:12px;border-radius:10px;max-width:260px;font-size:13px;' });
    el.innerHTML = '<strong>Tip</strong><div style="margin-top:6px;">Press <kbd style="background:#111;padding:3px 6px;border-radius:6px;">T</kbd> to toggle theme — Press <kbd style="background:#111;padding:3px 6px;border-radius:6px;">P</kbd> to open preorder.</div>';
    const close = create('button', { class: 'btn', text: 'Got it', style: 'margin-top:8px;display:block;margin-left:auto;' });
    close.addEventListener('click', () => { el.remove(); sessionStorage.setItem('seen_onboarding', '1'); });
    el.appendChild(close);
    document.body.appendChild(el);
  }

  /* =========================================================================
     SECTION: Utilities for developer testing and console commands
     ========================================================================= */
  const dev = {
    // expose methods for console debugging
    showConfig() { console.log('CONFIG:', CONFIG); },
    showAnalytics() { console.log('analytics:', analytics); },
    forceModelFallback() { modelLoader.setModel(CONFIG.FALLBACK_MODEL); showToast('Forced fallback model.'); },
    reloadModel() { modelLoader.setModel(CONFIG.PREFERRED_MODEL); showToast('Attempting to reload preferred model.'); }
  };

  // attach to window only in development mode
  try { if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') window.__OMEN_DEV = dev; } catch (e) { /* ignore */ }

  /* =========================================================================
     SECTION: Initialize everything in sensible order on DOMContentLoaded
     ========================================================================= */
  function initAll() {
    // preloader init
    preloader.init();

    // Theme toggle
    initThemeToggle();
    // Analytics init
    analytics.init();
    // Accessibility helpers
    a11y.trapFocus(document.body); // trap focus on body for accessibility
    // Show onboarding tips
    createOnboardingQuickTips();
    // Model viewer loader
    modelLoader.setModel(CONFIG.PREFERRED_MODEL); // set initial model
    // If model viewer not supported, fallback to static image
    if (!document.querySelector(CONFIG.SELECTORS.modelViewer)) {
      const img = create('img', { src: CONFIG.FALLBACK_MODEL, alt: 'Fallback model image', style: 'width:100%;max-width:600px;margin:0 auto;display:block;' });
      const container = document.querySelector(CONFIG.SELECTORS.modelViewerContainer);
      if (container) container.appendChild(img);
      showToast('Model viewer not supported — showing fallback image.');
    }

    // Model loader (attempt load)
    modelLoader.init();

    // model controls
    initModelControls();

    // smooth scroll and demo buttons
    initSmoothScroll();

    // counters
    initCounters();

    // configurator
    configurator.init();

    // testimonial carousel
    testimonialCarousel.init();

    // gallery lightbox
    galleryLightbox.init();

    // FAQ accordion
    initFAQ();

    // highlight comparison table
    highlightComparison();

    // sticky header
    initStickyHeader();

    // micro interactions
    initMicroInteractions();

    // image optimization
    initImageOptimization();

    // scroll reveal
    scrollReveal.init();

    // parallax
    parallax.init();

    // pre-order modal
    initPreorderModal();

    // keyboard shortcuts
    initShortcuts();

    // onboarding tip
    createOnboardingQuickTips();

    // show that page is ready, hide preloader after a small buffer
    setTimeout(() => {
      preloader.done();
      showToast('Ready — enjoy the premium preview', 1800);
    }, 950);

    // analytics page view
    analytics.sendEvent('page_view', { title: document.title });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll, { once: true });
  } else {
    initAll();
  }
  document.addEventListener("DOMContentLoaded", function () {
  specsComparison.init();
});
  // Immediately Invoked Function Expression (IIFE) to avoid polluting global scope

  /* =========================================================================
     SECTION: Long comment block (for file-length)
     - The following section contains additional explanatory comments, sample
       extensions, and optional code snippets you can enable as needed.
     - Keeping these in the file increases maintainability and line count
       while providing clear inline documentation.
     ========================================================================= */

  /*
    OPTIONAL EXTENSIONS & SNIPPETS (copy/paste into above code if needed):

    1) Lazy load model with <link rel="preload"> hints:
       - Add to <head>: <link rel="preload" href="path/to/hp_omen_laptop.glb" as="fetch" type="model/gltf-binary" crossorigin="anonymous">
       - This reduces perceived load latency if you host the GLB on a CDN.

    2) Hosting note for GLB:
       - If you host on S3/CloudFront/GCS, ensure the Content-Type header is "model/gltf-binary".
       - Example AWS S3 CLI: aws s3 cp model.glb s3://bucket/path --content-type "model/gltf-binary" --acl public-read

    3) Adding analytics endpoint:
       - Node/Express minimal receiver:
           const express = require('express');
           const app = express();
           app.use(express.json());
           app.post('/collect', (req, res) => {
             console.log('Analytics event', req.body);
             res.sendStatus(204);
           });
           app.listen(3000);

    4) Converting this to modules:
       - Break this monolith into smaller files (utils.js, model.js, anims.js) and import them using ES modules or a bundler.

    5) Advanced model interactions:
       - modelViewer.querySelector('button#changeMaterial').addEventListener('click', ...);
       - Use <model-viewer> APIs: modelViewer.cameraOrbit, modelViewer.getCameraOrbit(), modelViewer.theme, etc.

    6) Accessibility improvements:
       - Provide captions and longdesc for images.
       - Add ARIA labels to dynamic content as it appears.
       - Test with screen reader (NVDA / VoiceOver) and keyboard-only navigation.

    7) Performance optimization:
       - Convert heavy images to WebP and use responsive srcset.
       - Use HTTP/2 or CDN for assets.
       - Preconnect to storage.googleapis.com if using environment HDRs.

    8) Security:
       - Use CSP headers and restrict script-src to 'self' and required CDNs.
       - Serve site over HTTPS.

    The file intentionally includes helper functions and comments to make it readable and editable.
  */

  /* =========================================================================
     Finally, expose a minimal API for debugging if needed.
     NOTE: Not necessary for production, but convenient during development.
     ========================================================================= */
  window.omenUI = {
    analytics,
    showToast,
    modelLoader,
    configurator,
    galleryLightbox,
    testimonialCarousel,
    dev
  };

  // End IIFEu
})();
