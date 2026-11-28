/* ============================================
Ruqyah – Global Scripts (Production Final v3)
============================================ */

// Build stamp injected by tools/stamp-build.ps1 before each release. Declared
// here so the service-worker registration can reference it without a guard.
var __HEYNUO_BUILD__ = '2026-11-24-posters-a11y-2';

const CONFIG = Object.freeze({
  siteUrl: 'https://heynuo.github.io/Ruqyah.io',
  searchDebounceMs: 300,
  smoothScrollBehavior: 'smooth',
  mobileMenuBreakpoint: 768,
  debug: false,
  selectors: {
    menuBtn: '#menu-btn',
    navLinks: '#nav-links',
    scrollTop: '#scrollToTop',
    cardsContainer: '#cards-container',
    searchInput: '#searchInput',
    filterButtons: '#filter-buttons',
    contactForm: '#contact-form',
    formStatus: '#form-status'
  },
  messages: {
    emptySearch: 'No articles found. Try a different search or filter.',
    sending: '✓ Sending...',
    sentSuccess: '✅ Thank you! Your message has been sent. I\'ll reply within 24-48 hours.',
    sendError: '❌ Failed to send. Please email me directly at zahiruddin44044@gmail.com'
  }
});

const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };

const state = {
  posts: [],
  activeCategory: 'all',
  searchTerm: ''
};

// ✅ REAL ARTICLE LINKS (trimmed, honest reading times)
const POSTS = Object.freeze([
  {
    title: "Holy Quran Library: 114 Surahs & PDFs",
    excerpt: "Listen to continuous recitations of all 114 Surahs with Sheikh Mishary Alafasy and top Qaris, browse Arabic text, and download authentic King Fahd Mushaf, Tajweed, and translation PDFs.",
    category: "Quran",
    link: "quran.html",
    date: "2026-09-17",
    readTime: "Reference",
    tags: ["Quran", "Audio", "Surahs", "PDF"],
    banner: "assets/banners/quran-cover.jpg",
    takeaways: [
      "Complete 114-surah catalog with searchable names, numbers, and meanings",
      "Continuous recitation streaming with automatic mirror failover",
      "Authentic King Fahd Madinah Mushaf, Tajweed, and English translation PDF downloads",
      "Favorites and a persistent audio player that keeps playing across pages"
    ]
  },
  {
    title: "108 Quranic Verses from 62 Books",
    excerpt: "Master compilation of 108 unique Quranic verses across 44 Surahs, cross-referenced from 62 Islamic books, with Arabic Uthmani script, transliteration, translation, audio, and PDF.",
    category: "Quran",
    link: "quran-verses.html",
    date: "2026-09-27",
    readTime: "Reference",
    tags: ["Quran", "Verses", "Compilation"],
    banner: "assets/banners/quran-cover.jpg",
    takeaways: [
      "108 unique verses extracted and deduplicated from 62 classical sources",
      "Full Arabic Uthmani script with transliteration and English translation",
      "Per-verse audio recitation with bookmarking across reading sessions",
      "Free master compilation PDF for offline study"
    ]
  }
]);

// DOM utilities
const $ = {
  get: (selector, parent = document) => parent.querySelector(selector),
  getAll: (selector, parent = document) => parent.querySelectorAll(selector),
  on: (el, event, handler, options) => el?.addEventListener(event, handler, options),
  toggleClass: (el, className) => el?.classList.toggle(className),
  hasClass: (el, className) => el?.classList.contains(className),
  setText: (el, text) => { if (el) el.textContent = text; },
  setHtml: (el, html) => { if (el) el.innerHTML = html; }
};

// Browser storage is optional. Keep controls usable when access is blocked
// by privacy settings, private browsing, or a full storage quota.
const safeStorage = Object.freeze({
  get(area, key) {
    try { return window[area].getItem(key); } catch (_) { return null; }
  },
  set(area, key, value) {
    try { window[area].setItem(key, String(value)); return true; } catch (_) { return false; }
  },
  remove(area, key) {
    try { window[area].removeItem(key); return true; } catch (_) { return false; }
  }
});

// Page detection
const Page = {
  isHome: () => {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    return path === '/' || path.endsWith('/index.html');
  },
  getCurrentPage: () => {
    let path = window.location.pathname.split('/').pop() || 'index.html';
    if (path === '') path = 'index.html';
    return path.includes('#') ? path.split('#')[0] : path;
  }
};

function prefersReducedMotion() {
  return REDUCED_MOTION.matches;
}

function log(type, ...args) {
  if (!CONFIG.debug) return;
  console[type]?.(...args);
}

function escapeHTML(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

async function copyToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) { }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

// ---------- Toast Notifications ----------
function showToast(message, icon = '✨', duration = 2800) {
  let container = $.get('#toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<span>${icon}</span><span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 250);
  }, duration);
}

// ---------- Bookmarks Management ----------
const Bookmarks = {
  key: 'heynuo-bookmarks',
  get() {
    try {
      const stored = JSON.parse(safeStorage.get('localStorage', this.key));
      return Array.isArray(stored)
        ? stored.filter(bookmark => bookmark && typeof bookmark.url === 'string')
        : [];
    } catch {
      return [];
    }
  },
  has(url) {
    if (typeof url !== 'string' || !url) return false;
    const cleanUrl = url.split('#')[0];
    return this.get().some(b => b.url.split('#')[0] === cleanUrl);
  },
  toggle(url, title) {
    if (typeof url !== 'string' || !url) return false;
    let list = this.get();
    const cleanUrl = url.split('#')[0];
    const exists = list.some(b => b.url.split('#')[0] === cleanUrl);
    if (exists) {
      list = list.filter(b => b.url.split('#')[0] !== cleanUrl);
      safeStorage.set('localStorage', this.key, JSON.stringify(list));
      showToast('Removed from bookmarks', '🗑️');
      return false;
    } else {
      list.push({ url, title, date: new Date().toISOString() });
      safeStorage.set('localStorage', this.key, JSON.stringify(list));
      showToast('Saved to bookmarks ⭐', '⭐');
      return true;
    }
  }
};

// ---------- Theme Management ----------
// NOTE: Theme switching is handled by js/shared-layout.js (window.setTheme).
// This legacy applyTheme is kept only for the #theme-toggle button (old pages).
// The theme-switching class has been removed to prevent header glitch on new tab load.

function initTheme() {
  // Defer to shared-layout.js setTheme if available (prevents double-apply glitch)
  const saved = safeStorage.get('localStorage', 'heynuo-theme');
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  // Only call applyTheme if shared-layout hasn't already set the theme
  if (!document.documentElement.getAttribute('data-theme')) {
    applyTheme(theme);
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  // Removed: root.classList.add('theme-switching') — was causing header flash on new tab
  root.setAttribute('data-theme', theme);
  root.classList.remove('dark', 'sepia');
  if (theme === 'dark') root.classList.add('dark');
  if (theme === 'sepia') root.classList.add('sepia');
  safeStorage.set('localStorage', 'heynuo-theme', theme);

  // Sync shared-layout theme buttons if present
  if (typeof window.__heynuoUpdateThemeBtns === 'function') {
    window.__heynuoUpdateThemeBtns(theme);
  }

  const btn = $.get('#theme-toggle');
  if (btn) {
    btn.innerHTML = theme === 'dark'
      ? '<svg class="theme-svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>'
      : '<svg class="theme-svg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>';
  }
}

function initThemeToggle() {
  const btn = $.get('#theme-toggle');
  if (!btn) return;
  $.on(btn, 'click', () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    showToast(
      next === 'dark' ? 'Switched to Dark Mode' : 'Switched to Light Mode',
      next === 'dark' ? '🌙' : '☀️'
    );
  });
}

// ---------- Mobile Menu ----------
function initMobileMenu() {
  const menuBtn = $.get(CONFIG.selectors.menuBtn);
  const navLinks = $.get(CONFIG.selectors.navLinks);
  if (!menuBtn || !navLinks) return;

  // Create or retrieve backdrop element
  let backdrop = document.querySelector('.nav-backdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.className = 'nav-backdrop';
    document.body.appendChild(backdrop);
  }

  const toggleMenu = (force) => {
    const isOpen = force !== undefined ? force : !navLinks.classList.contains('show');
    navLinks.classList.toggle('show', isOpen);
    backdrop.classList.toggle('show', isOpen);
    menuBtn.setAttribute('aria-expanded', isOpen);
    document.body.style.overflow = isOpen ? 'hidden' : '';

    // Focus trapping
    if (isOpen) {
      const focusable = navLinks.querySelectorAll('a[href], button');
      if (focusable.length) focusable[0].focus();
    }
  };

  $.on(menuBtn, 'click', () => toggleMenu());
  $.on(backdrop, 'click', () => toggleMenu(false));

  const navCloseBtn = $.get('#navCloseBtn', navLinks);
  if (navCloseBtn) {
    $.on(navCloseBtn, 'click', () => toggleMenu(false));
  }

  $.getAll('a', navLinks).forEach(link => {
    $.on(link, 'click', () => toggleMenu(false));
  });

  // Close when clicking outside the menu and the toggle
  $.on(document, 'click', (e) => {
    if (navLinks.classList.contains('show') &&
      !navLinks.contains(e.target) &&
      !menuBtn.contains(e.target)) {
      toggleMenu(false);
    }
  });

  $.on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && navLinks.classList.contains('show')) {
      toggleMenu(false);
      menuBtn.focus();
    }
    // Tab trapping inside menu
    if (navLinks.classList.contains('show') && e.key === 'Tab') {
      const focusable = navLinks.querySelectorAll('a[href], button');
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  let resizeTimer;
  $.on(window, 'resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.innerWidth > CONFIG.mobileMenuBreakpoint && navLinks.classList.contains('show')) {
        toggleMenu(false);
      }
    }, 100);
  });
}

// ---------- Active Navigation ----------
function initActiveNav() {
  const currentPage = Page.getCurrentPage();
  $.getAll('.nav-links a').forEach(link => {
    let href = link.getAttribute('href');
    if (!href || href.startsWith('#')) return;

    let linkPage = '';
    try {
      const url = new URL(href, window.location.href);
      linkPage = url.pathname.split('/').pop() || 'index.html';
    } catch {
      linkPage = href.split('/').pop() || 'index.html';
    }
    if (!linkPage) linkPage = 'index.html';

    const isActive = (linkPage === currentPage);
    link.classList.toggle('active', isActive);
    if (isActive) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function initSmoothScroll() {
  if (prefersReducedMotion()) return;
  $.getAll('a[href^="#"]').forEach(anchor => {
    $.on(anchor, 'click', (e) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      try {
        const targetEl = document.querySelector(targetId);
        if (targetEl) {
          e.preventDefault();
          targetEl.scrollIntoView({ behavior: CONFIG.smoothScrollBehavior, block: 'start' });
          history.pushState(null, null, targetId);
        }
      } catch (_) { }
    });
  });
}

function initScrollToTop() {
  const btn = $.get(CONFIG.selectors.scrollTop);
  if (!btn) return;
  const circle = $.get('#scrollProgressCircle');

  let ticking = false;
  const updateScroll = () => {
    const scrollY = window.scrollY;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    btn.classList.toggle('visible', scrollY > 280);

    if (circle && docH > 0) {
      const scrollPercent = Math.min(Math.max((scrollY / docH) * 100, 0), 100);
      circle.style.strokeDashoffset = (100 - scrollPercent).toFixed(1);
    }
    ticking = false;
  };

  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(updateScroll);
      ticking = true;
    }
  };

  $.on(window, 'scroll', onScroll, { passive: true });
  updateScroll();

  $.on(btn, 'click', () => {
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : CONFIG.smoothScrollBehavior });
  });

  $.on(btn, 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : CONFIG.smoothScrollBehavior });
    }
  });
}

// ---------- Skip Link ----------
function initSkipLink() {
  const skip = $.get('.skip-link');
  if (!skip) return;
  $.on(skip, 'click', (e) => {
    const target = $.get(skip.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    target.setAttribute('tabindex', '-1');
    target.focus();
    // Remove tabindex on blur, not synchronously, or focus drops to <body>
    target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
  });
}

// ---------- Search & Filter ----------
const Articles = {
  elements: null,
  debounceTimer: null,

  init() {
    if (!Page.isHome()) return;
    this.elements = {
      container: $.get(CONFIG.selectors.cardsContainer),
      search: $.get(CONFIG.selectors.searchInput),
      filters: $.get(CONFIG.selectors.filterButtons)
    };
    if (!this.elements.container) return;

    // Trim posts data and precompute search text
    state.posts = POSTS.map(p => ({
      ...p,
      title: p.title.trim(),
      excerpt: p.excerpt.trim(),
      category: p.category.trim(),
      link: p.link.trim(),
      searchText: `${p.title} ${p.excerpt} ${p.category}`.toLowerCase()
    }));

    if (state.posts.length === 0) {
      $.setHtml(this.elements.container, '<p class="empty-msg">No articles yet. Check back soon!</p>');
      return;
    }

    this.restoreFromUrl();
    this.renderFilters();
    this.renderCards();
    this.bindEvents();
    // renderCards() already announces the filtered count
  },

  renderFilters() {
    if (!this.elements.filters) return;
    const categories = ['all', ...new Set(state.posts.map(p => p.category)), 'saved'];
    this.elements.filters.innerHTML = categories.map((cat) => {
      let label = cat;
      if (cat === 'all') label = 'All';
      else if (cat === 'saved') label = '⭐ Saved';
      return `
        <button class="filter-btn${cat === state.activeCategory ? ' active' : ''}"
                data-category="${escapeHTML(cat)}"
                role="tab"
                aria-selected="${cat === state.activeCategory}"
                id="tab-${escapeHTML(cat)}"
                tabindex="${cat === state.activeCategory ? 0 : -1}">
          ${escapeHTML(label)}
        </button>
      `;
    }).join('');
  },

  getFilteredPosts() {
    const term = state.searchTerm.toLowerCase().trim();
    return state.posts.filter(post => {
      const tagsStr = (post.tags || []).join(' ').toLowerCase();
      const matchesSearch = !term || post.searchText.includes(term) || tagsStr.includes(term);
      let matchesCategory = false;
      if (state.activeCategory === 'all') {
        matchesCategory = true;
      } else if (state.activeCategory === 'saved') {
        matchesCategory = Bookmarks.has(post.link);
      } else {
        matchesCategory = post.category === state.activeCategory;
      }
      return matchesSearch && matchesCategory;
    });
  },

  highlightMatch(text, query) {
    if (!query || !query.trim()) return escapeHTML(text);
    const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    return escapeHTML(text).replace(regex, '<mark class="search-highlight">$1</mark>');
  },

  createCardElement(post) {
    const isExternal = post.link.startsWith('http');
    const targetAttr = isExternal ? 'target="_blank" rel="noopener noreferrer" aria-label="Opens in a new tab"' : '';

    const dateFormatted = post.date
      ? new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
      : '';

    const highlightedTitle = this.highlightMatch(post.title, state.searchTerm);
    const highlightedExcerpt = this.highlightMatch(post.excerpt, state.searchTerm);

    const tagsHtml = post.tags && post.tags.length ? `
      <div class="card-tags">
        ${post.tags.map(t => `<button type="button" class="tag-pill${state.searchTerm.toLowerCase().includes(t.toLowerCase()) ? ' active' : ''}" data-tag="${escapeHTML(t)}">#${escapeHTML(t)}</button>`).join('')}
      </div>
    ` : '';

    const isBookmarked = Bookmarks.has(post.link);

    let catIcon = '';
    const catLower = (post.category || '').toLowerCase();
    if (catLower.includes('java')) catIcon = '<img src="assets/icons/java.png" alt="" class="badge-icon" width="14" height="14"> ';
    else if (catLower.includes('web')) catIcon = '<img src="assets/icons/html5.png" alt="" class="badge-icon" width="14" height="14"> ';
    else if (catLower.includes('research') || catLower.includes('islam')) catIcon = '<img src="assets/icons/quran.png" alt="" class="badge-icon" width="14" height="14"> ';

    // Cards render at ~600px, so offer the compact 800px variant (generated by
    // tools/optimize-images.ps1) and let the browser keep the full image for
    // wide or high-density viewports.
    const bannerSrcset = /\.jpg$/i.test(post.banner || '')
      ? ` srcset="${escapeHTML(post.banner.replace(/\.jpg$/i, '-800.jpg'))} 800w, ${escapeHTML(post.banner)} 1376w" sizes="(max-width: 700px) 100vw, 600px"`
      : '';

    const bannerHtml = post.banner ? `
      <div class="card-banner-box">
        <img src="${escapeHTML(post.banner)}" alt="${escapeHTML(post.title)}" class="card-banner-img" loading="lazy" width="600" height="338"${bannerSrcset}>
        <div class="card-banner-overlay"></div>
        <span class="card-banner-category">${catIcon}${escapeHTML(post.category)}</span>
        <div class="card-banner-actions">
          <button type="button" class="card-bookmark-btn ${isBookmarked ? 'bookmarked' : ''}" data-url="${escapeHTML(post.link)}" data-title="${escapeHTML(post.title)}" title="${isBookmarked ? 'Remove bookmark' : 'Save article'}" aria-label="Bookmark article">
            <img src="assets/icons/bookmark.png" alt="" class="btn-icon" width="14" height="14"> <span>${isBookmarked ? 'Saved' : 'Save'}</span>
          </button>
          <button type="button" class="card-share-btn" data-url="${escapeHTML(post.link)}" title="Copy article link" aria-label="Copy article link">
            <img src="assets/icons/share.png" alt="" class="btn-icon" width="14" height="14"> <span>Share</span>
          </button>
        </div>
      </div>
    ` : '';

    const article = document.createElement('article');
    article.className = 'card reveal revealed';
    article.innerHTML = `
      ${bannerHtml}
      <div class="card-body">
        ${!post.banner ? `<span class="category">${catIcon}${escapeHTML(post.category)}</span>` : ''}
        ${(dateFormatted || post.readTime) ? `
        <div class="card-meta">
          ${dateFormatted ? `<span><img src="assets/icons/calendar.png" alt="" class="meta-icon" width="14" height="14"> ${escapeHTML(dateFormatted)}</span>` : ''}
          ${post.readTime ? `<span><img src="assets/icons/clock.png" alt="" class="meta-icon" width="14" height="14"> ${escapeHTML(post.readTime)}</span>` : ''}
        </div>` : ''}
        <h3><a href="${escapeHTML(post.link)}" ${targetAttr}>${highlightedTitle}</a></h3>
        <p>${highlightedExcerpt}</p>
        ${tagsHtml}
      </div>
      <div class="card-footer">
        <a href="${escapeHTML(post.link)}" ${targetAttr} class="read-more">Read More →</a>
        <button type="button" class="card-preview-btn" data-link="${escapeHTML(post.link)}" title="Quick Key Takeaways" aria-label="Quick Key Takeaways">⚡ Preview</button>
      </div>
    `;
    return article;
  },

  renderCards() {
    if (!this.elements.container) return;
    const filtered = this.getFilteredPosts();

    if (filtered.length === 0) {
      const msg = state.activeCategory === 'saved'
        ? 'No saved articles yet. Click the ☆ Save button on any article to keep it here for quick reference!'
        : CONFIG.messages.emptySearch;
      $.setHtml(this.elements.container, `<p class="empty-msg" role="status">${escapeHTML(msg)}</p>`);
      this.announceResults(0);
      this.updateCountBadge(0, state.posts.length);
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered.forEach(post => {
      // Append the element directly to the fragment
      fragment.appendChild(this.createCardElement(post));
    });

    this.elements.container.innerHTML = '';
    this.elements.container.appendChild(fragment);
    this.announceResults(filtered.length);
    this.updateCountBadge(filtered.length, state.posts.length);
  },

  updateCountBadge(shown, total) {
    const badge = $.get('#articleCountBadge');
    if (!badge) return;
    if (shown === total) {
      badge.textContent = `${total} article${total !== 1 ? 's' : ''}`;
    } else {
      badge.textContent = `${shown} of ${total}`;
    }
  },

  setupSearch() {
    if (!this.elements.search) return;

    const wrapper = $.get('#searchWrapper');
    const clearBtn = $.get('#searchClear');
    const matchCount = $.get('#searchMatchCount');
    const dropdown = $.get('#searchDropdown');
    const suggestChips = $.getAll('.search-suggest-chip');
    let selectedIndex = -1;

    const updateMatchCount = (count, hasTerm) => {
      if (!matchCount) return;
      if (hasTerm) {
        matchCount.textContent = `${count} found`;
        matchCount.classList.add('visible');
      } else {
        matchCount.textContent = '';
        matchCount.classList.remove('visible');
      }
    };

    // Search dropdown thumbnails. Prefer the compact 800px banner variant so the
    // full-size file is not downloaded again just for a small thumbnail.
    const dropThumbImg = (banner) => {
      const bannerPath = banner || 'assets/banners/hero-banner.jpg';
      const src = escapeHTML(bannerPath);
      const srcset = bannerPath.endsWith('.jpg')
        ? ` srcset="${escapeHTML(bannerPath.slice(0, -4) + '-800.jpg')} 800w, ${src} 1376w" sizes="48px"`
        : '';
      return `<img src="${src}" alt="" class="search-drop-thumb"${srcset}>`;
    };

    const renderDropdown = (query) => {
      if (!dropdown) return;
      const term = (query || '').trim().toLowerCase();

      if (!term) {
        dropdown.innerHTML = `
          <div class="search-drop-header">⚡ Featured Guides &amp; Research</div>
          ${state.posts.map((p, idx) => `
            <a href="${escapeHTML(p.link)}" class="search-drop-item" data-index="${idx}">
              ${dropThumbImg(p.banner)}
              <div class="search-drop-info">
                <div class="search-drop-title">${escapeHTML(p.title)}</div>
                <div class="search-drop-meta">
                  <span class="search-drop-badge">${escapeHTML(p.category)}</span>
                  <span>${escapeHTML(p.readTime || '')}</span>
                </div>
              </div>
            </a>
          `).join('')}
          <div class="search-drop-footer">
            <span>Tip: Press <kbd>/</kbd> or <kbd>Ctrl K</kbd> anywhere to search</span>
            <span>ESC to close</span>
          </div>
        `;
        dropdown.classList.add('active');
        selectedIndex = -1;
        return;
      }

      const matches = state.posts.filter(p => p.searchText.includes(term));

      if (matches.length === 0) {
        dropdown.innerHTML = `
          <div style="padding: 16px; text-align: center; color: var(--muted); font-size: 13.5px;">
            <p style="margin-bottom: 4px; font-weight: 700; color: var(--text);">No matching articles for "${escapeHTML(query)}"</p>
            <p style="margin: 0; font-size: 12px;">Try searching for <strong>Java</strong>, <strong>Qur'an</strong>, or <strong>Web Dev</strong>.</p>
          </div>
        `;
        dropdown.classList.add('active');
        selectedIndex = -1;
        return;
      }

      dropdown.innerHTML = `
        <div class="search-drop-header">${matches.length} article${matches.length !== 1 ? 's' : ''} matching "${escapeHTML(query)}"</div>
        ${matches.map((p, idx) => {
        const highlightedTitle = this.highlightMatch(p.title, query);
        return `
            <a href="${escapeHTML(p.link)}" class="search-drop-item" data-index="${idx}">
              ${dropThumbImg(p.banner)}
              <div class="search-drop-info">
                <div class="search-drop-title">${highlightedTitle}</div>
                <div class="search-drop-meta">
                  <span class="search-drop-badge">${escapeHTML(p.category)}</span>
                  <span>${escapeHTML(p.readTime || '')}</span>
                </div>
              </div>
            </a>
          `;
      }).join('')}
        <div class="search-drop-footer">
          <span>↑↓ navigate • ↵ open</span>
          <span>ESC to close</span>
        </div>
      `;
      dropdown.classList.add('active');
      selectedIndex = -1;
    };

    const closeDropdown = () => {
      if (dropdown) dropdown.classList.remove('active');
      selectedIndex = -1;
    };

    // Search input typing with debounce
    $.on(this.elements.search, 'input', (e) => {
      const val = e.target.value;
      const hasVal = !!val.trim();

      if (wrapper) wrapper.classList.toggle('has-query', hasVal);
      if (clearBtn) clearBtn.classList.toggle('visible', hasVal);

      clearTimeout(this.debounceTimer);
      this.debounceTimer = setTimeout(() => {
        state.searchTerm = val;
        this.renderCards();
        this.syncUrl();
        const filtered = this.getFilteredPosts();
        updateMatchCount(filtered.length, hasVal);
        renderDropdown(val);
      }, CONFIG.searchDebounceMs);
    });

    // Open dropdown on focus
    $.on(this.elements.search, 'focus', () => {
      renderDropdown(this.elements.search.value);
    });

    // Clear button click
    if (clearBtn) {
      $.on(clearBtn, 'click', () => {
        if (this.elements.search) {
          this.elements.search.value = '';
          state.searchTerm = '';
          clearBtn.classList.remove('visible');
          if (wrapper) wrapper.classList.remove('has-query');
          updateMatchCount(0, false);
          closeDropdown();
          this.renderCards();
          this.syncUrl();
          this.elements.search.focus();
        }
      });
    }

    // Keyboard navigation in search and dropdown
    $.on(this.elements.search, 'keydown', (e) => {
      const items = dropdown?.querySelectorAll('.search-drop-item');

      if (e.key === 'ArrowDown') {
        if (items && items.length) {
          e.preventDefault();
          selectedIndex = (selectedIndex + 1) % items.length;
          items.forEach((item, idx) => item.classList.toggle('selected', idx === selectedIndex));
          items[selectedIndex]?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        if (items && items.length) {
          e.preventDefault();
          selectedIndex = (selectedIndex - 1 + items.length) % items.length;
          items.forEach((item, idx) => item.classList.toggle('selected', idx === selectedIndex));
          items[selectedIndex]?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        if (items && selectedIndex >= 0 && items[selectedIndex]) {
          e.preventDefault();
          items[selectedIndex].click();
        } else {
          closeDropdown();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeDropdown();
        if (this.elements.search.value) {
          this.elements.search.value = '';
          state.searchTerm = '';
          clearBtn?.classList.remove('visible');
          wrapper?.classList.remove('has-query');
          updateMatchCount(0, false);
          this.renderCards();
          this.syncUrl();
        }
        this.elements.search.blur();
      }
    });

    // Close dropdown on click outside
    $.on(document, 'click', (e) => {
      if (wrapper && !wrapper.contains(e.target)) {
        closeDropdown();
      }
    });

    // Trending topic suggestion chips
    suggestChips.forEach(chip => {
      $.on(chip, 'click', () => {
        const query = chip.dataset.search;
        if (!query) return;
        this.elements.search.value = query;
        state.searchTerm = query;
        if (wrapper) wrapper.classList.add('has-query');
        if (clearBtn) clearBtn.classList.add('visible');
        this.renderCards();
        this.syncUrl();
        const filtered = this.getFilteredPosts();
        updateMatchCount(filtered.length, true);
        closeDropdown();

        const articlesSection = $.get('#articles');
        if (articlesSection) {
          articlesSection.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      });
    });

    // NOTE: The global "/" shortcut now lives in initGlobalSearchShortcut() so it
    // works on every page, not just the homepage. Do not re-add a handler here.
  },

  bindEvents() {
    if (!this.elements.filters) return;

    // Event delegation for filter buttons
    $.on(this.elements.filters, 'click', (e) => {
      const btn = e.target.closest('.filter-btn');
      if (!btn) return;

      $.getAll('.filter-btn', this.elements.filters).forEach(b => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
        b.setAttribute('tabindex', '-1');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      btn.setAttribute('tabindex', '0');
      btn.focus();

      state.activeCategory = btn.dataset.category;
      this.renderCards();
      this.syncUrl();
      safeStorage.set('localStorage', 'activeCategory', state.activeCategory);
      if (typeof updateQuickTopicPills === 'function') updateQuickTopicPills(state.activeCategory);
    });

    // Keyboard navigation for tabs
    const filterBtns = () => $.getAll('.filter-btn', this.elements.filters);
    $.on(this.elements.filters, 'keydown', (e) => {
      const btns = filterBtns();
      const currentIndex = Array.from(btns).findIndex(b => b === document.activeElement);
      if (currentIndex === -1) return;

      let nextIndex = currentIndex;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        nextIndex = (currentIndex + 1) % btns.length;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        nextIndex = (currentIndex - 1 + btns.length) % btns.length;
      } else if (e.key === 'Home') {
        e.preventDefault();
        nextIndex = 0;
      } else if (e.key === 'End') {
        e.preventDefault();
        nextIndex = btns.length - 1;
      }

      if (nextIndex !== currentIndex) {
        btns[nextIndex].focus();
        btns[nextIndex].click();
      }
    });

    // Delegation for tag pills, bookmark buttons, and card share buttons
    $.on(this.elements.container, 'click', async (e) => {
      const tagBtn = e.target.closest('.tag-pill');
      if (tagBtn) {
        const tag = tagBtn.dataset.tag;
        if (tag) {
          state.searchTerm = tag;
          if (this.elements.search) {
            this.elements.search.value = tag;
            const clearBtn = $.get('#searchClear');
            if (clearBtn) clearBtn.classList.add('visible');
          }
          this.renderCards();
          this.syncUrl();
          showToast(`Filtered by #${tag}`, '🏷️');
        }
        return;
      }

      const bookmarkBtn = e.target.closest('.card-bookmark-btn');
      if (bookmarkBtn) {
        const url = bookmarkBtn.dataset.url;
        const title = bookmarkBtn.dataset.title;
        const isNowBookmarked = Bookmarks.toggle(url, title);
        bookmarkBtn.classList.toggle('bookmarked', isNowBookmarked);
        bookmarkBtn.innerHTML = `<img src="assets/icons/bookmark.png" alt="" class="btn-icon" width="14" height="14"> <span>${isNowBookmarked ? 'Saved' : 'Save'}</span>`;
        bookmarkBtn.title = isNowBookmarked ? 'Remove bookmark' : 'Save article';
        if (state.activeCategory === 'saved') {
          this.renderCards();
        }
        return;
      }

      const shareBtn = e.target.closest('.card-share-btn');
      if (shareBtn) {
        const relUrl = shareBtn.dataset.url;
        const fullUrl = new URL(relUrl, window.location.origin).href;
        const copied = await copyToClipboard(fullUrl);
        if (copied) {
          showToast('Article link copied to clipboard!', '<img src="assets/icons/share.png" width="16" height="16" alt="">');
        } else {
          showToast('Could not copy link', '⚠️');
        }
      }
    });

    this.setupSearch();
  },

  syncUrl() {
    const url = new URL(window.location);
    if (state.activeCategory !== 'all') {
      url.searchParams.set('category', state.activeCategory);
    } else {
      url.searchParams.delete('category');
    }
    if (state.searchTerm) {
      url.searchParams.set('q', state.searchTerm);
    } else {
      url.searchParams.delete('q');
    }
    history.replaceState(null, '', url);
  },

  restoreFromUrl() {
    const params = new URLSearchParams(window.location.search);
    // Include saved in valid categories
    const validCategories = new Set(['all', ...new Set(state.posts.map(p => p.category)), 'saved']);
    const savedCategory = safeStorage.get('localStorage', 'activeCategory');
    const requested = params.get('category') || savedCategory;
    state.activeCategory = validCategories.has(requested) ? requested : 'all';
    state.searchTerm = params.get('q') || '';
    if (this.elements.search) this.elements.search.value = state.searchTerm;
    if (typeof updateQuickTopicPills === 'function') updateQuickTopicPills(state.activeCategory);
  },

  announceResults(count) {
    let announcer = $.get('#search-announcer');
    if (!announcer) {
      announcer = document.createElement('div');
      announcer.id = 'search-announcer';
      announcer.setAttribute('aria-live', 'polite');
      announcer.setAttribute('aria-atomic', 'true');
      announcer.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden;';
      document.body.appendChild(announcer);
    }
    $.setText(announcer, `${count} article${count !== 1 ? 's' : ''} found`);
  },

  setCategory(category) {
    if (!this.elements || !this.elements.filters) return;
    const btn = $.get(`.filter-btn[data-category="${category}"]`, this.elements.filters);
    if (btn) {
      btn.click();
    } else {
      state.activeCategory = category;
      this.renderCards();
      this.syncUrl();
      if (typeof updateQuickTopicPills === 'function') updateQuickTopicPills(state.activeCategory);
    }
  },

  destroy() {
    clearTimeout(this.debounceTimer);
  }
};

// ---------- Contact Form ----------
function initContactForm() {
  const form = $.get(CONFIG.selectors.contactForm);
  const status = $.get(CONFIG.selectors.formStatus);
  if (!form) return;

  const validateField = (field) => {
    if (!field.validity.valid) {
      field.setAttribute('aria-invalid', 'true');
      field.style.borderColor = 'var(--error, #ef4444)';
    } else {
      field.removeAttribute('aria-invalid');
      field.style.borderColor = '';
    }
  };

  $.getAll('input, textarea', form).forEach(field => {
    $.on(field, 'blur', () => validateField(field));
    $.on(field, 'input', () => {
      field.style.borderColor = '';
      field.removeAttribute('aria-invalid');
    });
  });

  $.on(form, 'submit', (e) => {
    e.preventDefault();

    const nameInput = $.get('#name', form);
    const emailInput = $.get('#email', form);
    const subjectInput = $.get('#subject', form);
    const messageInput = $.get('#message', form);

    const name = nameInput ? nameInput.value.trim() : '';
    const email = emailInput ? emailInput.value.trim() : '';
    const subject = subjectInput ? subjectInput.value.trim() : '';
    const message = messageInput ? messageInput.value.trim() : '';

    if (!name || !email || !message) {
      if (status) {
        status.innerHTML = '<div style="color:var(--danger, #ef4444); padding:10px 14px; background:rgba(239,68,68,0.1); border-radius:8px; margin-top:14px; font-weight:600;">⚠️ Please fill in all required fields (Name, Email, Message).</div>';
      }
      return;
    }

    const recipient = 'zahiruddin44044@gmail.com';
    const emailSubject = subject || `Website Message from ${name}`;
    const formattedBody = `Name: ${name}\nEmail: ${email}\nSubject: ${emailSubject}\n\nMessage:\n${message}\n\n---\nSent via Ruqyah (heynuo.github.io/Ruqyah.io)`;
    const mailtoUrl = `mailto:${recipient}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(formattedBody)}`;

    // Trigger user mail client directly
    window.location.href = mailtoUrl;

    if (status) {
      status.innerHTML = `
        <div style="margin-top:16px; padding:16px; border-radius:12px; background:rgba(37,99,235,0.08); border:1px solid rgba(37,99,235,0.25);">
          <div style="font-weight:700; color:var(--primary); font-size:0.95rem; margin-bottom:6px;">✅ Message Prepared & Ready to Send!</div>
          <p style="font-size:0.86rem; color:var(--text); line-height:1.45; margin-bottom:12px;">
            Your default email application has been launched with your message pre-filled. To ensure zero third-party tracking, messages are delivered directly to <strong>${recipient}</strong>.
          </p>
          <div style="display:flex; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="copySubmittedDraftBtn" style="padding:6px 14px; font-size:0.82rem;">
              📋 Copy Draft to Clipboard
            </button>
            <a href="${mailtoUrl}" class="btn btn-secondary" style="padding:6px 14px; font-size:0.82rem;">
              ✉️ Re-open Mail Client
            </a>
          </div>
        </div>
      `;

      const copyBtn = $.get('#copySubmittedDraftBtn');
      if (copyBtn) {
        $.on(copyBtn, 'click', async () => {
          const copied = await copyToClipboard(formattedBody);
          if (copied) {
            showToast('Formatted draft copied to clipboard!', '📋');
          } else {
            showToast('Draft ready to send via email', '✉️');
          }
        });
      }
    }

    safeStorage.remove('localStorage', 'heynuo_contact_draft');
    showToast('Mail client opened! You can also copy your draft.', '✉️', 4000);
  });
}

// ---------- Contact Page Enhancements (Subject Pills, Char Counter, Presence Clock, Drafts, FAQ) ----------
function initContactEnhancements() {
  // 1. Topic Pills
  const subjectInput = $.get('#subject');
  const messageInput = $.get('#message');
  const pills = $.getAll('.quick-subject-pill');
  const topicHint = $.get('#topicHint');

  if (pills.length && subjectInput) {
    pills.forEach(pill => {
      $.on(pill, 'click', () => {
        pills.forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const topicText = pill.dataset.topic || pill.textContent.trim();
        subjectInput.value = topicText;
        subjectInput.style.borderColor = 'var(--primary)';
        setTimeout(() => { subjectInput.style.borderColor = ''; }, 600);
        if (topicHint) {
          topicHint.textContent = `Selected: ${pill.textContent.trim()}`;
        }
        messageInput?.focus();
        showToast(`Topic selected: ${pill.textContent.trim()}`, '⚡');
      });
    });
  }

  // 2. Live Character Counter & Draft Preservation
  if (messageInput) {
    const charCount = $.get('#charCount');
    const charBar = $.get('#charBar');
    const clearDraftBtn = $.get('#clearDraftBtn');
    const nameInput = $.get('#name');
    const emailInput = $.get('#email');
    const maxChars = 500;

    const updateCounter = () => {
      const len = messageInput.value.length;
      if (charCount) charCount.textContent = len;
      if (charBar) {
        const pct = Math.min((len / maxChars) * 100, 100);
        charBar.style.width = `${pct}%`;
        charBar.classList.toggle('warning', len >= 400 && len < 480);
        charBar.classList.toggle('danger', len >= 480);
      }
    };

    // Restore draft if present
    try {
      const savedDraft = safeStorage.get('localStorage', 'heynuo_contact_draft');
      if (savedDraft) {
        const data = JSON.parse(savedDraft);
        if (data.name && nameInput && !nameInput.value) nameInput.value = data.name;
        if (data.email && emailInput && !emailInput.value) emailInput.value = data.email;
        if (data.subject && subjectInput && !subjectInput.value) subjectInput.value = data.subject;
        if (data.message && !messageInput.value) messageInput.value = data.message;
        updateCounter();
      }
    } catch (_) { }

    const saveDraft = () => {
      try {
        safeStorage.set('localStorage', 'heynuo_contact_draft', JSON.stringify({
          name: nameInput?.value || '',
          email: emailInput?.value || '',
          subject: subjectInput?.value || '',
          message: messageInput.value || ''
        }));
      } catch (_) { }
    };

    $.on(messageInput, 'input', () => {
      updateCounter();
      saveDraft();
    });
    if (nameInput) $.on(nameInput, 'input', saveDraft);
    if (emailInput) $.on(emailInput, 'input', saveDraft);
    if (subjectInput) $.on(subjectInput, 'input', saveDraft);

    updateCounter();

    // Clear Draft handler
    if (clearDraftBtn) {
      $.on(clearDraftBtn, 'click', (e) => {
        e.preventDefault();
        if (messageInput.value || subjectInput?.value || nameInput?.value) {
          if (confirm('Clear your current message draft?')) {
            if (messageInput) messageInput.value = '';
            if (subjectInput) subjectInput.value = '';
            if (nameInput) nameInput.value = '';
            if (emailInput) emailInput.value = '';
            pills.forEach(p => p.classList.remove('active'));
            if (topicHint) topicHint.textContent = 'Auto-tailors your subject line';
            updateCounter();
            safeStorage.remove('localStorage', 'heynuo_contact_draft');
            showToast('Draft cleared', '🗑️');
          }
        }
      });
    }

    // Clear saved draft on form submit
    const form = $.get('#contact-form');
    if (form) {
      $.on(form, 'submit', () => {
        safeStorage.remove('localStorage', 'heynuo_contact_draft');
      });
    }
  }

  // 3. Keyboard Shortcut (Ctrl+Enter or Cmd+Enter to send)
  const contactForm = $.get('#contact-form');
  if (contactForm) {
    $.on(contactForm, 'keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (typeof contactForm.requestSubmit === 'function') {
          contactForm.requestSubmit();
        } else {
          contactForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
      }
    });
  }

  // 4. Live Presence Clock (Dhaka UTC+6)
  const clockEl = $.get('#presenceClock');
  const statusEl = $.get('#presenceStatus');
  if (clockEl || statusEl) {
    const updateClock = () => {
      try {
        const now = new Date();
        if (clockEl) {
          clockEl.textContent = now.toLocaleTimeString('en-US', {
            timeZone: 'Asia/Dhaka',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
          });
        }
        if (statusEl) {
          const hour = parseInt(new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Dhaka',
            hour: 'numeric',
            hour12: false
          }).format(now), 10);

          const isOnline = hour >= 8 && hour < 23;
          if (isOnline) {
            statusEl.className = 'presence-status-badge online';
            statusEl.innerHTML = '<span class="presence-badge-pulse"></span> Usually Active / Fast Response';
          } else {
            statusEl.className = 'presence-status-badge offline';
            statusEl.innerHTML = '<span class="presence-badge-pulse"></span> Away / Resting (Replies in morning)';
          }
        }
      } catch (_) { }
    };
    updateClock();
    setInterval(updateClock, 1000);
  }

  // 5. FAQ Accordion
  const faqQuestions = $.getAll('.faq-question');
  faqQuestions.forEach(btn => {
    $.on(btn, 'click', () => {
      const item = btn.closest('.faq-item');
      if (!item) return;
      const isActive = item.classList.contains('active');

      // Close other open items
      $.getAll('.faq-item').forEach(other => {
        if (other !== item) {
          other.classList.remove('active');
          const q = other.querySelector('.faq-question');
          if (q) q.setAttribute('aria-expanded', 'false');
        }
      });

      // Toggle current item
      item.classList.toggle('active', !isActive);
      btn.setAttribute('aria-expanded', (!isActive).toString());
    });
  });
}

// ---------- About Page Enhancements (Skill Meters & Bio Copy) ----------
function initAboutPage() {
  const skillFills = $.getAll('.skill-meter-fill');
  if (skillFills.length) {
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const fill = entry.target;
            const pct = fill.dataset.pct || '0';
            fill.style.width = `${pct}%`;
            obs.unobserve(fill);
          }
        });
      }, { threshold: 0.2 });

      skillFills.forEach(fill => observer.observe(fill));
    } else {
      skillFills.forEach(fill => {
        fill.style.width = `${fill.dataset.pct || '0'}%`;
      });
    }
  }

  const copyBioBtn = $.get('#copyBioBtn');
  const bioText = $.get('#bioText');
  if (copyBioBtn && bioText) {
    $.on(copyBioBtn, 'click', async () => {
      const text = bioText.textContent.trim();
      const copied = await copyToClipboard(text);
      if (copied) {
        showToast('Short bio copied to clipboard!', '📋');
        copyBioBtn.textContent = '✅ Copied!';
        setTimeout(() => {
          copyBioBtn.textContent = '📋 Copy Bio';
        }, 2000);
      } else {
        showToast('Failed to copy bio', '⚠️');
      }
    });
  }
}

// ---------- IDE-Style Code Blocks & Copy Buttons ----------
function initCodeCopyButtons() {
  const preBlocks = document.querySelectorAll('.prose pre');
  preBlocks.forEach(pre => {
    if (pre.closest('.code-block-wrapper')) return;

    const codeEl = pre.querySelector('code');

    // If pre is inside an interactive demo box, add copy button to demo box header instead of double wrapping
    const demoBox = pre.closest('.code-demo-box');
    if (demoBox) {
      const demoHeader = demoBox.querySelector('.code-demo-header');
      if (demoHeader && !demoHeader.querySelector('.code-demo-copy-btn')) {
        const copyBtn = document.createElement('button');
        copyBtn.className = 'code-demo-copy-btn';
        copyBtn.type = 'button';
        copyBtn.setAttribute('aria-label', 'Copy code to clipboard');
        copyBtn.innerHTML = `<span class="copy-icon">📋</span> <span class="copy-text">Copy</span>`;

        const tabs = demoHeader.querySelector('.code-demo-tabs');
        if (tabs) {
          tabs.parentNode.insertBefore(copyBtn, tabs.nextSibling);
        } else {
          demoHeader.appendChild(copyBtn);
        }

        $.on(copyBtn, 'click', async () => {
          const code = codeEl?.textContent || pre.textContent;
          const copied = await copyToClipboard(code);
          if (copied) {
            copyBtn.classList.add('copied');
            copyBtn.innerHTML = `<span class="copy-icon">✓</span> <span class="copy-text">Copied!</span>`;
            showToast('Code copied to clipboard!', '📋');
            setTimeout(() => {
              copyBtn.classList.remove('copied');
              copyBtn.innerHTML = `<span class="copy-icon">📋</span> <span class="copy-text">Copy</span>`;
            }, 2000);
          } else {
            showToast('Failed to copy', '⚠️');
          }
        });
      }
      return;
    }

    // Detect or infer programming language
    let lang = 'Code';
    if (codeEl) {
      const classList = Array.from(codeEl.classList);
      const langClass = classList.find(c => c.startsWith('language-') || c.startsWith('lang-'));
      if (langClass) {
        lang = langClass.replace(/^(language-|lang-)/, '').toUpperCase();
      } else {
        const text = (codeEl.textContent || '').trim();
        if (text.includes('public class') || text.includes('System.out') || text.includes('void honk()')) lang = 'JAVA';
        else if (text.includes('<article>') || text.includes('<!DOCTYPE') || text.includes('<div>')) lang = 'HTML';
        else if (text.includes('{') && (text.includes('grid-template') || text.includes('display: flex'))) lang = 'CSS';
        else if (text.includes('addEventListener') || text.includes('querySelector') || text.includes('const ')) lang = 'JS';
      }
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'code-block-wrapper';
    pre.parentNode.insertBefore(wrapper, pre);

    const header = document.createElement('div');
    header.className = 'code-block-header';
    header.innerHTML = `
      <div class="code-block-left">
        <div class="code-block-dots" aria-hidden="true">
          <span class="dot dot-red"></span>
          <span class="dot dot-yellow"></span>
          <span class="dot dot-green"></span>
        </div>
        <span class="code-block-lang">${escapeHTML(lang)}</span>
      </div>
      <button class="copy-code-btn" type="button" aria-label="Copy code to clipboard">
        <span class="copy-icon">📋</span> <span class="copy-text">Copy</span>
      </button>
    `;
    wrapper.appendChild(header);
    wrapper.appendChild(pre);

    const copyBtn = header.querySelector('.copy-code-btn');
    const copyText = header.querySelector('.copy-text');
    const copyIcon = header.querySelector('.copy-icon');

    $.on(copyBtn, 'click', async () => {
      const code = codeEl?.textContent || pre.textContent;
      const copied = await copyToClipboard(code);
      if (copied) {
        copyBtn.classList.add('copied');
        if (copyIcon) copyIcon.textContent = '✓';
        if (copyText) copyText.textContent = 'Copied!';
        showToast('Code copied to clipboard!', '📋');
        setTimeout(() => {
          copyBtn.classList.remove('copied');
          if (copyIcon) copyIcon.textContent = '📋';
          if (copyText) copyText.textContent = 'Copy';
        }, 2000);
      } else {
        if (copyText) copyText.textContent = 'Failed';
        setTimeout(() => {
          if (copyText) copyText.textContent = 'Copy';
        }, 2000);
      }
    });
  });
}

// ---------- Article Reading Suite (TOC, Font Size, Share, Bookmark) ----------
function initArticleSuite() {
  const articleEnhanced = $.get('.article-enhanced');
  if (!articleEnhanced) return;

  const prose = $.get('.prose', articleEnhanced);
  if (!prose) return;

  // 1. Restore font size and reading comfort preferences
  const savedFontSize = Number.parseFloat(safeStorage.get('localStorage', 'heynuo-font-size'));
  if (Number.isFinite(savedFontSize) && savedFontSize >= 13 && savedFontSize <= 24) {
    prose.style.fontSize = `${savedFontSize}px`;
  }
  const savedReadingTheme = safeStorage.get('localStorage', 'heynuo-reading-theme');
  if (savedReadingTheme === 'sepia' || savedReadingTheme === 'slate') {
    document.documentElement.setAttribute('data-reading-theme', savedReadingTheme);
  }
  const savedFont = safeStorage.get('localStorage', 'heynuo-reading-font');
  if (savedFont === 'serif') {
    document.body.classList.add('reading-font-serif');
  }

  // 2. Inject Article Reading Toolbar if not already in HTML
  let toolbar = $.get('.article-toolbar', articleEnhanced);
  if (!toolbar) {
    toolbar = document.createElement('div');
    toolbar.className = 'article-toolbar';
    toolbar.innerHTML = `
      <div class="article-toolbar-left">
        <button type="button" class="tool-btn" id="btnShareArticle" title="Copy article link" aria-label="Share article">
          <span>🔗</span> Share
        </button>
        <button type="button" class="tool-btn tool-btn-bookmark" id="btnBookmarkArticle" title="Bookmark article" aria-label="Bookmark article">
          <span class="bookmark-icon">☆</span> <span class="bookmark-text">Bookmark</span>
        </button>
        <button type="button" class="tool-btn" id="btnToggleToc" title="Jump to section" aria-label="Table of contents">
          <span>📖</span> Contents
        </button>
        <button type="button" class="tool-btn" id="btnFocusMode" title="Toggle distraction-free focus mode" aria-label="Focus mode">
          <span>🎯</span> Focus
        </button>
      </div>
      <div class="article-toolbar-right">
        <span class="reading-time-left" id="readingTimeLeft">⏱ reading</span>
        <div class="article-reading-modes" role="group" aria-label="Reading comfort theme">
          <button type="button" class="theme-pill-btn active" data-theme-mode="default" title="Default Theme">Default</button>
          <button type="button" class="theme-pill-btn" data-theme-mode="sepia" title="Sepia Eye Comfort Mode">📜 Sepia</button>
          <button type="button" class="theme-pill-btn" data-theme-mode="slate" title="Slate Night Mode">🌑 Slate</button>
        </div>
        <button type="button" class="tool-btn-sm" id="btnToggleFont" title="Toggle Serif / Sans typography" aria-label="Toggle typography">Serif</button>
        <span class="font-size-label">Text:</span>
        <button type="button" class="tool-btn-sm" id="btnFontDec" title="Decrease font size" aria-label="Smaller text">A−</button>
        <button type="button" class="tool-btn-sm" id="btnFontInc" title="Increase font size" aria-label="Larger text">A+</button>
      </div>
    `;
    const header = $.get('.article-header', articleEnhanced) || prose;
    header.parentNode.insertBefore(toolbar, header.nextSibling);
  }

  // Wire up reading comfort theme pills
  const themePills = $.getAll('.theme-pill-btn', toolbar);
  const currentMode = document.documentElement.getAttribute('data-reading-theme') || 'default';
  themePills.forEach(pill => {
    pill.classList.toggle('active', pill.dataset.themeMode === currentMode);
    $.on(pill, 'click', () => {
      themePills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const mode = pill.dataset.themeMode;
      if (mode === 'default') {
        document.documentElement.removeAttribute('data-reading-theme');
        safeStorage.remove('localStorage', 'heynuo-reading-theme');
        showToast('Default theme restored', '✨');
      } else {
        document.documentElement.setAttribute('data-reading-theme', mode);
        safeStorage.set('localStorage', 'heynuo-reading-theme', mode);
        showToast(mode === 'sepia' ? 'Sepia reading mode active 📜' : 'Slate night mode active 🌑', mode === 'sepia' ? '📜' : '🌑');
      }
    });
  });

  // Wire up font family toggle (Sans vs Serif)
  const fontToggleBtn = $.get('#btnToggleFont', toolbar);
  if (fontToggleBtn) {
    const isSerif = document.body.classList.contains('reading-font-serif');
    fontToggleBtn.textContent = isSerif ? 'Sans' : 'Serif';
    $.on(fontToggleBtn, 'click', () => {
      const nowSerif = document.body.classList.toggle('reading-font-serif');
      fontToggleBtn.textContent = nowSerif ? 'Sans' : 'Serif';
      safeStorage.set('localStorage', 'heynuo-reading-font', nowSerif ? 'serif' : 'sans');
      showToast(nowSerif ? 'Editorial serif font active 🖋️' : 'Clean sans-serif font active 🔤', '🔤');
    });
  }

  // Wire up interactive code demo tabs
  $.getAll('.code-demo-box', articleEnhanced).forEach(demoBox => {
    const tabs = demoBox.querySelectorAll('.code-demo-tab');
    const codePane = demoBox.querySelector('.code-demo-code');
    const outputPane = demoBox.querySelector('.code-demo-output');

    tabs.forEach(tab => {
      $.on(tab, 'click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const view = tab.dataset.view;
        if (view === 'output') {
          if (codePane) codePane.style.display = 'none';
          if (outputPane) outputPane.style.display = 'block';
        } else {
          if (codePane) codePane.style.display = 'block';
          if (outputPane) outputPane.style.display = 'none';
        }
      });
    });
  });

  // Wire up article bookmark button
  const bookmarkArticleBtn = $.get('#btnBookmarkArticle');
  if (bookmarkArticleBtn) {
    const pagePath = Page.getCurrentPage();
    const pageTitle = $.get('h1', articleEnhanced)?.textContent || document.title;
    const isBookmarked = Bookmarks.has(pagePath);
    bookmarkArticleBtn.classList.toggle('bookmarked', isBookmarked);
    const bIcon = bookmarkArticleBtn.querySelector('.bookmark-icon');
    const bText = bookmarkArticleBtn.querySelector('.bookmark-text');
    if (bIcon) bIcon.textContent = isBookmarked ? '★' : '☆';
    if (bText) bText.textContent = isBookmarked ? 'Saved' : 'Bookmark';

    $.on(bookmarkArticleBtn, 'click', () => {
      const isNow = Bookmarks.toggle(pagePath, pageTitle);
      bookmarkArticleBtn.classList.toggle('bookmarked', isNow);
      if (bIcon) bIcon.textContent = isNow ? '★' : '☆';
      if (bText) bText.textContent = isNow ? 'Saved' : 'Bookmark';
    });
  }

  // Bind font size buttons
  const fontDec = $.get('#btnFontDec');
  const fontInc = $.get('#btnFontInc');
  let currentSize = parseFloat(window.getComputedStyle(prose).fontSize) || 16;

  $.on(fontDec, 'click', () => {
    if (currentSize > 13) {
      currentSize = Math.max(13, currentSize - 1);
      prose.style.fontSize = `${currentSize}px`;
      safeStorage.set('localStorage', 'heynuo-font-size', `${currentSize}px`);
      showToast(`Text size: ${currentSize}px`, '🔠');
    }
  });

  $.on(fontInc, 'click', () => {
    if (currentSize < 24) {
      currentSize = Math.min(24, currentSize + 1);
      prose.style.fontSize = `${currentSize}px`;
      safeStorage.set('localStorage', 'heynuo-font-size', `${currentSize}px`);
      showToast(`Text size: ${currentSize}px`, '🔠');
    }
  });

  // Bind share button
  const shareBtn = $.get('#btnShareArticle');
  $.on(shareBtn, 'click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: document.title,
          text: `Check out this guide on Ruqyah: ${document.title}`,
          url: window.location.href
        });
        showToast('Shared successfully!', '✨');
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    const copied = await copyToClipboard(window.location.href);
    if (copied) {
      showToast('Article link copied to clipboard!', '🔗');
    } else {
      showToast('Could not copy link', '⚠️');
    }
  });

  // Wire up Focus Mode
  const focusBtn = $.get('#btnFocusMode');
  let exitBar = $.get('#focusModeExitBar');
  if (!exitBar) {
    exitBar = document.createElement('div');
    exitBar.id = 'focusModeExitBar';
    exitBar.className = 'focus-mode-exit-bar';
    exitBar.innerHTML = `<button type="button" class="btn btn-primary btn-sm" id="btnExitFocus">✕ Exit Focus Mode</button>`;
    document.body.appendChild(exitBar);

    $.on($.get('#btnExitFocus', exitBar), 'click', () => {
      document.body.classList.remove('reading-focus-mode');
      showToast('Focus Mode exited', '📖');
    });
  }

  $.on(focusBtn, 'click', () => {
    const isFocus = document.body.classList.toggle('reading-focus-mode');
    if (isFocus) {
      showToast('Focus Mode on! Press Esc or Exit button to return.', '🎯');
    } else {
      showToast('Focus Mode exited', '📖');
    }
  });

  $.on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('reading-focus-mode')) {
      document.body.classList.remove('reading-focus-mode');
      showToast('Focus Mode exited', '📖');
    }
  });

  // Calculate and update Reading Time Left dynamically
  const proseText = prose.innerText || prose.textContent || '';
  const totalWords = proseText.trim().split(/\s+/).filter(Boolean).length;
  const wordsPerMinute = 200;
  const totalMinutes = Math.max(1, Math.ceil(totalWords / wordsPerMinute));
  const readingTimeEl = $.get('#readingTimeLeft');
  if (readingTimeEl) {
    readingTimeEl.textContent = `⏱ ~${totalMinutes}m left`;
    const updateTimeRemaining = () => {
      const rect = prose.getBoundingClientRect();
      const proseTop = rect.top + window.scrollY;
      const proseHeight = rect.height;
      const scrollPos = window.scrollY - proseTop + window.innerHeight * 0.4;
      const progress = Math.min(Math.max(scrollPos / proseHeight, 0), 1);
      const remainingMinutes = Math.max(0, Math.ceil(totalMinutes * (1 - progress)));
      if (progress >= 0.95) {
        readingTimeEl.textContent = '🎉 Done!';
      } else {
        readingTimeEl.textContent = `⏱ ~${remainingMinutes || 1}m left`;
      }
    };
    window.addEventListener('scroll', updateTimeRemaining, { passive: true });
    updateTimeRemaining();
  }

  // 3. Generate Table of Contents from h2 and h3 headings in .prose
  const headings = Array.from(prose.querySelectorAll('h2, h3'));
  if (headings.length > 1) {
    let tocBox = $.get('#articleTocBox');
    if (!tocBox) {
      tocBox = document.createElement('aside');
      tocBox.id = 'articleTocBox';
      tocBox.className = 'article-toc-box';
      tocBox.setAttribute('aria-label', 'Table of Contents');

      const itemsHtml = headings.map((h, idx) => {
        let id = h.id;
        if (!id) {
          id = `heading-${idx}-${h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
          h.id = id;
        }
        const isH3 = h.tagName.toLowerCase() === 'h3';
        return `<li class="${isH3 ? 'toc-h3' : 'toc-h2'}"><a href="#${id}" class="toc-link" data-target-id="${id}">${escapeHTML(h.textContent.replace(/^[\d\s.\u20E3\uFE0F\uD83D\uDD1F-]+\s*/, ''))}</a></li>`;
      }).join('');

      tocBox.innerHTML = `
        <div class="toc-header" id="tocHeader" role="button" tabindex="0" aria-expanded="true" aria-controls="tocList" title="Click to collapse/expand Table of Contents">
          <span class="toc-title">📖 Table of Contents</span>
          <span class="toc-chevron" aria-hidden="true">▼</span>
        </div>
        <ul class="toc-list" id="tocList">
          ${itemsHtml}
        </ul>
      `;

      toolbar.parentNode.insertBefore(tocBox, toolbar.nextSibling);

      const tocHeader = tocBox.querySelector('#tocHeader');
      const toggleToc = () => {
        const isExpanded = tocHeader.getAttribute('aria-expanded') === 'true';
        tocHeader.setAttribute('aria-expanded', (!isExpanded).toString());
        tocBox.classList.toggle('is-collapsed', isExpanded);
      };
      $.on(tocHeader, 'click', toggleToc);
      $.on(tocHeader, 'keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleToc();
        }
      });
    }

    // Toggle TOC button in toolbar
    const toggleTocBtn = $.get('#btnToggleToc');
    if (toggleTocBtn) {
      $.on(toggleTocBtn, 'click', () => {
        if (tocBox) {
          const isHidden = tocBox.style.display === 'none';
          tocBox.style.display = isHidden ? 'block' : 'none';
          if (isHidden) {
            tocBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      });
    }

    // Smooth scrolling with navbar offset compensation
    const tocLinks = Array.from(document.querySelectorAll('.toc-link'));
    tocLinks.forEach(link => {
      $.on(link, 'click', (e) => {
        const targetId = link.dataset.targetId || link.getAttribute('href')?.replace('#', '');
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          e.preventDefault();
          const navOffset = 84;
          const bodyTop = document.body.getBoundingClientRect().top;
          const elTop = targetEl.getBoundingClientRect().top;
          const targetY = elTop - bodyTop - navOffset;
          window.scrollTo({ top: targetY, behavior: 'smooth' });
          history.pushState(null, '', `#${targetId}`);
        }
      });
    });

    // Scrollspy with IntersectionObserver
    if ('IntersectionObserver' in window && tocLinks.length) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            tocLinks.forEach(link => {
              const matches = (link.dataset.targetId === id) || (link.getAttribute('href') === `#${id}`);
              link.classList.toggle('active', matches);
            });
          }
        });
      }, { rootMargin: '-80px 0px -65% 0px' });

      headings.forEach(h => observer.observe(h));
    }
  }
}

// ---------- Scroll Reveal ----------
function initScrollReveal() {
  if (prefersReducedMotion()) return;
  const elements = document.querySelectorAll('.card, .about-box, .featured-project, .featured-banner, .hero-stat, .hero-showcase, .article-hero-banner');
  elements.forEach(el => el.classList.add('reveal'));

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -40px 0px' });

    elements.forEach(el => observer.observe(el));
  } else {
    elements.forEach(el => el.classList.add('revealed'));
  }
}

// ---------- Obfuscated Email & Copy Feature ----------
function getContactEmail(el) {
  if (el?.dataset?.user && el?.dataset?.domain) {
    return `${el.dataset.user}@${el.dataset.domain}`;
  }
  if (el?.dataset?.email) {
    return el.dataset.email;
  }
  try {
    return atob('emFoaXJ1ZGRpbjQ0MDQ0QGdtYWlsLmNvbQ==');
  } catch (_) {
    return '';
  }
}

function initCopyEmail() {
  const emailBtns = document.querySelectorAll('.copy-email-btn');
  emailBtns.forEach(btn => {
    $.on(btn, 'click', async (e) => {
      e.preventDefault();
      const email = getContactEmail(btn);
      if (!email) return;
      const copied = await copyToClipboard(email);
      if (copied) {
        showToast(`Copied ${email} to clipboard!`, '✉️');
        const origHtml = btn.innerHTML;
        btn.innerHTML = '<span>✓ Copied!</span>';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.innerHTML = origHtml;
          btn.classList.remove('copied');
        }, 2000);
      } else {
        showToast(`Email: ${email}`, '✉️');
      }
    });
  });

  // Dynamically assemble email mailto links and text to prevent raw bot scraping
  const emailLinks = document.querySelectorAll('.dynamic-email-link');
  emailLinks.forEach(link => {
    const email = getContactEmail(link);
    if (!email) return;
    link.href = `mailto:${email}`;
    const textEl = link.querySelector('.dynamic-email-text');
    if (textEl) {
      textEl.textContent = email;
    }
  });
}

// ---------- Reading Progress Bar ----------
function initReadingProgress() {
  const bar = $.get('#readingProgress');
  if (!bar) return;

  // Only show on article pages, not home
  if (Page.isHome()) return;

  let ticking = false;
  const updateProgress = () => {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    if (docH > 0) {
      const progress = Math.min(Math.max(window.scrollY / docH, 0), 1);
      bar.style.transform = `scaleX(${progress})`;
    }
    ticking = false;
  };

  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(updateProgress);
      ticking = true;
    }
  };

  $.on(window, 'scroll', onScroll, { passive: true });
  updateProgress();
}

// ---------- Command Palette (Ctrl+K) ----------
const CommandPalette = {
  backdrop: null,
  input: null,
  resultsContainer: null,
  status: null,
  closeButton: null,
  selectedIndex: 0,
  items: [],
  previousFocus: null,
  previousBodyOverflow: '',

  init() {
    this.createModal();
    this.bindShortcuts();
  },

  createModal() {
    if ($.get('#cmdPalette')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'cmdPalette';
    backdrop.className = 'cmd-palette-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Search the Ruqyah archive');

    backdrop.innerHTML = `
      <div class="cmd-palette-modal">
        <div class="cmd-palette-input-wrap">
          <span class="cmd-palette-icon" aria-hidden="true">🔍</span>
          <input type="search" id="cmdPaletteInput" name="cmdQuery" class="cmd-palette-input" placeholder="Search pages, topics, videos, and guides…" autocomplete="off" aria-label="Search the Ruqyah archive" role="combobox" aria-autocomplete="list" aria-controls="cmdPaletteResults" aria-expanded="false">
          <kbd class="cmd-palette-esc-badge">ESC</kbd>
          <button type="button" class="cmd-palette-close" aria-label="Close search" title="Close search">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div class="cmd-palette-results" id="cmdPaletteResults" role="listbox"></div>
        <div class="sr-only" id="cmdPaletteStatus" role="status" aria-live="polite"></div>
        <div class="cmd-palette-footer">
          <div class="cmd-palette-hints">
            <span class="cmd-palette-hint"><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
            <span class="cmd-palette-hint"><kbd>↵</kbd> Open</span>
            <span class="cmd-palette-hint"><kbd>ESC</kbd> Close</span>
          </div>
          <span class="cmd-palette-badge">Ruqyah Search</span>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);
    this.backdrop = backdrop;
    this.input = backdrop.querySelector('#cmdPaletteInput');
    this.resultsContainer = backdrop.querySelector('#cmdPaletteResults');
    this.status = backdrop.querySelector('#cmdPaletteStatus');
    this.closeButton = backdrop.querySelector('.cmd-palette-close');

    // Close when clicking outside modal
    $.on(backdrop, 'click', (e) => {
      if (e.target === backdrop) this.close();
    });

    $.on(this.closeButton, 'click', () => this.close());

    $.on(backdrop, 'keydown', (e) => {
      if (e.key !== 'Tab') return;
      const focusable = [...backdrop.querySelectorAll('input:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')]
        .filter(el => el.getClientRects().length > 0);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    // Search input typing
    $.on(this.input, 'input', () => {
      this.search(this.input.value);
    });

    // Keyboard navigation within modal
    $.on(this.input, 'keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        this.navigate(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        this.navigate(-1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.selectCurrent();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      }
    });
  },

  bindShortcuts() {
    // Global hotkey: Ctrl+K or Cmd+K
    $.on(document, 'keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        this.toggle();
      } else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !this.isEditableTarget(e.target)) {
        e.preventDefault();
        this.open();
      } else if (e.key === 'Escape' && this.isOpen()) {
        e.preventDefault();
        this.close();
      }
    });

    // Navbar and Footer search button triggers
    const searchTriggers = $.getAll('#navSearchBtn, #footerSearchTrigger, #mobileNavSearchBtn');
    searchTriggers.forEach(btn => {
      $.on(btn, 'click', (e) => {
        e.preventDefault();
        this.open();
      });
    });
  },

  isEditableTarget(target) {
    return Boolean(target && (
      target.isContentEditable ||
      target.closest?.('input, textarea, select, [role="textbox"]')
    ));
  },

  isOpen() {
    return this.backdrop?.classList.contains('open');
  },

  open() {
    if (!this.backdrop) this.createModal();
    if (!this.isOpen()) {
      this.previousFocus = document.activeElement;
      this.previousBodyOverflow = document.body.style.overflow;
    }
    this.backdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
    this.input.setAttribute('aria-expanded', 'true');
    this.input.value = '';
    this.search('');
    setTimeout(() => { if (this.isOpen()) this.input.focus(); }, 50);
  },

  close() {
    if (!this.backdrop || !this.isOpen()) return;
    this.backdrop.classList.remove('open');
    this.input?.setAttribute('aria-expanded', 'false');
    this.input?.removeAttribute('aria-activedescendant');
    document.body.style.overflow = this.previousBodyOverflow || '';
    const previousFocusIsVisible = this.previousFocus?.isConnected &&
      this.previousFocus !== document.body &&
      this.previousFocus !== document.documentElement &&
      this.previousFocus.getClientRects().length > 0;
    const navSearch = $.get('#navSearchBtn');
    const focusTarget = previousFocusIsVisible
      ? this.previousFocus
      : (navSearch?.getClientRects().length ? navSearch : $.get('#heynuo-mobile-menu-btn'));
    this.previousFocus = null;
    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
  },

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  },

  getStaticActions() {
    return [
      {
        id: 'act-theme',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'Toggle Dark / Light Mode',
        subtitle: 'Switch theme appearance with smooth transition',
        icon: '🌓',
        kbd: 'T',
        tag: 'Theme',
        run: () => {
          const btn = $.get('#theme-toggle');
          if (btn) btn.click();
        }
      },
      {
        id: 'act-quran-toggle',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'Play / Pause Quran Player',
        subtitle: 'Continuous auto-listening reciter dock',
        icon: '🎵',
        kbd: 'Space',
        tag: 'Audio',
        run: () => {
          if (window.QuranPlayer && typeof window.QuranPlayer.togglePlay === 'function') {
            window.QuranPlayer.togglePlay();
          } else {
            showToast('Quran Player is available across the site', '🎧');
          }
        }
      },
      {
        id: 'act-quran-drawer',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'Browse 114 Surahs Playlist',
        subtitle: 'Open Surah drawer catalog with search & reciters',
        icon: '📖',
        kbd: 'Q',
        tag: 'Audio',
        run: () => {
          if (window.QuranPlayer && typeof window.QuranPlayer.openDrawer === 'function') {
            window.QuranPlayer.openDrawer();
          }
        }
      },
      {
        id: 'act-ayat-kursi',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'Play Ayat al-Kursi Recitation',
        subtitle: 'Listen to Surah Al-Baqarah 2:255 recitation',
        icon: '🎧',
        tag: 'Audio',
        run: () => {
          const playBtn = $.get('#flagship-play-btn');
          if (playBtn) {
            playBtn.click();
            const banner = $.get('#flagship-verse');
            if (banner) banner.scrollIntoView({ behavior: 'smooth' });
          } else {
            window.location.href = 'index.html#flagship-verse';
          }
        }
      },
      {
        id: 'act-shortcuts',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'View Keyboard Shortcuts',
        subtitle: 'Cheat sheet of hotkeys for audio, theme & search',
        icon: '⌨️',
        kbd: '?',
        tag: 'Shortcuts',
        run: () => {
          const btn = $.get('#shortcutHelpBtn');
          if (btn) {
            btn.click();
            return;
          }
          // No page ships #shortcutHelpBtn, so this fallback is the live path.
          // Mirror openModal() in initShortcutsModal: an inert modal would be
          // visible but completely non-interactive.
          const modal = $.get('#shortcutsModal');
          if (modal) {
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            modal.removeAttribute('inert');
            const closeBtn = modal.querySelector('#shortcutsClose, #closeShortcutsBtn');
            if (closeBtn) closeBtn.focus();
          }
        }
      },
      {
        id: 'act-reading-sepia',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'Apply Sepia Reading Comfort Mode',
        subtitle: 'Warm parchment tone for relaxed eye comfort',
        icon: '📜',
        tag: 'Theme',
        run: () => {
          document.documentElement.setAttribute('data-reading-theme', 'sepia');
          safeStorage.set('localStorage', 'heynuo-reading-theme', 'sepia');
          showToast('Sepia reading mode active 📜', '📜');
        }
      },
      {
        id: 'act-reading-slate',
        section: '⚡ Quick Actions',
        type: 'action',
        title: 'Apply Slate Night Reading Mode',
        subtitle: 'Deep charcoal contrast for low-light night reading',
        icon: '🌑',
        tag: 'Theme',
        run: () => {
          document.documentElement.setAttribute('data-reading-theme', 'slate');
          safeStorage.set('localStorage', 'heynuo-reading-theme', 'slate');
          showToast('Slate night mode active 🌑', '🌑');
        }
      }
    ];
  },

  getStaticPages() {
    return [
      {
        id: 'pg-home',
        section: '📄 Pages & Tools',
        type: 'page',
        title: 'Home Page',
        subtitle: 'Digital Hub, Notes, Quranic Sanctuary & Articles',
        icon: '🏠',
        kbd: 'H',
        tag: 'Page',
        link: 'index.html'
      },
      {
        id: 'pg-quran',
        section: '📄 Pages & Tools',
        type: 'page',
        title: "Holy Qur'an Library",
        subtitle: 'Complete 114 Surahs audio recitation & King Fahd PDFs',
        icon: '📖',
        tag: 'Page',
        tags: ['quran', 'surah', 'surahs', 'audio', 'recitation', 'mushaf', 'kahf'],
        link: 'quran.html'
      },
      {
        id: 'pg-quran-verses',
        section: '📄 Pages & Tools',
        type: 'page',
        title: '108 Master Verses Concordance',
        subtitle: 'Concordance of 108 verses across 62 classical works',
        icon: '📜',
        tag: 'Page',
        tags: ['quran', 'ruqyah', 'healing', 'protection', 'verses', 'ayah', 'concordance'],
        link: 'quran-verses.html'
      },
      {
        id: 'pg-about',
        section: '📄 Pages & Tools',
        type: 'page',
        title: 'About Me',
        subtitle: 'Developer bio, technology stack, timeline & skills',
        icon: '👤',
        kbd: 'A',
        tag: 'Page',
        tags: ['about', 'mission', 'methodology', 'sources', 'scholarship'],
        link: 'about.html'
      },
      {
        id: 'pg-contact',
        section: '📄 Pages & Tools',
        type: 'page',
        title: 'Contact & FAQ',
        subtitle: 'Send message, direct email, FAQs & social links',
        icon: '📬',
        kbd: 'C',
        tag: 'Page',
        tags: ['contact', 'support', 'faq', 'email'],
        link: 'contact.html'
      },
      {
        id: 'pg-videos',
        section: 'Pages & Media',
        type: 'page',
        title: 'Videos & Media Library',
        subtitle: 'Watch recitations, devotional videos, and reflections',
        icon: '▶',
        tag: 'Media',
        tags: ['video', 'videos', 'media', 'recitation', 'ruqyah'],
        link: 'videos.html'
      },
      {
        id: 'pg-hadith-qudsi',
        section: 'Pages & Media',
        type: 'page',
        title: 'Hadith Qudsi: Al-Fatiha',
        subtitle: 'A visual reading of the divine dialogue in Surah Al-Fatiha',
        icon: '◉',
        tag: 'Hadith',
        tags: ['hadith', 'qudsi', 'fatiha', 'fatihah', 'al-fatiha'],
        link: 'HadithQudsi.html'
      },
      {
        id: 'pg-allah-tribute',
        section: 'Pages & Media',
        type: 'page',
        title: 'Allah — A Tribute',
        subtitle: 'Devotional audio-visual tribute and remembrance',
        icon: '✦',
        tag: 'Devotional',
        tags: ['allah', 'tribute', 'remembrance', 'audio', 'devotional'],
        link: 'Allah.html'
      },
      {
        id: 'pg-tawakkul',
        section: 'Pages & Media',
        type: 'page',
        title: 'Tawakkul Reflection',
        subtitle: 'A cinematic reflection on reliance upon Allah',
        icon: '◌',
        tag: 'Reflection',
        tags: ['tawakkul', 'trust', 'reliance', 'reflection'],
        link: 'Tawakkul.html'
      },
      {
        id: 'pg-thank-you',
        section: 'Pages & Media',
        type: 'page',
        title: 'Thank You, Allah',
        subtitle: 'A moment of gratitude and dhikr',
        icon: '♡',
        tag: 'Gratitude',
        tags: ['gratitude', 'alhamdulillah', 'shukriya', 'dhikr'],
        link: 'thank-you.html'
      },
      {
        id: 'pg-the-end',
        section: 'Pages & Media',
        type: 'page',
        title: 'The End (Al-Akhirah)',
        subtitle: 'Contemplation on the ultimate return, Husn al-Khatimah & Surah Al-Fajr',
        icon: '♾',
        tag: 'Reflection',
        tags: ['end', 'the end', 'akhirah', 'al-akhirah', 'death', 'return', 'fajr', 'khatimah', 'video'],
        link: 'end.html'
      },
      {
        id: 'pg-heart-motion',
        section: 'Pages & Media',
        type: 'page',
        title: 'A Heart in Motion',
        subtitle: 'Standalone animated movie heart reflection',
        icon: '🎬',
        tag: 'Animation',
        tags: ['heart', 'movie heart', 'love', 'animation', 'emoji', 'sparkle'],
        link: 'animated-heart-emoji.html'
      },
      {
        id: 'pg-privacy',
        section: 'Pages & Tools',
        type: 'page',
        title: 'Privacy Policy',
        subtitle: 'Data handling, offline storage, and privacy practices',
        icon: '◇',
        tag: 'Policy',
        tags: ['privacy', 'data', 'storage', 'policy'],
        link: 'privacy.html'
      }
    ];
  },

  getArticleItems() {
    return POSTS.map((p, i) => ({
      id: `art-${i}`,
      section: '📚 Guides & Research',
      type: 'article',
      title: p.title,
      subtitle: p.excerpt,
      icon: p.category === 'Java' ? '☕' : (p.category === 'Research' ? '📖' : '🌐'),
      tag: p.category,
      link: p.link,
      tags: p.tags,
      post: p
    }));
  },

  normalizeSearchText(value) {
    return String(value || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
      .toLowerCase()
      .replace(/[’‘'`]/g, '')
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
      .trim();
  },

  search(query) {
    const displayQuery = String(query || '').trim();
    const q = this.normalizeSearchText(displayQuery);
    const actions = this.getStaticActions();
    const pages = this.getStaticPages();
    const articles = this.getArticleItems();

    if (!q) {
      this.items = [
        ...actions.slice(0, 4),
        ...pages,
        ...articles
      ];
    } else {
      const queryTerms = q.split(/\s+/).filter(Boolean);
      const catalog = [...actions, ...pages, ...articles];
      this.items = catalog
        .map((item, order) => {
          const title = this.normalizeSearchText(item.title);
          const metadata = [item.subtitle, item.tag, item.tags, item.keywords, item.aliases]
            .flatMap(value => Array.isArray(value) ? value : [value])
            .join(' ');
          const description = this.normalizeSearchText(metadata);
          const searchable = `${title} ${description}`;
          if (!queryTerms.every(term => searchable.includes(term))) return null;

          const score = queryTerms.reduce((total, term) => {
            const titleWords = title.split(' ');
            return total + (titleWords.includes(term) ? 8 : title.includes(term) ? 5 : 0) +
              (description.includes(term) ? 2 : 0);
          }, 0) + (title === q ? 12 : title.startsWith(q) ? 6 : 0);

          return { item, order, score };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score || a.order - b.order)
        .slice(0, 40)
        .map(result => result.item);
    }

    this.selectedIndex = 0;
    this.renderResults(displayQuery);
  },

  saveSearchHistory(query) {
    if (!query || !query.trim()) return;
    try {
      const stored = JSON.parse(safeStorage.get('localStorage', 'heynuo-search-history'));
      const history = Array.isArray(stored) ? stored.filter(item => typeof item === 'string') : [];
      const next = [query.trim(), ...history.filter(item => item.toLowerCase() !== query.trim().toLowerCase())].slice(0, 5);
      safeStorage.set('localStorage', 'heynuo-search-history', JSON.stringify(next));
    } catch { }
  },

  getSearchHistory() {
    try {
      const stored = JSON.parse(safeStorage.get('localStorage', 'heynuo-search-history'));
      return Array.isArray(stored) ? stored.filter(item => typeof item === 'string').slice(0, 5) : [];
    } catch {
      return [];
    }
  },

  renderResults(query) {
    if (!this.resultsContainer) return;
    if (this.status) {
      const count = this.items.length;
      this.status.textContent = count === 0 ? 'No search results.' : `${count} search result${count === 1 ? '' : 's'}.`;
    }

    const history = this.getSearchHistory();
    let historyHtml = '';
    if (!query && history.length > 0) {
      historyHtml = `
        <div class="cmd-palette-history-row">
          <span class="cmd-palette-history-label">Recent searches</span>
          ${history.map(item => `<button type="button" class="cmd-history-chip" data-query="${escapeHTML(item)}">🕒 ${escapeHTML(item)}</button>`).join('')}
        </div>
      `;
    }

    if (this.items.length === 0) {
      this.resultsContainer.innerHTML = `
        ${historyHtml}
        <div class="cmd-palette-empty">
          <p>No results found for "<strong>${escapeHTML(query)}</strong>"</p>
          <p style="font-size:12.5px; margin-top:4px;">Try one of these searches:</p>
          <div class="cmd-palette-history-row" role="group" aria-label="Suggested searches">
            ${['Quran', 'Ruqyah', 'Videos', 'Tawakkul'].map(item => `<button type="button" class="cmd-history-chip" data-query="${escapeHTML(item)}">${escapeHTML(item)}</button>`).join('')}
          </div>
        </div>
      `;
      this.input?.removeAttribute('aria-activedescendant');
      this.bindHistoryChips();
      return;
    }

    let lastSection = null;
    const itemsHtml = this.items.map((item, idx) => {
      const isSelected = idx === this.selectedIndex;
      let sectionHtml = '';
      if (item.section !== lastSection) {
        lastSection = item.section;
        sectionHtml = `<div class="cmd-palette-section-title">${escapeHTML(item.section)}</div>`;
      }

      const titleHighlighted = (query && Articles && Articles.highlightMatch)
        ? Articles.highlightMatch(item.title, query)
        : escapeHTML(item.title);

      const kbdHtml = item.kbd ? `<kbd class="cmd-palette-item-kbd">${escapeHTML(item.kbd)}</kbd>` : '';

      return `
        ${sectionHtml}
        <button type="button" id="cmdPaletteOption-${idx}" class="cmd-palette-item ${isSelected ? 'is-selected' : ''}" data-index="${idx}" role="option" aria-selected="${isSelected}">
          <div class="cmd-palette-item-left">
            <span class="cmd-palette-item-icon" aria-hidden="true">${item.icon || '✦'}</span>
            <div class="cmd-palette-item-main">
              <span class="cmd-palette-item-title">${titleHighlighted}</span>
              <span class="cmd-palette-item-desc">${escapeHTML(item.subtitle || '')}</span>
            </div>
          </div>
          <div class="cmd-palette-item-right">
            ${kbdHtml}
            <span class="cmd-palette-item-tag">${escapeHTML(item.tag || '')}</span>
          </div>
        </button>
      `;
    }).join('');

    this.resultsContainer.innerHTML = `${historyHtml}${itemsHtml}`;
    this.updateSelection();
    this.bindHistoryChips();

    // Click handling on results
    const itemEls = this.resultsContainer.querySelectorAll('.cmd-palette-item');
    itemEls.forEach(el => {
      $.on(el, 'mouseenter', () => {
        const idx = parseInt(el.dataset.index, 10);
        this.selectedIndex = idx;
        this.updateSelection();
      });
      $.on(el, 'click', () => {
        const idx = parseInt(el.dataset.index, 10);
        this.selectedIndex = idx;
        if (query) this.saveSearchHistory(query);
        this.selectCurrent();
      });
    });
  },

  bindHistoryChips() {
    const chips = this.resultsContainer.querySelectorAll('.cmd-history-chip');
    chips.forEach(chip => {
      $.on(chip, 'click', (e) => {
        e.preventDefault();
        const q = chip.dataset.query;
        if (this.input) {
          this.input.value = q;
          this.search(q);
        }
      });
    });
  },

  navigate(direction) {
    if (this.items.length === 0) return;
    this.selectedIndex = (this.selectedIndex + direction + this.items.length) % this.items.length;
    this.updateSelection();
    this.scrollToSelected();
  },

  updateSelection() {
    const itemEls = this.resultsContainer.querySelectorAll('.cmd-palette-item');
    itemEls.forEach((el, idx) => {
      const isSel = idx === this.selectedIndex;
      el.classList.toggle('is-selected', isSel);
      el.setAttribute('aria-selected', isSel);
    });
    const selected = this.resultsContainer.querySelector('.cmd-palette-item.is-selected');
    if (selected) this.input?.setAttribute('aria-activedescendant', selected.id);
    else this.input?.removeAttribute('aria-activedescendant');
  },

  scrollToSelected() {
    const selectedEl = this.resultsContainer.querySelector('.cmd-palette-item.is-selected');
    if (selectedEl) {
      selectedEl.scrollIntoView({ block: 'nearest' });
    }
  },

  selectCurrent() {
    if (this.items.length > 0 && this.items[this.selectedIndex]) {
      const item = this.items[this.selectedIndex];
      if (this.input && this.input.value) {
        this.saveSearchHistory(this.input.value);
      }
      this.close();

      if (typeof item.run === 'function') {
        item.run();
      } else if (item.link) {
        if (item.external) {
          window.open(item.link, '_blank', 'noopener,noreferrer');
        } else {
          window.location.href = item.link;
        }
      }
    }
  }
};
window.CommandPalette = CommandPalette;

// ---------- Article Next/Previous Navigation ----------
function initArticleNav() {
  const articleEnhanced = $.get('.article-enhanced');
  if (!articleEnhanced) return;

  const currentPath = Page.getCurrentPage();
  const currentIndex = POSTS.findIndex(p => p.link.includes(currentPath));
  if (currentIndex === -1) return;

  if ($.get('#articleNavContainer')) return;

  const prevPost = currentIndex > 0 ? POSTS[currentIndex - 1] : null;
  const nextPost = currentIndex < POSTS.length - 1 ? POSTS[currentIndex + 1] : null;

  if (!prevPost && !nextPost) return;

  const navContainer = document.createElement('div');
  navContainer.id = 'articleNavContainer';
  navContainer.className = 'article-nav-container';
  navContainer.innerHTML = `
    <div class="article-nav-title">Continue Reading</div>
    <div class="article-nav-grid">
      ${prevPost ? `
        <a href="${escapeHTML(prevPost.link)}" class="article-nav-card prev">
          <span class="article-nav-label">← Previous Guide</span>
          <span class="article-nav-card-title">${escapeHTML(prevPost.title)}</span>
        </a>
      ` : '<div></div>'}
      ${nextPost ? `
        <a href="${escapeHTML(nextPost.link)}" class="article-nav-card next">
          <span class="article-nav-label">Next Guide →</span>
          <span class="article-nav-card-title">${escapeHTML(nextPost.title)}</span>
        </a>
      ` : '<div></div>'}
    </div>
  `;

  const related = $.get('.related-links', articleEnhanced);
  if (related) {
    related.parentNode.insertBefore(navContainer, related);
  } else {
    const prose = $.get('.prose', articleEnhanced);
    if (prose) prose.parentNode.insertBefore(navContainer, prose.nextSibling);
  }
}

// ---------- Top Announcement Banner ----------
function initAnnouncementBanner() {
  const banner = $.get('#announcementBanner');
  const closeBtn = $.get('#announcementClose');
  if (!banner || !closeBtn) return;

  const wasDismissed = safeStorage.get('sessionStorage', 'heynuo-announcement-dismissed') === 'true';
  if (wasDismissed) {
    banner.style.display = 'none';
    return;
  }

  $.on(closeBtn, 'click', () => {
    banner.classList.add('dismissed');
    safeStorage.set('sessionStorage', 'heynuo-announcement-dismissed', 'true');
    setTimeout(() => { banner.style.display = 'none'; }, 350);
  });
}

// ---------- Hero Dynamic Canvas Particles ----------
function initHeroParticles() {
  const canvas = $.get('#heroParticlesCanvas');
  if (!canvas) return;

  const hasCoarsePointer = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  if (prefersReducedMotion() || hasCoarsePointer) {
    canvas.style.display = 'none';
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let particles = [];
  let frameId = null;
  let frameTimer = null;
  let isVisible = true;
  const mouse = { x: null, y: null, radius: 110 };

  const isLowPower = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 4;
  const PARTICLE_COUNT = isLowPower ? 10 : 16;
  const FRAME_INTERVAL = 1000 / (isLowPower ? 18 : 24);
  const CONNECT_DISTANCE = 90;
  const CONNECT_DISTANCE_SQUARED = CONNECT_DISTANCE * CONNECT_DISTANCE;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, isLowPower ? 1 : 1.25);
    width = rect.width;
    height = rect.height;
    const pixelWidth = Math.floor(width * dpr);
    const pixelHeight = Math.floor(height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  class Particle {
    constructor() {
      this.reset(true);
    }
    reset(initial = false) {
      this.x = Math.random() * width;
      this.y = initial ? Math.random() * height : height + 10;
      this.vx = (Math.random() - 0.5) * 0.45;
      this.vy = -(Math.random() * 0.35 + 0.15);
      this.radius = Math.random() * 1.8 + 1.2;
      this.baseAlpha = Math.random() * 0.35 + 0.25;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;

      if (mouse.x !== null && mouse.y !== null) {
        const dx = mouse.x - this.x;
        const dy = mouse.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < mouse.radius && dist > 0) {
          const force = (mouse.radius - dist) / mouse.radius;
          this.x -= (dx / dist) * force * 1.8;
          this.y -= (dy / dist) * force * 1.8;
        }
      }

      if (this.x < -10) this.x = width + 10;
      else if (this.x > width + 10) this.x = -10;
      if (this.y < -10) this.reset(false);
    }
    draw(colorRgb) {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${colorRgb}, ${this.baseAlpha})`;
      ctx.fill();
    }
  }

  function initParticles() {
    particles = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push(new Particle());
    }
  }

  function getColorRgb() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return isDark ? '96, 165, 250' : '37, 99, 235';
  }

  function render() {
    frameId = null;
    if (!isVisible || document.hidden) return;

    ctx.clearRect(0, 0, width, height);
    const colorRgb = getColorRgb();
    particles.forEach(particle => particle.update());

    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distanceSquared = dx * dx + dy * dy;

        if (distanceSquared < CONNECT_DISTANCE_SQUARED) {
          const distance = Math.sqrt(distanceSquared);
          const alpha = (1 - distance / CONNECT_DISTANCE) * 0.2;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(${colorRgb}, ${alpha})`;
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }
    }

    particles.forEach(particle => particle.draw(colorRgb));
    frameTimer = window.setTimeout(() => {
      frameTimer = null;
      startAnimation();
    }, FRAME_INTERVAL);
  }

  function startAnimation() {
    if (!isVisible || document.hidden || frameId !== null || frameTimer !== null) return;
    frameId = window.requestAnimationFrame(render);
  }

  function stopAnimation() {
    if (frameId !== null) window.cancelAnimationFrame(frameId);
    if (frameTimer !== null) window.clearTimeout(frameTimer);
    frameId = null;
    frameTimer = null;
  }

  const heroSection = canvas.closest('.hero');
  if (heroSection) {
    let pointerFrameId = null;
    let latestPointerEvent = null;

    $.on(heroSection, 'pointermove', (e) => {
      latestPointerEvent = e;
      if (pointerFrameId !== null) return;
      pointerFrameId = window.requestAnimationFrame(() => {
        pointerFrameId = null;
        if (!latestPointerEvent) return;
        const rect = heroSection.getBoundingClientRect();
        mouse.x = latestPointerEvent.clientX - rect.left;
        mouse.y = latestPointerEvent.clientY - rect.top;
      });
    }, { passive: true });

    $.on(heroSection, 'pointerleave', () => {
      latestPointerEvent = null;
      if (pointerFrameId !== null) window.cancelAnimationFrame(pointerFrameId);
      pointerFrameId = null;
      mouse.x = null;
      mouse.y = null;
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        isVisible = entry.isIntersecting;
        if (isVisible) startAnimation();
        else stopAnimation();
      }, { threshold: 0.05 });
      observer.observe(heroSection);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAnimation();
    else startAnimation();
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      initParticles();
    }, 150);
  }, { passive: true });

  resize();
  initParticles();
  startAnimation();
}

// ---------- Hero Dynamic Rotator / Typewriter ----------
function initHeroRotator() {
  const el = $.get('#heroRotator');
  if (!el) return;

  let phrases = [];
  try {
    phrases = JSON.parse(el.dataset.phrases || '[]');
  } catch {
    phrases = ["Java OOP Architecture", "Authentic Theological Studies", "Modern Vanilla Web Dev"];
  }
  if (!phrases.length) return;

  if (prefersReducedMotion()) return;

  let phraseIdx = 0;
  let charIdx = phrases[0].length;
  let isDeleting = true;
  let typingDelay = 2400;

  function typeStep() {
    const currentPhrase = phrases[phraseIdx];

    if (isDeleting) {
      charIdx--;
      el.textContent = currentPhrase.substring(0, charIdx);
      if (charIdx <= 0) {
        isDeleting = false;
        phraseIdx = (phraseIdx + 1) % phrases.length;
        typingDelay = 400;
      } else {
        typingDelay = 38;
      }
    } else {
      charIdx++;
      el.textContent = currentPhrase.substring(0, charIdx);
      if (charIdx >= currentPhrase.length) {
        isDeleting = true;
        typingDelay = 2500;
      } else {
        typingDelay = 70 + Math.random() * 30;
      }
    }

    setTimeout(typeStep, typingDelay);
  }

  setTimeout(typeStep, typingDelay);
}

// ---------- Quick Topic Navigation ----------
function updateQuickTopicPills(category) {
  const pills = $.getAll('.quick-topic-pill');
  if (!pills.length) return;
  pills.forEach(pill => {
    pill.classList.toggle('active', pill.dataset.category === category);
  });
}

function initQuickTopicPills() {
  const pills = $.getAll('.quick-topic-pill');
  if (!pills.length) return;

  // Dynamically sync counts from POSTS dataset
  pills.forEach(pill => {
    const category = pill.dataset.category;
    const countEl = pill.querySelector('.quick-topic-count');
    if (countEl && typeof POSTS !== 'undefined') {
      if (category === 'all') {
        countEl.textContent = POSTS.length;
      } else {
        const matching = POSTS.filter(p => p.category && p.category.toLowerCase() === category.toLowerCase()).length;
        countEl.textContent = matching;
      }
    }

    $.on(pill, 'click', () => {
      const category = pill.dataset.category;
      if (!category) return;

      if (Articles && typeof Articles.setCategory === 'function') {
        Articles.setCategory(category);
      }

      const articlesSection = $.get('#articles');
      if (articlesSection) {
        articlesSection.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
    });
  });
}

// ---------- Digital Dispatch / Newsletter Form ----------
function initDispatchForm() {
  const form = $.get('#dispatchForm');
  const input = $.get('#dispatchEmail');
  if (!form || !input) return;

  const SUB_KEY = 'heynuo-newsletter-subscribed';
  const savedSub = safeStorage.get('localStorage', SUB_KEY);
  const submitBtn = form.querySelector('button[type="submit"]');

  if (savedSub && submitBtn) {
    submitBtn.innerHTML = '✓ Subscribed';
    submitBtn.disabled = true;
    submitBtn.style.opacity = '0.85';
  }

  $.on(form, 'submit', (e) => {
    e.preventDefault();
    const email = (input.value || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('Please enter a valid email address.', '⚠️');
      input.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.innerHTML = 'Subscribing...';
      submitBtn.disabled = true;
    }

    setTimeout(() => {
      safeStorage.set('localStorage', SUB_KEY, email);
      if (submitBtn) {
        submitBtn.innerHTML = '✓ Subscribed!';
        submitBtn.style.background = 'var(--success, #10b981)';
        submitBtn.style.borderColor = 'var(--success, #10b981)';
      }
      input.value = '';
      showToast('Subscribed! Welcome to the knowledge loop.', '📬');
    }, 450);
  });
}

// ---------- Keyboard Shortcuts Modal & Global Hotkeys ----------
function initShortcutsModal() {
  let backdrop = $.get('#shortcutsModal');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.className = 'shortcuts-modal-backdrop';
    backdrop.id = 'shortcutsModal';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('inert', '');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'shortcutsTitle');
    backdrop.innerHTML = `
      <div class="shortcuts-modal">
        <div class="shortcuts-header">
          <h3 id="shortcutsTitle">⌨️ Keyboard Shortcuts</h3>
          <button type="button" class="announcement-close" id="shortcutsClose" aria-label="Close shortcuts dialog">✕</button>
        </div>
        <div class="shortcuts-list">
          <div class="shortcut-row"><span class="shortcut-desc">Search &amp; Command Palette</span><span><kbd class="shortcut-key">Ctrl + K</kbd> or <kbd class="shortcut-key">/</kbd></span></div>
          <div class="shortcut-row"><span class="shortcut-desc">Toggle Dark / Light Mode</span><kbd class="shortcut-key">T</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Quran Play / Pause</span><kbd class="shortcut-key">Space</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Surah Playlist Queue</span><kbd class="shortcut-key">Q</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Fullscreen Player Modal</span><kbd class="shortcut-key">F</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Go to Home</span><kbd class="shortcut-key">H</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Go to About</span><kbd class="shortcut-key">A</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Go to Contact</span><kbd class="shortcut-key">C</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">View Shortcuts</span><kbd class="shortcut-key">?</kbd></div>
          <div class="shortcut-row"><span class="shortcut-desc">Close Any Dialog</span><kbd class="shortcut-key">Esc</kbd></div>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
  }

  // Guarantee the closed state removes content from the tab order even if
  // a page's static markup predates the inert attribute.
  if (!backdrop.hasAttribute('inert')) backdrop.setAttribute('inert', '');

  const openBtns = $.getAll('#shortcutHelpBtn, #headerShortcutsBtn, .shortcut-help-btn');
  // The static markup in pages ships its close button as #closeShortcutsBtn;
  // the dynamically created fallback uses #shortcutsClose. Wire both.
  const closeBtn = $.get('#shortcutsClose', backdrop) || $.get('#closeShortcutsBtn', backdrop);

  function openModal() {
    backdrop.classList.add('active');
    backdrop.setAttribute('aria-hidden', 'false');
    backdrop.removeAttribute('inert');
    closeBtn?.focus();
  }

  function closeModal() {
    backdrop.classList.remove('active');
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('inert', '');
  }

  openBtns.forEach(btn => $.on(btn, 'click', openModal));
  if (closeBtn) $.on(closeBtn, 'click', closeModal);

  $.on(backdrop, 'click', (e) => {
    if (e.target === backdrop) closeModal();
  });

  const singleKeyToggle = $.get('#toggleSingleShortcuts');
  let singleShortcutsEnabled = safeStorage.get('localStorage', 'heynuo_shortcuts_enabled') !== 'false';
  if (singleKeyToggle) {
    singleKeyToggle.checked = singleShortcutsEnabled;
    $.on(singleKeyToggle, 'change', (e) => {
      singleShortcutsEnabled = e.target.checked;
      safeStorage.set('localStorage', 'heynuo_shortcuts_enabled', singleShortcutsEnabled ? 'true' : 'false');
      showToast(singleShortcutsEnabled ? 'Single-key shortcuts enabled' : 'Single-key shortcuts disabled (WCAG 2.1.4)', '⌨️');
    });
  }

  $.on(document, 'keydown', (e) => {
    const activeEl = document.activeElement;
    const isInput = activeEl && (
      activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.tagName === 'SELECT' ||
      activeEl.isContentEditable
    );

    if (e.key === 'Escape') {
      if (backdrop.classList.contains('active')) {
        e.preventDefault();
        closeModal();
        return;
      }
    }

    if (isInput) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // WCAG 2.1.4 Check: If disabled, ignore single character hotkeys
    if (!singleShortcutsEnabled && e.key !== '?' && !e.shiftKey) {
      return;
    }

    if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      e.preventDefault();
      if (backdrop.classList.contains('active')) {
        closeModal();
      } else {
        openModal();
      }
      return;
    }

    if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      const THEMES = ['light', 'sepia', 'dark'];
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      const nextIdx = (THEMES.indexOf(current) + 1) % THEMES.length;
      const next = THEMES[nextIdx];
      if (typeof window.setTheme === 'function') {
        window.setTheme(next);
      } else {
        applyTheme(next);
      }
      const labels = { light: 'Light Theme', sepia: 'Sepia Scholastic Theme', dark: 'Dark Theme' };
      const icons = { light: '☀️', sepia: '📖', dark: '🌙' };
      showToast(
        `Switched to ${labels[next] || next}`,
        icons[next] || '✨'
      );
      return;
    }

    if (e.key === 'h' || e.key === 'H') {
      if (!Page.isHome()) {
        window.location.href = 'index.html';
      } else {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      }
      return;
    }

    if (e.key === 'a' || e.key === 'A') {
      if (Page.getCurrentPage() !== 'about.html') {
        window.location.href = 'about.html';
      }
      return;
    }

    if (e.key === 'c' || e.key === 'C') {
      if (Page.getCurrentPage() !== 'contact.html') {
        window.location.href = 'contact.html';
      }
      return;
    }
  });
}

// ---------- 3D Tilt Micro-Interaction ----------
function initTiltEffect() {
  if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const boxes = $.getAll('.card-showcase-box');
  boxes.forEach(box => {
    let ticking = false;
    let lastE = null;

    $.on(box, 'mousemove', (e) => {
      lastE = e;
      if (!ticking) {
        requestAnimationFrame(() => {
          if (lastE) {
            const rect = box.getBoundingClientRect();
            const x = lastE.clientX - rect.left;
            const y = lastE.clientY - rect.top;
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            const rotateX = ((y - centerY) / centerY) * -4;
            const rotateY = ((x - centerX) / centerX) * 4;
            box.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`;
          }
          ticking = false;
        });
        ticking = true;
      }
    }, { passive: true });

    $.on(box, 'mouseleave', () => {
      box.style.transform = '';
    });
  });
}

// ---------- Interactive Card Spotlight Tracker (Linear / Vercel effect) ----------
function initSpotlightEffect() {
  if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const spotlightSelector = '.card, .featured-banner, .value-card, .about-box, .dispatch-card, .hero-stat, .contact-card, .channel-card, .presence-card, .sidebar-featured-box, .expect-card, .faq-item';
  if (!document.querySelector(spotlightSelector)) return;
  let ticking = false;
  let lastEvent = null;

  document.addEventListener('pointermove', (e) => {
    lastEvent = e;
    if (!ticking) {
      requestAnimationFrame(() => {
        if (lastEvent) {
          const card = lastEvent.target.closest(spotlightSelector);
          if (card) {
            const rect = card.getBoundingClientRect();
            const x = `${lastEvent.clientX - rect.left}px`;
            const y = `${lastEvent.clientY - rect.top}px`;
            card.style.setProperty('--mouse-x', x);
            card.style.setProperty('--mouse-y', y);
            if (card.classList.contains('featured-banner')) {
              card.style.setProperty('--feat-x', x);
              card.style.setProperty('--feat-y', y);
            }
          }
        }
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

// ---------- Animated Numbers Counter ----------
function initAnimatedCounters() {
  const counters = $.getAll('.counter-num');
  if (!counters.length) return;

  if (prefersReducedMotion()) return;

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const target = parseInt(el.dataset.target, 10);
          if (isNaN(target)) return;

          const duration = 1200;
          const start = performance.now();

          function updateCount(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const easeOut = 1 - Math.pow(2, -10 * progress);
            const current = Math.floor(easeOut * target);
            el.textContent = current;

            if (progress < 1) {
              requestAnimationFrame(updateCount);
            } else {
              el.textContent = target;
            }
          }

          requestAnimationFrame(updateCount);
          obs.unobserve(el);
        }
      });
    }, { threshold: 0.2 });

    counters.forEach(c => observer.observe(c));
  }
}

// ---------- Article Quick Preview Modal ----------
function initArticlePreviewModal() {
  let backdrop = $.get('#previewModalBackdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'previewModalBackdrop';
    backdrop.className = 'preview-modal-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = '<div class="preview-modal" id="previewModalContent"></div>';
    document.body.appendChild(backdrop);
  }

  const modalContent = backdrop.querySelector('#previewModalContent');

  function openPreview(post) {
    if (!post) return;

    const takeawaysHtml = (post.takeaways || []).map(t => `<li>${escapeHTML(t)}</li>`).join('');

    modalContent.innerHTML = `
      ${post.banner ? `
        <div class="preview-modal-banner">
          <img src="${escapeHTML(post.banner)}" alt="${escapeHTML(post.title)}" width="600" height="338">
          <button type="button" class="preview-modal-close" id="previewModalClose" aria-label="Close preview">✕</button>
        </div>
      ` : '<button type="button" class="preview-modal-close" id="previewModalClose" style="top:12px;right:12px;" aria-label="Close preview">✕</button>'}
      <div class="preview-modal-content">
        <div class="preview-modal-meta">
          <span class="category">${escapeHTML(post.category)}</span>
          <span style="color:var(--muted); font-size:13px;">${escapeHTML(post.readTime || '')}</span>
        </div>
        <h2 class="preview-modal-title">${escapeHTML(post.title)}</h2>
        <p class="preview-modal-desc">${escapeHTML(post.excerpt)}</p>

        <div class="preview-modal-takeaways-title">⚡ What You'll Learn:</div>
        <ul class="preview-modal-takeaways">
          ${takeawaysHtml}
        </ul>

        <div class="preview-modal-actions">
          <a href="${escapeHTML(post.link)}" class="btn btn-primary">Read Full Guide →</a>
          <button type="button" class="btn btn-secondary preview-bookmark-btn" data-url="${escapeHTML(post.link)}" data-title="${escapeHTML(post.title)}">
            ${Bookmarks.has(post.link) ? '★ Saved' : '☆ Save for Later'}
          </button>
        </div>
      </div>
    `;

    backdrop.classList.add('active');
    backdrop.setAttribute('aria-hidden', 'false');
    const closeBtn = modalContent.querySelector('#previewModalClose');
    closeBtn?.focus();

    $.on(closeBtn, 'click', closePreview);

    const bkmBtn = modalContent.querySelector('.preview-bookmark-btn');
    if (bkmBtn) {
      $.on(bkmBtn, 'click', () => {
        const added = Bookmarks.toggle(post.link, post.title);
        bkmBtn.textContent = added ? '★ Saved' : '☆ Save for Later';
        if (Articles && typeof Articles.renderCards === 'function') {
          Articles.renderCards();
        }
      });
    }
  }

  function closePreview() {
    backdrop.classList.remove('active');
    backdrop.setAttribute('aria-hidden', 'true');
  }

  $.on(backdrop, 'click', (e) => {
    if (e.target === backdrop) closePreview();
  });

  $.on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && backdrop.classList.contains('active')) {
      e.preventDefault();
      closePreview();
    }
  });

  $.on(document, 'click', (e) => {
    const btn = e.target.closest('.card-preview-btn');
    if (!btn) return;
    const link = btn.dataset.link;
    const post = POSTS.find(p => p.link === link);
    if (post) {
      openPreview(post);
    }
  });
}

// ---------- Featured Flagship Resource Showcase ----------
function initFeaturedResource() {
  // Retained as a clean no-op hook for future showcase features
}
// ---------- Service Worker & Offline PWA ----------
function initServiceWorker() {
  // This controller is loaded on every page. The shared flag prevents duplicate
  // registrations while the build stamp gives each release a fresh cache.
  if (!window.__heynuoSwRequested && 'serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    window.__heynuoSwRequested = true;
    window.addEventListener('load', () => {
      // Auto cache-busting: the build stamp is written into both the
      // <meta name="heynuo-build"> tag and this file by tools/stamp-build.ps1
      // (run as part of the normal release step). It flows through to the SW's
      // cache name, so returning visitors pick up new CSS/JS without anyone
      // manually bumping a version constant.
      const buildMeta = document.querySelector('meta[name="heynuo-build"]');
      const BUILD_STAMP = (buildMeta && buildMeta.content) ||
        (typeof __HEYNUO_BUILD__ !== 'undefined' ? __HEYNUO_BUILD__ : 'dev');
      navigator.serviceWorker.register(`sw.js?v=${BUILD_STAMP}`).then((reg) => {
        log('log', '[ServiceWorker] Registered with scope:', reg.scope);
        // If a new worker is waiting, activate it immediately so users get the
        // refreshed shell on this very visit instead of the next one.
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          newWorker?.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              newWorker.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      }).catch((err) => {
        log('warn', '[ServiceWorker] Registration failed:', err);
      });
    });
  }

  window.addEventListener('offline', () => {
    showToast('Browsing in offline mode. Saved articles & Qur\'an text are available.', '📶', 4000);
  });
  window.addEventListener('online', () => {
    showToast('Internet connection restored.', '🟢', 2500);
  });
}

function safeRun(label, fn) {
  try {
    fn();
  } catch (err) {
    if (CONFIG.debug) {
      console.warn(`[Ruqyah Init] ${label} encountered an issue:`, err);
    }
  }
}

function initFooterYear() {
  const year = String(new Date().getFullYear());
  $.getAll('[data-footer-year]').forEach((dateEl) => {
    dateEl.textContent = year;
    dateEl.setAttribute('datetime', year);
  });
}

// ---------- Global Search Shortcut ("/") ----------
// Works on every page, not just the homepage. On the homepage the inline search
// box is focused (fastest path); elsewhere the Command Palette opens, matching
// the "Press / anytime to search" hint shown in the search dropdown.
function initGlobalSearchShortcut() {
  $.on(document, 'keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;

    const activeEl = document.activeElement;
    const isTyping = activeEl && (
      activeEl.tagName === 'INPUT' ||
      activeEl.tagName === 'TEXTAREA' ||
      activeEl.tagName === 'SELECT' ||
      activeEl.isContentEditable
    );
    if (isTyping) return;

    // Shift+/ is the "?" shortcut that opens the keyboard-shortcuts modal.
    if (e.shiftKey) return;

    e.preventDefault();

    const inlineSearch = $.get('#searchInput');
    if (inlineSearch) {
      inlineSearch.focus();
      inlineSearch.select();
      return;
    }

    CommandPalette.open();
  });
}

// ---------- Initialization ----------
function init() {
  safeRun('FooterYear', initFooterYear);
  safeRun('ServiceWorker', initServiceWorker);
  safeRun('Theme', initTheme);
  safeRun('ThemeToggle', initThemeToggle);
  safeRun('AnnouncementBanner', initAnnouncementBanner);
  safeRun('MobileMenu', initMobileMenu);
  safeRun('ActiveNav', initActiveNav);
  safeRun('SmoothScroll', initSmoothScroll);
  safeRun('ScrollToTop', initScrollToTop);
  safeRun('SkipLink', initSkipLink);
  safeRun('ReadingProgress', initReadingProgress);
  if (Page.isHome()) {
    safeRun('Articles', () => Articles.init());
    safeRun('HeroParticles', initHeroParticles);
    safeRun('HeroRotator', initHeroRotator);
    safeRun('QuickTopicPills', initQuickTopicPills);
    safeRun('AnimatedCounters', initAnimatedCounters);
  }
  if (Page.getCurrentPage() === 'contact.html') {
    safeRun('ContactForm', initContactForm);
    safeRun('ContactHeroParticles', initHeroParticles);
  }
  safeRun('ContactEnhancements', initContactEnhancements);
  safeRun('AboutPage', initAboutPage);
  safeRun('CodeCopyButtons', initCodeCopyButtons);
  safeRun('ArticleSuite', initArticleSuite);
  safeRun('ArticleNav', initArticleNav);
  safeRun('CommandPalette', () => CommandPalette.init());
  safeRun('GlobalSearchShortcut', initGlobalSearchShortcut);
  safeRun('ScrollReveal', initScrollReveal);
  safeRun('CopyEmail', initCopyEmail);
  safeRun('DispatchForm', initDispatchForm);
  safeRun('ShortcutsModal', initShortcutsModal);
  safeRun('TiltEffect', initTiltEffect);
  safeRun('SpotlightEffect', initSpotlightEffect);
  safeRun('ArticlePreviewModal', initArticlePreviewModal);
  safeRun('FeaturedResource', initFeaturedResource);

  log('log', `✨ Ruqyah ready – ${Page.getCurrentPage()}`);
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  Articles.destroy?.();
});

// Safe initialization
try {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
} catch (error) {
  console.error('Initialization failed:', error);
}
