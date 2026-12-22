(function () {
  'use strict';

  // Transliteration and English meanings are concise study aids; published
  // enumerations and translation wording can differ.
  const names = window.ASMA_UL_HUSNA_NAMES || [];

  const grid = document.getElementById('names-grid');
  const search = document.getElementById('name-search');
  const clearButton = document.getElementById('name-search-clear');
  const resetButton = document.getElementById('name-search-reset');
  const count = document.getElementById('results-count');
  const empty = document.getElementById('no-results');
  const wordmarkRail = document.getElementById('name-wordmarks');
  const wordmarkMotionToggle = document.getElementById('wordmark-motion-toggle');
  if (!grid || !search || !clearButton || !resetButton || !count || !empty || !wordmarkRail || !wordmarkMotionToggle) return;

  function normalizeSearch(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
      .toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  const fragment = document.createDocumentFragment();
  names.forEach(function (name, index) {
    const card = document.createElement('article');
    card.className = 'name-card';
    card.dataset.search = normalizeSearch(name.join(' '));

    const top = document.createElement('div');
    top.className = 'name-card__top';
    const number = document.createElement('span');
    number.className = 'name-card__number';
    number.textContent = String(index + 1).padStart(2, '0');
    top.append(number);

    const arabic = document.createElement('p');
    arabic.className = 'name-card__arabic';
    arabic.lang = 'ar';
    arabic.dir = 'rtl';
    arabic.textContent = name[1];
    const transliteration = document.createElement('h3');
    transliteration.className = 'name-card__translit';
    transliteration.textContent = name[0];
    const meaning = document.createElement('p');
    meaning.className = 'name-card__meaning';
    meaning.textContent = name[2];
    card.append(top, arabic, transliteration, meaning);
    fragment.append(card);
  });
  grid.append(fragment);

  function createWordmarkSet(className) {
    const set = document.createElement('div');
    set.className = className;
    names.forEach(function (name) {
      const wordmark = document.createElement('span');
      wordmark.className = 'wordmark';
      wordmark.textContent = name[0];
      set.append(wordmark);
    });
    return set;
  }

  const firstWordmarkSet = createWordmarkSet('wordmark-set');
  const duplicateWordmarkSet = createWordmarkSet('wordmark-set wordmark-set--duplicate');
  wordmarkRail.append(firstWordmarkSet, duplicateWordmarkSet);
  wordmarkMotionToggle.addEventListener('click', function () {
    const isPaused = wordmarkRail.classList.toggle('is-paused');
    const label = isPaused ? 'Resume the moving names' : 'Pause the moving names';
    wordmarkMotionToggle.dataset.paused = String(isPaused);
    wordmarkMotionToggle.setAttribute('aria-label', label);
    wordmarkMotionToggle.setAttribute('title', label);
  });

  function filterNames() {
    const query = normalizeSearch(search.value);
    const terms = query ? query.split(/\s+/) : [];
    const cards = grid.querySelectorAll('.name-card');
    let visible = 0;
    cards.forEach(function (card) {
      const matches = !terms.length || terms.every(function (term) {
        return card.dataset.search.includes(term);
      });
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    count.textContent = query
      ? 'Showing ' + visible + ' of ' + names.length + ' Names'
      : 'Showing all 99 Names';
    empty.hidden = visible !== 0;
    clearButton.hidden = !search.value;
  }

  search.addEventListener('input', filterNames);
  clearButton.addEventListener('click', function () {
    search.value = '';
    filterNames();
    search.focus();
  });
  resetButton.addEventListener('click', function () {
    search.value = '';
    filterNames();
    search.focus();
  });
  document.addEventListener('keydown', function (event) {
    const activeElement = document.activeElement;
    const isEditing = activeElement && activeElement.matches('input, textarea, select, [contenteditable="true"]');
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !isEditing) {
      event.preventDefault();
      search.focus();
    }
    if (event.key === 'Escape' && activeElement === search && search.value) {
      search.value = '';
      filterNames();
    }
  });
  filterNames();
})();
