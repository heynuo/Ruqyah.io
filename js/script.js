/* ============================================
   Ruqyah – Global Scripts (Production Final v3)
   ============================================ */

// Build stamp injected by tools/stamp-build.ps1 before each release. Declared
// here so the service-worker registration can reference it without a guard.
var __HEYNUO_BUILD__ = '2026-12-12-footer-polish-1';

const CONFIG = Object.freeze({
  smoothScrollBehavior: 'smooth',
  debug: false
});

const REDUCED_MOTION = window.matchMedia?.('(prefers-reduced-motion: reduce)') || { matches: false };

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
  on: (el, event, handler, options) => el?.addEventListener(event, handler, options)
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
  isQuranReader: () => Page.getCurrentPage() === 'quran.html',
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

// Highlight a search query inside already-escaped text.
function highlightMatch(text, query) {
  if (!query || !query.trim()) return escapeHTML(text);
  const escaped = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  return escapeHTML(text).replace(regex, '<mark class="search-highlight">$1</mark>');
}

// Retire the legacy article-bookmark schema. The home and Qur'an readers
// store verse IDs as strings under the same key; older builds wrote
// {url,title,date} objects there. Drop non-string entries so counts and
// lookups stay correct.
(function migrateLegacyBookmarks() {
  try {
    const stored = safeStorage.get('localStorage', 'heynuo-bookmarks');
    if (!stored) return;
    const saved = JSON.parse(stored);
    if (!Array.isArray(saved)) {
      safeStorage.remove('localStorage', 'heynuo-bookmarks');
      return;
    }
    const ids = saved.filter(item => typeof item === 'string');
    if (ids.length !== saved.length) {
      safeStorage.set('localStorage', 'heynuo-bookmarks', JSON.stringify(ids));
    }
  } catch (_) { /* malformed or unavailable storage */ }
})();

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

// ---------- Theme Management (light only) ----------
// The site always renders in the light palette.
function initTheme() {
  document.documentElement.setAttribute('data-theme', 'light');
  document.documentElement.classList.remove('dark', 'sepia');
}

function initSmoothScroll() {
  // One delegated listener handles every in-page anchor, including links in
  // the injected header/footer and cards rendered after boot. This avoids
  // attaching a separate closure to every `href="#"` element on the page.
  $.on(document, 'click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (!(e.target instanceof Element)) return;

    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;

    const targetId = anchor.getAttribute('href');
    if (!targetId || targetId === '#') return;

    let targetEl;
    try {
      targetEl = document.querySelector(targetId);
    } catch (_) {
      return;
    }
    if (!targetEl) return;

    e.preventDefault();
    targetEl.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : CONFIG.smoothScrollBehavior,
      block: 'start'
    });
    history.pushState(null, null, `${window.location.pathname}${window.location.search}${targetId}`);
  });
}

// ---------- Skip Link ----------
function initSkipLink() {
  $.getAll('a[href="#main-content"], .skip-link').forEach((skip) => {
    $.on(skip, 'click', (e) => {
      const target = $.get(skip.getAttribute('href'));
      if (!target) return;
      e.preventDefault();
      target.setAttribute('tabindex', '-1');
      target.focus();
      // Remove tabindex on blur, not synchronously, or focus drops to <body>
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    });
  });
}

// ---------- Reading Progress Bar ----------
function initReadingProgress() {
  const bar = $.get('#readingProgress');
  if (!bar) return;

  // Only show on article pages, not home
  if (Page.isHome()) return;

  let ticking = false;
  let scrollableHeight = 0;
  let resizeObserver = null;

  // Reading scrollHeight inside every scroll frame forces a layout. Measure it
  // only when the viewport or the document height can actually change.
  const measure = () => {
    scrollableHeight = document.documentElement.scrollHeight - window.innerHeight;
  };

  const updateProgress = () => {
    ticking = false;
    const progress = scrollableHeight > 0
      ? Math.min(Math.max(window.scrollY / scrollableHeight, 0), 1)
      : 0;
    bar.style.transform = `scaleX(${progress})`;
  };

  const onScroll = () => {
    if (!ticking) {
      requestAnimationFrame(updateProgress);
      ticking = true;
    }
  };

  const remeasure = () => {
    measure();
    onScroll();
  };

  measure();
  $.on(window, 'scroll', onScroll, { passive: true });
  $.on(window, 'resize', remeasure, { passive: true });
  $.on(window, 'load', remeasure);
  if (document.body && typeof ResizeObserver === 'function') {
    try {
      resizeObserver = new ResizeObserver(remeasure);
      resizeObserver.observe(document.body);
    } catch (_) { /* ResizeObserver is optional */ }
  }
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
      } else if (e.key === '/' && !Page.isQuranReader() && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !this.isEditableTarget(e.target) && !$.get('#searchInput') && safeStorage.get('localStorage', 'heynuo_shortcuts_enabled') !== 'false') {
        // Pages with an inline search field let initGlobalSearchShortcut focus
        // that field instead; without this guard both handlers would fire.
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
          if (window.__heynuoShortcutsModal?.open) {
            window.__heynuoShortcutsModal.open();
            return;
          }
          // Last-resort fallback: an inert modal would be visible but
          // completely non-interactive, so clear those flags directly.
          const modal = $.get('#shortcutsModal');
          if (modal) {
            modal.classList.remove('hidden');
            modal.hidden = false;
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            modal.removeAttribute('inert');
            const closeBtn = modal.querySelector('#shortcutsClose, #closeShortcutsBtn');
            if (closeBtn) closeBtn.focus();
          }
        }
      },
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

      const titleHighlighted = query
        ? highlightMatch(item.title, query)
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

// ---------- Shared Reading Dialog Focus Management ----------
// The Qur'an reading dialogs share one focus contract: remember the opener,
// return focus on close, and keep Tab inside the open dialog (WCAG 2.4.3).
(() => {
  const DIALOG_SELECTOR = '[data-dialog-group="quran"]:not(.hidden)';
  let returnFocus = null;

  function capture(modal) {
    if (!modal || !modal.classList.contains('hidden')) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.getClientRects().length > 0) {
      returnFocus = active;
    }
  }

  function restore() {
    const target = returnFocus;
    returnFocus = null;
    if (target && target.isConnected && target.getClientRects().length > 0) {
      target.focus({ preventScroll: true });
    } else {
      // Never leave focus on a control inside the dialog we just hid.
      document.activeElement?.blur();
    }
  }

  function trap(event) {
    const dialog = document.querySelector(DIALOG_SELECTOR);
    if (!dialog) return;
    // Another dialog (shortcuts, command palette) may be stacked above the reader.
    const focusedDialog = document.activeElement?.closest?.('[role="dialog"]');
    if (focusedDialog && focusedDialog !== dialog) return;
    const focusable = Array.from(dialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    } else if (!dialog.contains(document.activeElement)) {
      event.preventDefault();
      first.focus();
    }
  }

  window.__heynuoDialogFocus = { capture, restore, trap };
})();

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

  // Remember what had focus so keyboard users are returned to it on close,
  // and preserve the page's scroll lock exactly as the command palette does.
  let returnFocus = null;
  let previousBodyOverflow = '';

  function focusableInModal() {
    return Array.from(backdrop.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.getClientRects().length > 0);
  }

  function openModal() {
    if (!backdrop.classList.contains('active')) {
      returnFocus = document.activeElement;
      previousBodyOverflow = document.body.style.overflow;
    }
    // Static markup ships the modal with the `hidden` class/attribute, so
    // clear them before showing it rather than relying on CSS overrides.
    backdrop.classList.remove('hidden');
    backdrop.hidden = false;
    backdrop.classList.add('active');
    backdrop.setAttribute('aria-hidden', 'false');
    backdrop.removeAttribute('inert');
    document.body.style.overflow = 'hidden';
    closeBtn?.focus();
  }

  function closeModal() {
    backdrop.classList.remove('active');
    backdrop.classList.add('hidden');
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');
    backdrop.setAttribute('inert', '');
    document.body.style.overflow = previousBodyOverflow || '';
    const target = returnFocus;
    returnFocus = null;
    if (target && target.isConnected && target !== document.body && target.getClientRects().length > 0) {
      target.focus({ preventScroll: true });
    }
  }

  // Keep Tab inside the dialog while it is open (WCAG 2.4.3).
  $.on(backdrop, 'keydown', (e) => {
    if (e.key !== 'Tab' || !backdrop.classList.contains('active')) return;
    const focusable = focusableInModal();
    if (!focusable.length) return;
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

  // Shared entry point so the command palette opens the same accessible
  // dialog instead of duplicating the markup handling.
  window.__heynuoShortcutsModal = { open: openModal, close: closeModal };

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
      const registerWorker = () => {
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
      };

      // The worker precaches the shell in the background. Starting it during
      // the first paint window competes with CSS, fonts and the LCP image, so
      // let the page settle first and fall back to a timer where idle
      // callbacks are unavailable.
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(registerWorker, { timeout: 5000 });
      } else {
        window.setTimeout(registerWorker, 2500);
      }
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
  // The Qur'an reader owns "/" for its Surah search. Leaving this bound would
  // focus that input and open the palette at the same time.
  if (Page.isQuranReader()) return;

  $.on(document, 'keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (safeStorage.get('localStorage', 'heynuo_shortcuts_enabled') === 'false') return;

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

    // No inline field on this page: CommandPalette.bindShortcuts owns "/".
    const inlineSearch = $.get('#searchInput');
    if (!inlineSearch) return;

    e.preventDefault();
    inlineSearch.focus();
    inlineSearch.select();
  });
}

// ---------- Deferred Preview Frames ----------
// Live page previews are much heavier than images: each iframe boots a full
// document, its CSS, scripts, and often audio/video. Keep the frame empty until
// the visitor asks for it so the listing page stays light on first load.
function initDeferredPreviewFrames() {
  document.querySelectorAll('iframe[data-preview-frame]').forEach((frame) => {
    const launcher = frame.parentElement && frame.parentElement.querySelector('[data-preview-launcher]');
    if (!launcher) return;

    const loadPreview = () => {
      const src = frame.getAttribute('data-preview-frame');
      if (!src) return;
      frame.setAttribute('src', src);
      frame.removeAttribute('data-preview-frame');
      frame.removeAttribute('tabindex');
      frame.setAttribute('loading', 'eager');
      launcher.remove();
    };

    $.on(launcher, 'click', loadPreview);
  });
}

// ---------- Initialization ----------
function init() {
  safeRun('FooterYear', initFooterYear);
  safeRun('ServiceWorker', initServiceWorker);
  safeRun('Theme', initTheme);
  safeRun('SmoothScroll', initSmoothScroll);
  safeRun('SkipLink', initSkipLink);
  safeRun('ReadingProgress', initReadingProgress);
  safeRun('CommandPalette', () => CommandPalette.init());
  safeRun('GlobalSearchShortcut', initGlobalSearchShortcut);
  safeRun('DeferredPreviewFrames', initDeferredPreviewFrames);
  safeRun('ShortcutsModal', initShortcutsModal);

  log('log', `✨ Ruqyah ready – ${Page.getCurrentPage()}`);
}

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
