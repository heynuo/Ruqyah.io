/**
 * Ruqyah Shared Layout Components
 * Source: Stitch Project #13051442395705679722
 * 
 * Injects the unified header, footer, and theme switcher into every page.
 * Usage: Include this script at the end of <body> on every page.
 */

(function () {
  'use strict';

  // ── Normalize GitHub Pages Subpath Trailing Slash ───────────────────────
  // Prevents relative links (such as index.html) from resolving to root domain
  if (window.location.hostname.endsWith('github.io')) {
    var pathSegments = window.location.pathname.split('/').filter(Boolean);
    if (pathSegments.length === 1 && pathSegments[0].toLowerCase() === 'ruqyah.io') {
      window.history.replaceState(null, '', '/' + pathSegments[0] + '/' + window.location.search + window.location.hash);
    } else if (window.location.pathname.endsWith('/index.html')) {
      window.history.replaceState(null, '', window.location.pathname.replace(/\/index\.html$/, '/') + window.location.search + window.location.hash);
    }
  }

  // ── Determine Base Path for GitHub Pages ───────────────────────────────
  function getRepoBasePath() {
    if (window.location.hostname.endsWith('github.io')) {
      const parts = window.location.pathname.split('/').filter(Boolean);
      if (parts.length > 0 && parts[0].toLowerCase() === 'ruqyah.io') {
        return '/' + parts[0] + '/';
      }
    }
    return './';
  }
  const basePath = getRepoBasePath();
  const isLocalFile = window.location.protocol === 'file:';
  const homeFile = isLocalFile ? 'index.html' : '';
  const brandHref = basePath + homeFile;

  // ── Platform-Aware Search Shortcut Hint ────────────────────────────────
  const isApplePlatform = /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  const searchShortcutLabel = isApplePlatform ? '⌘K' : 'Ctrl+K';

  // ── Detect Active Page ──────────────────────────────────────────────────
  const cleanPath = window.location.pathname.replace(/\/+$/, '');
  let currentFile = cleanPath.split('/').pop() || 'index.html';
  if (currentFile.toLowerCase() === 'ruqyah.io' || !currentFile) {
    currentFile = 'index.html';
  }

  const pageMap = {
    'index.html': 'home',
    '': 'home',
    'about.html': 'about',
    'quran.html': 'quran',
    'quran-verses.html': 'master-verses',
    'asma-ul-husna.html': 'names',
    'quran-light.html': 'quran',
    'videos.html': 'videos',
    'contact.html': 'contact',
    'end.html': 'end',
    'privacy.html': 'privacy',
    '404.html': '404'
  };
  // Unknown pages (a new article, a redirect target) must not masquerade as
  // Home; otherwise the Home link scrolls to the top instead of navigating.
  const activePage = pageMap[currentFile] || null;

  // Smooth scrolling is disorienting for visitors who ask the OS for reduced
  // motion, so those clicks jump instantly instead.
  const reduceMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: reduceMotionQuery && reduceMotionQuery.matches ? 'auto' : 'smooth'
    });
  }

  // ── Build Navigation Links ──────────────────────────────────────────────
  const navItems = [
    { path: 'home', label: 'Home', file: homeFile },
    { path: 'quran', label: "Qur'an", file: 'quran.html' },
    { path: 'master-verses', label: '108 Verses', file: 'quran-verses.html' },
    { path: 'names', label: '99 Names', file: 'asma-ul-husna.html' },
    { path: 'videos', label: 'Videos', file: 'videos.html' },
    { path: 'about', label: 'About', file: 'about.html' },
    { path: 'contact', label: 'Contact', file: 'contact.html' },
    { path: 'end', label: 'End', file: 'end.html' }
  ];

  function navLink(item, isMobile) {
    const isActive = activePage === item.path;
    const href = basePath + item.file;
    const currentAttr = isActive ? ' aria-current="page"' : '';

    if (isMobile) {
      const activeClass = isActive
        ? ' bg-primary/10 text-primary font-semibold'
        : ' text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low';
      return `<a class="heynuo-mobile-link flex items-center gap-space-sm px-space-md py-2.5 rounded-lg font-ui-interactive text-ui-interactive min-h-[44px] transition-colors${activeClass}" href="${href}" data-path="${item.path}"${currentAttr}>${item.label}</a>`;
    }

    const activeClass = isActive
      ? ' text-primary font-semibold bg-primary/10'
      : ' text-on-surface-variant hover:text-on-surface hover:bg-primary/5';
    return `<a class="nav-item-btn font-ui-interactive text-caption-meta px-3 py-1.5 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-primary/40${activeClass}" href="${href}" data-path="${item.path}"${currentAttr}>${item.label}</a>`;
  }

  // ── Header HTML ─────────────────────────────────────────────────────────
  function buildHeader() {
    const desktopNav = navItems.map(n => navLink(n, false)).join('\n');
    const mobileNav = navItems.map(n => navLink(n, true)).join('\n');

    return `<header id="heynuo-header" class="fixed top-0 left-0 right-0 z-50 h-14 bg-surface shadow-[0_1px_8px_rgba(15,23,42,0.04)]">
  <div class="max-w-7xl mx-auto h-14 px-margin-mobile md:px-margin flex items-center justify-between gap-space-md">
    <div class="flex items-center gap-space-lg">
      <a aria-label="RQ Ruqyah Home" class="header-brand-link flex items-center gap-space-xs text-primary hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-lg py-1 px-1.5" href="${brandHref}">
        <span class="header-brand-mark flex items-center justify-center w-7 h-7 rounded-lg bg-primary-container text-on-primary-container font-code-mono text-caption-meta font-bold tracking-tight">RQ</span>
        <span class="font-title-page-mobile text-ui-interactive font-bold tracking-tight text-on-surface">Ruqyah</span>
        <span aria-hidden="true" class="material-symbols-outlined text-primary text-[18px] hidden sm:inline-block">history_edu</span>
      </a>
      <nav aria-label="Primary Navigation" class="hidden lg:flex items-center gap-space-md">
        ${desktopNav}
      </nav>
    </div>
    <div class="flex items-center gap-2 sm:gap-space-sm">
      <!-- Search Button Trigger -->
      <button id="navSearchBtn" type="button" title="Search the archive (${searchShortcutLabel})"
        aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K"
        class="header-search-trigger flex items-center rounded-lg border border-border-subtle bg-surface-container-low text-on-surface-variant cursor-pointer">
        <svg aria-hidden="true" class="header-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>
        <span class="header-search-label hidden sm:inline font-ui-interactive">Search</span>
        <kbd class="header-search-kbd hidden md:inline-flex items-center font-code-mono">${searchShortcutLabel}</kbd>
      </button>

      <!-- Mobile Menu Toggle -->
      <button aria-label="Open navigation menu" aria-controls="heynuo-mobile-nav" aria-expanded="false" class="lg:hidden w-10 h-10 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors cursor-pointer" id="heynuo-mobile-menu-btn" type="button">
        <span aria-hidden="true" class="material-symbols-outlined text-[22px]">menu</span>
      </button>
    </div>
  </div>
  <!-- Reading progress: a decorative hairline that fills as the page scrolls -->
  <span id="headerProgress" class="heynuo-header-progress" aria-hidden="true">
    <span id="headerProgressBar" class="heynuo-header-progress__bar"></span>
  </span>
  <!-- Mobile Navigation Drawer -->
  <nav id="heynuo-mobile-nav" class="lg:hidden absolute top-14 left-0 right-0 bg-surface shadow-xl border-t border-b border-border-subtle px-4 py-3 z-50" aria-label="Mobile Navigation" aria-hidden="true" inert>
    <div class="mb-3 pt-1">
      <button id="mobileNavSearchBtn" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K" title="Search the archive (${searchShortcutLabel})" class="w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-lg bg-surface-container-low text-on-surface-variant text-xs font-ui-interactive border border-border-subtle cursor-pointer" type="button">
        <span class="flex items-center gap-2">
          <span aria-hidden="true" class="material-symbols-outlined text-[18px] text-primary">search</span>
          <span>Search the archive</span>
        </span>
        <kbd class="px-1.5 py-0.5 rounded text-[10px] bg-surface border border-border-subtle font-code-mono">${searchShortcutLabel}</kbd>
      </button>
    </div>
    <div class="heynuo-mobile-links flex flex-col gap-1">
      ${mobileNav}
    </div>
  </nav>
</header>`;
  }

  // ── Footer HTML ─────────────────────────────────────────────────────────
  function buildFooter() {
    return `<footer id="heynuo-footer">
  <div class="footer-main">
    <div class="footer-masthead">
      <a class="footer-brand" href="${brandHref}">
        <span class="footer-brand-mark" aria-hidden="true">RQ</span>
        <span class="footer-brand-text">
          <span class="footer-brand-name">Ruqyah</span>
          <span class="footer-brand-tagline">Qur'anic archive &middot; independent study &amp; engineering</span>
        </span>
      </a>
      <a class="footer-top-link" href="#main-content" data-back-to-top>Back to top <span aria-hidden="true">&uarr;</span></a>
    </div>
    <div class="footer-content">
    <nav class="footer-columns" aria-label="Footer navigation">
      <section class="footer-column"><h2>Explore</h2><a href="index.html#articles-section">Latest Articles</a><a href="index.html#systems-section">Systems Engineering</a><a href="index.html#quran-section">Qur'an Studies</a><a href="quran.html">Qur'an Reader</a><a href="quran-verses.html">Verse Archive</a><a href="videos.html">Videos</a><a href="end.html">The End</a></section>
      <section class="footer-column"><h2>Reflections</h2><a href="asma-ul-husna.html">99 Names of Allah</a><a href="Allah.html">Allah — Dhikr</a><a href="HadithQudsi.html">Hadith Qudsi</a><a href="Tawakkul.html">Tawakkul</a><a href="thank-you.html">Thank You, Allah</a></section>
      <section class="footer-column"><h2>Resources</h2><a href="about.html">About the Archive</a><a href="rss.xml">RSS Feed</a><a href="manifest.json">Install the App</a><a href="privacy.html">Privacy</a><a href="sitemap.xml">Sitemap</a></section>
      <section class="footer-column footer-contact"><h2>Support &amp; contact</h2><a href="contact.html">Contact</a><a href="contact.html#faq-section">Frequently Asked Questions</a><a href="contact.html#contactForm">Contact form</a><a href="https://github.com/heynuo/Ruqyah.io/issues">GitHub Issues</a><a href="about.html#accessibility">Accessibility</a><p>Ruqyah Scholastic Archive</p><p>Independent study &amp; engineering</p></section>
    </nav>
    <aside class="footer-aside">
      <section class="footer-feed"><h2>Follow the archive</h2><p>New posts are available through RSS. Follow in any feed reader—no email signup or account required.</p><a class="footer-feed-link" href="rss.xml"><span class="material-symbols-outlined" aria-hidden="true">rss_feed</span><span>Follow via RSS</span><span aria-hidden="true">→</span></a></section>
      <section class="footer-social"><h2>Follow &amp; connect</h2><div class="footer-social-links"><a href="https://github.com/heynuo/Ruqyah.io" target="_blank" rel="noopener noreferrer">GitHub</a><a href="https://github.com/heynuo/Ruqyah.io/issues">Issues</a><a href="rss.xml">RSS</a></div></section>
      <section class="footer-topics"><h2>Explore topics</h2><div class="footer-topic-list"><a href="index.html#systems-section">Systems</a><a href="index.html#quran-section">Qur'an</a><a href="quran.html">Reader</a><a href="quran-verses.html">Verses</a><a href="asma-ul-husna.html">99 Names</a><a href="Tawakkul.html">Tawakkul</a></div></section>
    </aside>
    </div>
  </div>
  <div class="footer-bottom"><div class="footer-bottom-inner"><span>&#169; <span data-footer-year></span> RUQYAH.</span><nav aria-label="Legal and contact links"><a href="privacy.html">Privacy</a><a href="contact.html">Contact</a><a href="about.html#accessibility">Accessibility</a></nav><a class="footer-back-top" href="#main-content" data-back-to-top aria-label="Back to top"><span aria-hidden="true">&#8593;</span></a></div></div>
</footer>`;
  }

  // ── Theme (light only) ──────────────────────────────────────────────────
  // Sepia and dark themes were retired; the site now always renders in the
  // light palette. setTheme stays as a no-op API so older callers keep working.
  function setTheme() {
    document.documentElement.classList.remove('dark', 'sepia');
    document.documentElement.setAttribute('data-theme', 'light');
    try { localStorage.removeItem('heynuo-theme'); } catch (e) { /* noop */ }
  }

  // ── Inject Components ───────────────────────────────────────────────────
  function injectLayout() {
    // Remove any existing header/footer injected by page-specific code
    var existingHeader = document.getElementById('heynuo-header');
    var existingFooter = document.getElementById('heynuo-footer');
    if (existingHeader) existingHeader.remove();
    if (existingFooter) existingFooter.remove();

    // Find the first <header> element and replace it, or place the shell header
    // immediately after the skip link so the skip link stays first in tab order.
    var oldHeader = document.querySelector('body > header');
    if (oldHeader) {
      oldHeader.outerHTML = buildHeader();
    } else {
      var skipLink = document.querySelector('body > a[href="#main-content"]');
      if (skipLink) {
        skipLink.insertAdjacentHTML('afterend', buildHeader());
      } else {
        document.body.insertAdjacentHTML('afterbegin', buildHeader());
      }
    }

    // Find the last <footer> element and replace it, or append to body
    var oldFooter = document.querySelector('body > footer');
    if (oldFooter) {
      oldFooter.outerHTML = buildFooter();
    } else {
      var mainEl = document.querySelector('body > main');
      if (mainEl) {
        mainEl.insertAdjacentHTML('afterend', buildFooter());
      } else {
        document.body.insertAdjacentHTML('beforeend', buildFooter());
      }
    }

    // A body-level scrim keeps the mobile drawer visually separated from the
    // page. It cannot live inside the header: the header's backdrop filter
    // would become the containing block for a fixed child.
    var oldScrim = document.getElementById('heynuo-mobile-scrim');
    if (oldScrim) oldScrim.remove();
    var navScrim = document.createElement('div');
    navScrim.id = 'heynuo-mobile-scrim';
    navScrim.className = 'heynuo-nav-scrim';
    navScrim.setAttribute('aria-hidden', 'true');
    document.body.appendChild(navScrim);

    // ── Scroll-Responsive Header ───────────────────────────────────────────
    // A stronger shadow and a slightly denser surface mark the header as
    // floating over content. Height stays fixed because page padding and the
    // sticky subheaders are calculated from 3.5rem.
    var headerBar = document.getElementById('heynuo-header');
    if (headerBar) {
      var headerProgress = document.getElementById('headerProgress');
      var headerProgressBar = document.getElementById('headerProgressBar');
      var headerScrollTicking = false;
      var syncHeaderScrollState = function () {
        headerScrollTicking = false;
        headerBar.classList.toggle('is-scrolled', window.scrollY > 8);

        if (headerProgress && headerProgressBar) {
          var doc = document.documentElement;
          var scrollable = doc.scrollHeight - window.innerHeight;
          var progress = scrollable > 0
            ? Math.min(1, Math.max(0, window.scrollY / scrollable))
            : 0;
          headerProgressBar.style.transform = 'scaleX(' + progress + ')';
          headerProgress.classList.toggle('is-active', progress > 0);
        }
      };
      var onHeaderScroll = function () {
        if (headerScrollTicking) return;
        headerScrollTicking = true;
        if (window.requestAnimationFrame) window.requestAnimationFrame(syncHeaderScrollState);
        else window.setTimeout(syncHeaderScrollState, 16);
      };
      window.addEventListener('scroll', onHeaderScroll, { passive: true });
      // Lazy images and font swaps change the scrollable height after load;
      // a resize recomputes the ratio so the bar cannot sit mid-way.
      window.addEventListener('resize', onHeaderScroll, { passive: true });
      syncHeaderScrollState();
    }

    // ── Wire up Navigation Clicks ──────────────────────────────────────────
    document.querySelectorAll('#heynuo-header a[data-path], #heynuo-mobile-nav a[data-path]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        // Leave modified clicks alone so open-in-new-tab and downloads still
        // behave the way the browser (and the visitor) expects.
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (link.getAttribute('data-path') === activePage) {
          e.preventDefault();
          scrollToTop();
        } else if (link.getAttribute('data-path') === 'home' && window.location.hostname.endsWith('github.io')) {
          e.preventDefault();
          window.location.assign(basePath);
        }
      });
    });

    // ── Wire up Brand Logo Click ───────────────────────────────────────────
    var brandLink = document.querySelector('.header-brand-link');
    if (brandLink) {
      brandLink.addEventListener('click', function (e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        // On Home the brand is a scroll-to-top control; everywhere else let
        // its real href navigate (including pages not listed in pageMap).
        if (activePage === 'home') {
          e.preventDefault();
          scrollToTop();
        }
      });
    }

    // ── Intercept any clicks to index.html on GitHub Pages ─────────────────
    if (window.location.hostname.endsWith('github.io')) {
      document.addEventListener('click', function (e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var link = e.target && e.target.closest ? e.target.closest('a') : null;
        if (!link) return;
        var rawHref = link.getAttribute('href');
        if (rawHref === 'index.html' || rawHref === './index.html' || rawHref === basePath + 'index.html') {
          e.preventDefault();
          window.location.assign(basePath);
        }
      }, true);
    }

    var footerYear = document.querySelector('[data-footer-year]');
    if (footerYear) footerYear.textContent = String(new Date().getFullYear());

    // ── Footer Back-to-Top ─────────────────────────────────────────────────
    // Reuses the header's reduced-motion-aware scroll helper. Focusing the main
    // landmark keeps keyboard users at the top of the content instead of
    // leaving focus stranded on the footer link.
    var backToTopLinks = document.querySelectorAll('[data-back-to-top]');
    if (backToTopLinks.length) {
      var mainLandmark = document.getElementById('main-content');
      if (mainLandmark && !mainLandmark.hasAttribute('tabindex')) {
        mainLandmark.setAttribute('tabindex', '-1');
      }
      backToTopLinks.forEach(function (link) {
        link.addEventListener('click', function (e) {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          if (mainLandmark) {
            try { mainLandmark.focus({ preventScroll: true }); }
            catch (err) { mainLandmark.focus(); }
          }
          scrollToTop();
        });
      });
    }

    // ── Wire up Mobile Menu ─────────────────────────────────────────────────
    var menuBtn = document.getElementById('heynuo-mobile-menu-btn');
    var mobileNav = document.getElementById('heynuo-mobile-nav');
    if (menuBtn && mobileNav) {
      var navScrimEl = document.getElementById('heynuo-mobile-scrim');
      var focusBeforeDrawer = null;

      var drawerFocusables = function () {
        return Array.prototype.filter.call(
          mobileNav.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'),
          function (el) { return el.getClientRects().length > 0; }
        );
      };

      var setMobileNavOpen = function (isOpen, restoreFocus) {
        if (isOpen && !mobileNav.classList.contains('is-open')) {
          focusBeforeDrawer = document.activeElement;
        }

        mobileNav.classList.toggle('is-open', isOpen);
        if (navScrimEl) navScrimEl.classList.toggle('is-open', isOpen);
        mobileNav.setAttribute('aria-hidden', String(!isOpen));
        mobileNav.toggleAttribute('inert', !isOpen);
        menuBtn.setAttribute('aria-expanded', String(isOpen));
        menuBtn.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
        var icon = menuBtn.querySelector('.material-symbols-outlined');
        if (icon) icon.textContent = isOpen ? 'close' : 'menu';

        if (isOpen) {
          // Move focus into the drawer so keyboard visitors land inside it.
          var items = drawerFocusables();
          if (items.length) {
            window.setTimeout(function () {
              if (mobileNav.classList.contains('is-open')) items[0].focus();
            }, 0);
          }
        } else if (restoreFocus !== false) {
          var target = focusBeforeDrawer;
          focusBeforeDrawer = null;
          if (target && target.isConnected && target.getClientRects().length) target.focus();
          else menuBtn.focus();
        } else {
          focusBeforeDrawer = null;
        }
      };

      menuBtn.addEventListener('click', function () {
        var isOpen = mobileNav.classList.contains('is-open');
        setMobileNavOpen(!isOpen);
      });

      if (navScrimEl) {
        navScrimEl.addEventListener('click', function () { setMobileNavOpen(false); });
      }

      mobileNav.querySelectorAll('a').forEach(function (link) {
        // The page is about to navigate: do not pull focus back to the toggle.
        link.addEventListener('click', function () { setMobileNavOpen(false, false); });
      });

      document.addEventListener('keydown', function (event) {
        if (!mobileNav.classList.contains('is-open')) return;

        if (event.key === 'Escape') {
          setMobileNavOpen(false);
          menuBtn.focus();
          return;
        }

        // Keep Tab inside the open drawer, like a modal menu.
        if (event.key !== 'Tab') return;
        var items = drawerFocusables();
        if (!items.length) return;
        var first = items[0];
        var last = items[items.length - 1];
        var active = document.activeElement;

        if (!mobileNav.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      });

      document.addEventListener('click', function (event) {
        if (mobileNav.classList.contains('is-open') &&
            !mobileNav.contains(event.target) && !menuBtn.contains(event.target)) {
          setMobileNavOpen(false);
        }
      });

      // The drawer hands over to the inline desktop nav at 900px. Close it at
      // that same breakpoint so the two navigation surfaces never overlap.
      var desktopQuery = window.matchMedia ? window.matchMedia('(min-width: 900px)') : null;
      var closeDrawerOnDesktop = function () {
        if (mobileNav.classList.contains('is-open') &&
            window.matchMedia &&
            window.matchMedia('(min-width: 900px)').matches) {
          // The drawer disappears with the breakpoint; do not steal focus.
          setMobileNavOpen(false, false);
        }
      };
      if (desktopQuery) {
        var closeOnDesktop = function (event) {
          if (event.matches) setMobileNavOpen(false, false);
        };
        if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', closeOnDesktop);
        else if (desktopQuery.addListener) desktopQuery.addListener(closeOnDesktop);
      }
      // Some embedded webviews do not deliver MediaQueryList change events
      // during a resize; this direct resize check keeps state in sync.
      window.addEventListener('resize', closeDrawerOnDesktop, { passive: true });

      var mobileSearchBtn = document.getElementById('mobileNavSearchBtn');
      if (mobileSearchBtn) {
        mobileSearchBtn.addEventListener('click', function () {
          // The search dialog owns focus from here.
          setMobileNavOpen(false, false);
          var navSearch = document.getElementById('navSearchBtn');
          if (navSearch) navSearch.click();
        });
      }
    }
  }

  // Expose setTheme globally for older callers that still request a theme.
  window.setTheme = setTheme;

  // ── Ambient RGB Backdrop ────────────────────────────────────────────────
  // The blurred strip-light glow behind the page. Pages that include this
  // shared layout get it automatically; the CSS lives in shared-layout.css.
  function injectAmbient() {
    if (!document.body || document.querySelector('.rgb-ambient')) return;
    var ambient = document.createElement('div');
    ambient.className = 'rgb-ambient';
    ambient.setAttribute('aria-hidden', 'true');
    ambient.innerHTML =
      '<span class="rgb-ambient__band rgb-ambient__band--one"></span>' +
      '<span class="rgb-ambient__band rgb-ambient__band--two"></span>' +
      '<span class="rgb-ambient__core rgb-ambient__core--one"></span>' +
      '<span class="rgb-ambient__core rgb-ambient__core--two"></span>';
    document.body.insertBefore(ambient, document.body.firstChild);
  }

  // CSS animations inside distant sections do not need to keep consuming
  // frames. Resume them shortly before a section enters view so reveals and
  // decorative motion are ready when visitors reach them.
  function pauseOffscreenAnimations() {
    if (!('IntersectionObserver' in window)) return;

    var sections = document.querySelectorAll('main > section');
    if (!sections.length) return;

    var observer = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.toggleAttribute('data-animations-paused', !entry.isIntersecting);
      });
    }, { rootMargin: '160px 0px' });

    sections.forEach(function (section) {
      section.setAttribute('data-animations-paused', '');
      observer.observe(section);
    });
  }

  // ── Execute ─────────────────────────────────────────────────────────────
  var layoutInjected = false;
  function safeInjectLayout() {
    if (layoutInjected) return;
    if (document.body) {
      layoutInjected = true;
      injectAmbient();
      injectLayout();
      pauseOffscreenAnimations();
    }
  }

  safeInjectLayout();
  if (!layoutInjected) {
    document.addEventListener('DOMContentLoaded', safeInjectLayout);
  }
})();
