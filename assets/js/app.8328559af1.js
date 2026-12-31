/* CorePCB — Dark Fabrication
   No dependencies. Everything below runs inside the single exported HTML. */
(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const prefersReducedMotion = () => motionQuery.matches;
  const hasIntersectionObserver = 'IntersectionObserver' in window;

  /* ---------------------------------------------------------------------
     Current year
     --------------------------------------------------------------------- */
  $$('[data-current-year]').forEach((el) => {
    el.textContent = String(new Date().getFullYear());
  });

  /* ---------------------------------------------------------------------
     Header state, scroll progress and process-line progress
     --------------------------------------------------------------------- */
  const header = $('[data-header]');
  const progressBar = $('[data-scroll-progress]');
  const processList = $('[data-process]');
  const processSteps = processList ? $$('.process-step', processList) : [];
  let scrollTicking = false;

  function updateProcessLine() {
    if (!processList) return;
    // Hidden pages have no layout box. Leave their state untouched until shown.
    if (processList.getClientRects().length === 0) return;
    if (prefersReducedMotion()) {
      processList.style.setProperty('--line-progress', '1');
      processSteps.forEach((step) => step.classList.add('is-active'));
      return;
    }
    const rect = processList.getBoundingClientRect();
    const viewportHeight = window.innerHeight || 800;
    const start = viewportHeight * 0.76;
    const travel = rect.height + viewportHeight * 0.15;
    const progress = clamp((start - rect.top) / Math.max(1, travel), 0, 1);
    processList.style.setProperty('--line-progress', progress.toFixed(3));
    processSteps.forEach((step) => {
      const stepRect = step.getBoundingClientRect();
      step.classList.toggle('is-active', stepRect.top < viewportHeight * 0.69);
    });
  }

  function updateScrollUI() {
    scrollTicking = false;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    if (header) header.classList.toggle('is-scrolled', scrollTop > 24);
    if (progressBar) progressBar.style.transform = `scaleX(${clamp(scrollTop / maxScroll, 0, 1)})`;
    updateProcessLine();
  }

  function requestScrollUI() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateScrollUI);
  }

  window.addEventListener('scroll', requestScrollUI, { passive: true });
  window.addEventListener('resize', requestScrollUI, { passive: true });
  updateScrollUI();

  /* ---------------------------------------------------------------------
     Scroll reveal
     --------------------------------------------------------------------- */
  const revealElements = $$('[data-reveal]');
  if (hasIntersectionObserver && !prefersReducedMotion()) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -7% 0px' }
    );
    revealElements.forEach((el) => revealObserver.observe(el));
  } else {
    revealElements.forEach((el) => el.classList.add('is-visible'));
  }

  /* ---------------------------------------------------------------------
     Mobile menu (focus trap, Escape, inert background)
     --------------------------------------------------------------------- */
  const menuToggle = $('[data-menu-toggle]');
  const mobileMenu = $('[data-mobile-menu]');
  const backgroundHeaderItems = [
    $('.site-header .brand'),
    $('.header-cta'),
    $('.desktop-nav'),
    $('main'),
    $('.site-footer'),
  ].filter(Boolean);
  let menuOpen = false;

  function setMenu(open, options = {}) {
    if (!menuToggle || !mobileMenu) return;
    const { returnFocus = false, focusFirst = false } = options;
    menuOpen = open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    mobileMenu.hidden = !open;
    document.body.classList.toggle('menu-open', open);
    backgroundHeaderItems.forEach((el) => {
      el.inert = open;
    });
    if (open && focusFirst) {
      window.requestAnimationFrame(() => {
        const firstLink = mobileMenu.querySelector('a[href]');
        if (firstLink) firstLink.focus({ preventScroll: true });
      });
    }
    if (!open && returnFocus) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  if (menuToggle && mobileMenu) {
    menuToggle.addEventListener('click', () => {
      const willOpen = !menuOpen;
      setMenu(willOpen, { focusFirst: willOpen, returnFocus: !willOpen });
    });

    $$('a[href]', mobileMenu).forEach((link) => {
      link.addEventListener('click', () => setMenu(false));
    });

    document.addEventListener('keydown', (event) => {
      if (!menuOpen) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        setMenu(false, { returnFocus: true });
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [menuToggle, ...$$('a[href], button:not([disabled])', mobileMenu)].filter(
        (el) => !el.hidden && el.getClientRects().length > 0
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !focusable.includes(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    });

    const desktopQuery = window.matchMedia('(min-width: 1181px)');
    const handleDesktopChange = (event) => {
      if (event.matches && menuOpen) setMenu(false);
    };
    if (typeof desktopQuery.addEventListener === 'function') {
      desktopQuery.addEventListener('change', handleDesktopChange);
    } else if (typeof desktopQuery.addListener === 'function') {
      desktopQuery.addListener(handleDesktopChange);
    }
  }

  /* ---------------------------------------------------------------------
     Multi-page static site
     Every page is now its own real HTML document and URL. Current navigation
     state and per-page metadata are rendered at build time. The only thing
     left here is a lightweight redirect for old hash-route bookmarks.
     --------------------------------------------------------------------- */
  const legacyRoutes = {
    home: '', capabilities: 'capabilities/', industries: 'industries/', process: 'process/',
    'how-it-works': 'how-it-works/', quality: 'quality/', factory: 'factory/', faq: 'faq/',
    shipping: 'shipping/', 'shipping-delivery': 'shipping/', quote: 'quote/', contact: 'contact/',
    'industries/industrial-control': 'industries/industrial-control/', 'industries/telecom-5g': 'industries/telecom-5g/', 'industries/iot-wireless': 'industries/iot-wireless/',
    'design-guides': 'design-guides/', guides: 'design-guides/', blog: 'blog/', 'blog/hasl-vs-enig-vs-osp': 'blog/hasl-vs-enig-vs-osp/', 'blog/prototype-to-production': 'blog/prototype-to-production/',
    'privacy-policy': 'privacy-policy/', privacy: 'privacy-policy/', 'terms-of-service': 'terms-of-service/', terms: 'terms-of-service/',
  };
  const siteRoot = document.documentElement.getAttribute('data-root') || './';
  const legacyKey = location.hash.replace(/^#\/?/, '').replace(/\/+$/, '').toLowerCase();
  if (legacyKey && Object.prototype.hasOwnProperty.call(legacyRoutes, legacyKey)) {
    location.replace(siteRoot + legacyRoutes[legacyKey]);
  }

  const skipLink = $('.skip-link');
  const mainElement = $('#main');
  if (skipLink && mainElement) {
    skipLink.addEventListener('click', (event) => {
      event.preventDefault();
      mainElement.focus({ preventScroll: true });
      mainElement.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      });
    });
  }

  $$('[data-scroll-top]').forEach((button) => {
    button.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  });

  /* ---------------------------------------------------------------------
     Pointer spotlight & hero-board micro-parallax (fine pointers only)
     --------------------------------------------------------------------- */
  function attachSpotlight(element) {
    if (!element || !finePointer.matches || prefersReducedMotion()) return;
    let frame = 0;
    let lastEvent = null;
    element.addEventListener('pointermove', (event) => {
      lastEvent = event;
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (!lastEvent) return;
        const rect = element.getBoundingClientRect();
        const x = clamp((lastEvent.clientX - rect.left) / rect.width, 0, 1);
        const y = clamp((lastEvent.clientY - rect.top) / rect.height, 0, 1);
        element.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        element.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
        if (element.hasAttribute('data-hero')) {
          element.style.setProperty('--px', ((x - 0.5) * 2).toFixed(3));
          element.style.setProperty('--py', ((y - 0.5) * 2).toFixed(3));
        }
      });
    });
    element.addEventListener('pointerleave', () => {
      if (element.hasAttribute('data-hero')) {
        element.style.setProperty('--px', '0');
        element.style.setProperty('--py', '0');
      }
    });
  }
  attachSpotlight($('[data-hero]'));
  attachSpotlight($('[data-spotlight]'));

  /* ---------------------------------------------------------------------
     Animated statistics
     --------------------------------------------------------------------- */
  const statValues = $$('.stat-value[data-count]');
  const formatStat = (value, format) => {
    const rounded = Math.max(0, Math.round(value));
    return format === 'comma' ? rounded.toLocaleString('en-US') : String(rounded);
  };

  function animateStat(el) {
    if (el.dataset.animated === 'true') return;
    el.dataset.animated = 'true';
    if (prefersReducedMotion()) return;
    const target = Number(el.dataset.count || 0);
    const suffix = el.dataset.suffix || '';
    const format = el.dataset.format || '';
    const duration = 1350;
    const started = performance.now();
    const tick = (now) => {
      const progress = clamp((now - started) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      el.textContent = `${formatStat(target * eased, format)}${suffix}`;
      if (progress < 1) {
        window.requestAnimationFrame(tick);
      } else {
        el.textContent = `${formatStat(target, format)}${suffix}`;
      }
    };
    window.requestAnimationFrame(tick);
  }

  if (statValues.length && hasIntersectionObserver && !prefersReducedMotion()) {
    const statObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animateStat(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.55 }
    );
    statValues.forEach((el) => statObserver.observe(el));
  }

  /* ---------------------------------------------------------------------
     Industry tabs (WAI-ARIA tabs pattern, roving tabindex)
     --------------------------------------------------------------------- */
  const tablist = $('[role="tablist"]');
  const tabs = tablist ? $$('[role="tab"]', tablist) : [];
  const tabPanels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));

  function selectTab(index, options = {}) {
    const { focus = false, scrollTab = false } = options;
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (tabPanels[i]) tabPanels[i].hidden = !selected;
    });
    if (focus) tabs[index].focus({ preventScroll: true });
    if (scrollTab && window.innerWidth <= 820) {
      tabs[index].scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(index, { scrollTab: true }));
    tab.addEventListener('keydown', (event) => {
      let next = null;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      selectTab(next, { focus: true, scrollTab: true });
    });
  });

  /* ---------------------------------------------------------------------
     Capability prefill → quote/?interest=… or contact/?interest=…
     Links from Capabilities / Industries / Process point to the quote page
     with ?interest=<capability>; older contact links still work. We prefill
     the message/notes box and clean the query string from the address bar.
     --------------------------------------------------------------------- */
  const inquiryMessageField = document.getElementById('inquiry-message') || document.getElementById('quote-notes');
  if (inquiryMessageField && location.search) {
    const params = new URLSearchParams(location.search);
    const wanted = (params.get('interest') || '').trim().slice(0, 1600);
    if (wanted) {
      inquiryMessageField.value = `I'm interested in: ${wanted}.`.slice(0, 1800);
      inquiryMessageField.classList.add('is-prefilled');
      params.delete('interest');
      const remaining = params.toString();
      try {
        history.replaceState(null, '', location.pathname + (remaining ? `?${remaining}` : '') + location.hash);
      } catch (error) {
        // Keep the query string if history updates are unavailable (e.g. file://).
      }
    }
  }

  /* ---------------------------------------------------------------------
     Factory gallery → native dialog lightbox
     --------------------------------------------------------------------- */
  const gallery = $('[data-gallery]');
  const lightbox = document.getElementById('lightbox');
  if (gallery && lightbox && typeof lightbox.showModal === 'function') {
    const galleryItems = $$('.gallery-item', gallery);
    const lightboxImage = $('#lightbox-image', lightbox);
    const lightboxCaption = $('#lightbox-caption', lightbox);
    const lightboxCount = $('#lightbox-count', lightbox);
    const closeButton = $('[data-lightbox-close]', lightbox);
    const previousButton = $('[data-lightbox-prev]', lightbox);
    const nextButton = $('[data-lightbox-next]', lightbox);
    let currentImageIndex = 0;
    let lastLightboxTrigger = null;

    const pad = (number) => String(number).padStart(2, '0');

    function showGalleryImage(index) {
      currentImageIndex = (index + galleryItems.length) % galleryItems.length;
      const item = galleryItems[currentImageIndex];
      const image = $('img', item);
      const ariaLabel = item.getAttribute('aria-label') || image.alt;
      const caption = ariaLabel.replace(/^View larger photo:\s*/i, '');
      lightboxImage.src = image.currentSrc || image.src;
      lightboxImage.alt = image.alt || caption;
      lightboxCaption.textContent = caption;
      lightboxCount.textContent = `${pad(currentImageIndex + 1)} / ${pad(galleryItems.length)}`;
    }

    function openLightbox(index) {
      lastLightboxTrigger = galleryItems[index];
      showGalleryImage(index);
      try {
        lightbox.showModal();
        document.documentElement.classList.add('modal-open');
        closeButton.focus({ preventScroll: true });
      } catch (error) {
        // Fallback for unusual environments that expose showModal but reject it.
        window.location.href = galleryItems[index].querySelector('img').src;
      }
    }

    galleryItems.forEach((item, index) => {
      item.addEventListener('click', () => openLightbox(index));
    });
    closeButton.addEventListener('click', () => lightbox.close());
    previousButton.addEventListener('click', () => showGalleryImage(currentImageIndex - 1));
    nextButton.addEventListener('click', () => showGalleryImage(currentImageIndex + 1));
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) lightbox.close();
    });
    lightbox.addEventListener('close', () => {
      document.documentElement.classList.remove('modal-open');
      if (lastLightboxTrigger && document.contains(lastLightboxTrigger)) {
        lastLightboxTrigger.focus({ preventScroll: true });
      }
      lastLightboxTrigger = null;
    });
    lightbox.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        showGalleryImage(currentImageIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        showGalleryImage(currentImageIndex + 1);
      }
    });
  }

  /* ---------------------------------------------------------------------
     FAQ topic filters (progressive enhancement inside the FAQ page)
     --------------------------------------------------------------------- */
  const faqToolbar = $('[data-faq-toolbar]');
  const faqList = $('.faq-list');
  if (faqToolbar && faqList) {
    const faqFilters = $$('[data-faq-filter]', faqToolbar);
    const faqItems = $$('.faq-item', faqList);
    const faqShowing = $('[data-faq-showing]', faqToolbar);

    faqFilters.forEach((button) => {
      const key = button.dataset.faqFilter;
      const count =
        key === 'all'
          ? faqItems.length
          : faqItems.filter((item) => item.dataset.faqCategory === key).length;
      const badge = $('[data-faq-count-for]', button);
      if (badge) badge.textContent = String(count);
    });

    function applyFaqFilter(key) {
      faqFilters.forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.faqFilter === key));
      });
      let visibleCount = 0;
      faqItems.forEach((item) => {
        const show = key === 'all' || item.dataset.faqCategory === key;
        item.hidden = !show;
        if (show) visibleCount += 1;
      });
      const hiddenOpen = faqItems.find((item) => item.open && item.hidden);
      if (hiddenOpen) hiddenOpen.open = false;
      const openVisible = faqItems.find((item) => item.open && !item.hidden);
      if (!openVisible) {
        const firstVisible = faqItems.find((item) => !item.hidden);
        if (firstVisible) firstVisible.open = true;
      }
      if (faqShowing) {
        faqShowing.textContent =
          key === 'all'
            ? `Showing all ${visibleCount} questions`
            : `Showing ${visibleCount} of ${faqItems.length} questions`;
      }
    }

    faqFilters.forEach((button) => {
      button.addEventListener('click', () => applyFaqFilter(button.dataset.faqFilter));
    });
    applyFaqFilter('all');
  }

  /* ---------------------------------------------------------------------
     Inquiry form — sxd25 inquiry integration
     Every submission does BOTH of these (per the teacher's sxd25 brief):
       ① FormSubmit AJAX → email the visitor's inquiry to MY_EMAIL (QQ inbox)
       ② POST to the class-wide inquiry system tagged with SOURCE (my name)
     Configure SOURCE / MY_EMAIL here per 《sxd25-询盘接入-只需要填写名字》;
     the form handles validation, status,
     and never reloads or leaves the page.

     Reliability (2026-12-23): visitors on networks where workers.dev is
     unreachable/DNS-poisoned never got request ②; the pending fetch also left
     the button spinning at "Sending..." forever. Every request now has a
     timeout, and ② falls back to a CORS relay that forwards the same JSON to
     the same class-system endpoint. Direct is always tried first.
     --------------------------------------------------------------------- */
  var SOURCE   = '陈妍如';                /* ← 只改这里：填你的名字（老师那边按这个名字录入） */
  var MY_EMAIL = 'anyianyi0117@qq.com';     /* ← 接收询盘的 QQ 邮箱 */
  var ENDPOINT = 'https://inquiry-proxy.cpu152650311.workers.dev/inquiry';
  var RELAY_ENDPOINT = 'https://cors.syrins.tech/?url=' + encodeURIComponent(ENDPOINT);
  var EMAIL_ENDPOINT = 'https://formsubmit.co/ajax/' + encodeURIComponent(MY_EMAIL);
  var EMAIL_TIMEOUT_MS = 10000;
  var DIRECT_TIMEOUT_MS = 5000;
  var RELAY_TIMEOUT_MS = 15000;

  const form = document.getElementById('inquiry-form');
  if (form) {
    const formSummary = document.getElementById('form-summary');
    const formStatus = document.getElementById('inq-status');
    const submitButton = form.querySelector('button[type="submit"]');
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const touched = new Set();
    let submitting = false;

    const fieldConfig = {
      name: {
        input: document.getElementById('inquiry-name'),
        error: document.getElementById('inquiry-name-error'),
        validate(value) {
          return value.trim() ? '' : 'Enter your full name.';
        },
      },
      email: {
        input: document.getElementById('inquiry-email'),
        error: document.getElementById('inquiry-email-error'),
        validate(value) {
          if (!value.trim()) return 'Enter your work email.';
          if (!emailPattern.test(value.trim())) return 'Enter a valid email address, such as name@company.com.';
          return '';
        },
      },
      message: {
        input: document.getElementById('inquiry-message'),
        error: document.getElementById('inquiry-message-error'),
        validate(value) {
          return value.trim() ? '' : 'Tell us what you need—product, quantity or specs.';
        },
      },
    };
    const labels = {
      name: 'Full name',
      email: 'Work email',
      message: 'Your requirement',
    };

    // Dedicated Get a Quote form (quote page) reuses the same validated pipeline
    // as the contact form, adding the structured PCB spec fields.
    if (form.dataset.formType === 'quote') {
      const quoteFieldDefs = [
        ['quantity', 'quote-quantity', 'quote-quantity-error', 'Quantity', 'Enter the quantity you need.'],
        ['layers', 'quote-layers', 'quote-layers-error', 'Layers', 'Select the layer count.'],
        ['size', 'quote-size', 'quote-size-error', 'Board size', 'Enter the board size, e.g. 100 × 80 mm.'],
        ['thickness', 'quote-thickness', 'quote-thickness-error', 'Board thickness', 'Select the board thickness.'],
        ['finish', 'quote-finish', 'quote-finish-error', 'Surface finish', 'Select the surface finish.'],
        ['leadtime', 'quote-leadtime', 'quote-leadtime-error', 'Lead time', 'Select your preferred lead time.'],
        ['gerber', 'quote-gerber', 'quote-gerber-error', 'Gerber files', 'Tell us whether Gerber files are ready.'],
      ];
      quoteFieldDefs.forEach(([name, id, errorId, label, message]) => {
        const input = document.getElementById(id);
        if (!input) return;
        fieldConfig[name] = {
          input,
          error: document.getElementById(errorId),
          validate(value) {
            if (!value.trim()) return message;
            if (name === 'quantity' && Number(value) <= 0) return 'Enter a quantity greater than zero.';
            return '';
          },
        };
        labels[name] = label;
      });
    }
    const requiredNames = Object.keys(fieldConfig);

    function validateField(name) {
      const config = fieldConfig[name];
      if (!config || !config.input) return '';
      const message = config.validate(config.input.value || '');
      if (config.error) config.error.textContent = message;
      if (message) {
        config.input.setAttribute('aria-invalid', 'true');
      } else {
        config.input.removeAttribute('aria-invalid');
      }
      return message;
    }

    function collectErrors() {
      return requiredNames
        .map((name) => ({ name, message: validateField(name) }))
        .filter((item) => item.message);
    }

    function renderSummary(errors) {
      if (!formSummary) return;
      if (!errors.length) {
        formSummary.hidden = true;
        formSummary.innerHTML = '';
        return;
      }
      formSummary.innerHTML =
        `<h4>Please fix ${errors.length === 1 ? '1 field' : `${errors.length} fields`} before sending</h4>` +
        '<ul>' +
        errors
          .map((item) => `<li><a href="#${fieldConfig[item.name].input.id}">${labels[item.name]}: ${item.message}</a></li>`)
          .join('') +
        '</ul>';
      formSummary.hidden = false;
    }

    function focusSummary() {
      if (!formSummary || formSummary.hidden) return;
      formSummary.focus({ preventScroll: true });
      formSummary.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }

    function setStatus(state, text) {
      if (!formStatus) return;
      formStatus.dataset.state = state;
      formStatus.textContent = text;
    }

    function clearStatus() {
      if (!formStatus || submitting) return;
      formStatus.textContent = '';
      delete formStatus.dataset.state;
    }

    // Required fields: live error messages once touched, plus a clean slate when edited.
    requiredNames.forEach((name) => {
      const config = fieldConfig[name];
      if (!config || !config.input) return;
      config.input.addEventListener('input', () => {
        if (formSummary) {
          formSummary.hidden = true;
          formSummary.innerHTML = '';
        }
        clearStatus();
        if (touched.has(name)) validateField(name);
      });
      config.input.addEventListener('blur', () => {
        if (!config.input.value) return; // Don't scold before the user has typed.
        touched.add(name);
        validateField(name);
      });
    });

    // Optional fields should dismiss a stale success/error notice once edited.
    const companyInput = document.getElementById('inquiry-company');
    if (companyInput) companyInput.addEventListener('input', clearStatus);
    const optionalNotes = document.getElementById('quote-notes');
    if (optionalNotes) optionalNotes.addEventListener('input', clearStatus);

    function buildPayload() {
      const data = new FormData(form);
      const get = (key) => String(data.get(key) || '').trim();
      let message = get('message');
      if (form.dataset.formType === 'quote') {
        // Turn the structured quote fields into a readable message so the SAME
        // FormSubmit → QQ email and class-system pipeline receives every spec.
        const lines = [
          'Quote request via website',
          `Quantity: ${get('quantity')}`,
          `Layers: ${get('layers')}`,
          `Board size: ${get('size')}`,
          `Board thickness: ${get('thickness')}`,
          `Surface finish: ${get('finish')}`,
          `Lead time: ${get('leadtime')}`,
          `Gerber files ready: ${get('gerber')}`,
        ];
        const notes = get('notes');
        if (notes) lines.push('Additional notes: ' + notes);
        message = lines.join('\n');
      }
      return {
        name: get('name'),
        email: get('email'),
        company: get('company'),
        message,
        honey: String(data.get('_honey') || ''),
      };
    }

    function fetchTextWithTimeout(url, options, timeoutMs) {
      const controller = new AbortController();
      const timer = window.setTimeout(function () { controller.abort(); }, timeoutMs);
      return fetch(url, Object.assign({}, options, { signal: controller.signal }))
        .then(function (response) {
          return response.text().then(function (text) {
            window.clearTimeout(timer);
            return { ok: response.ok, status: response.status, text: text };
          });
        })
        .catch(function (error) {
          window.clearTimeout(timer);
          throw error;
        });
    }

    function parseJson(text) {
      try { return JSON.parse(text); } catch (error) { return null; }
    }

    function readInquiryResult(result) {
      const json = parseJson(result.text);
      if (json && typeof json.success !== 'undefined') return json;
      throw new Error('Unexpected inquiry system response (HTTP ' + result.status + ')');
    }

    function sendToClassSystem(classPayload) {
      const options = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(classPayload),
      };
      return fetchTextWithTimeout(ENDPOINT, options, DIRECT_TIMEOUT_MS)
        .then(readInquiryResult)
        .catch(function () {
          // The direct endpoint is unreachable on some networks (workers.dev is
          // commonly DNS-poisoned/blocked in mainland China). Retry the SAME
          // request through a CORS relay that forwards it to the SAME endpoint.
          return fetchTextWithTimeout(RELAY_ENDPOINT, options, RELAY_TIMEOUT_MS).then(readInquiryResult);
        });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitting) return;
      requiredNames.forEach((name) => touched.add(name));
      const errors = collectErrors();
      if (errors.length) {
        clearStatus();
        renderSummary(errors);
        focusSummary();
        return;
      }

      renderSummary([]);
      const payload = buildPayload();
      submitting = true;
      if (submitButton) submitButton.disabled = true;
      if (formStatus) {
        setStatus('sending', 'Sending...');
        formStatus.focus({ preventScroll: true });
        formStatus.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }

      /* ① 发一封到我的 QQ 邮箱（FormSubmit）——加超时，避免请求悬挂时一直停在 Sending... */
      var p1 = fetchTextWithTimeout(EMAIL_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          name: payload.name, email: payload.email,
          company: payload.company, message: payload.message,
          _subject: (form.dataset.formType === 'quote' ? '网站报价 · ' : '网站询盘 · ') + payload.name,
        }),
      }, EMAIL_TIMEOUT_MS)
        .then(function (result) { return parseJson(result.text); })
        .catch(function () { return null; });

      /* ② 提交到班级统一询盘系统：先直连；被网络阻断/超时后自动经中继重试同一请求 */
      var p2 = sendToClassSystem({
        source: SOURCE, name: payload.name, email: payload.email,
        company: payload.company, message: payload.message,
        site_url: location.origin, page: location.pathname,
        _honey: payload.honey,
      });

      Promise.all([p1, p2]).then(function (res) {
        var j = res[1];
        if (j && j.success) {
          setStatus('success', 'Thank you — your inquiry has been received.');
          form.reset();
          touched.clear();
          requiredNames.forEach((name) => {
            const config = fieldConfig[name];
            if (config.error) config.error.textContent = '';
            if (config.input) config.input.removeAttribute('aria-invalid');
          });
        } else {
          setStatus('error', (j && j.message) || 'Please fill in name, email and message.');
        }
      }).catch(function () {
        setStatus('error', 'Network error — please try again.');
      }).then(function () {
        submitting = false;
        if (submitButton) submitButton.disabled = false;
      });
    });
  }

})();
