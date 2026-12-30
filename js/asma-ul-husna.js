(function () {
  'use strict';

  // Transliteration and English meanings are concise study aids; published
  // enumerations and translation wording can differ.
  const names = window.ASMA_UL_HUSNA_NAMES;

  const grid = document.getElementById('names-grid');
  const search = document.getElementById('name-search');
  const clearButton = document.getElementById('name-search-clear');
  const resetButton = document.getElementById('name-search-reset');
  const count = document.getElementById('results-count');
  const savedNamesFeedback = document.getElementById('saved-names-feedback');
  const empty = document.getElementById('no-results');
  const emptyMessage = document.getElementById('no-results-message');
  const allNamesButton = document.getElementById('show-all-names');
  const savedNamesButton = document.getElementById('show-saved-names');
  const savedNamesCount = document.getElementById('saved-names-count');
  const wordmarkRail = document.getElementById('name-wordmarks');
  const wordmarkMotionToggle = document.getElementById('wordmark-motion-toggle');
  const allNamesCount = allNamesButton && allNamesButton.querySelector('span');
  if (!grid || !search || !clearButton || !resetButton || !count || !savedNamesFeedback || !empty || !emptyMessage || !allNamesButton || !allNamesCount || !savedNamesButton || !savedNamesCount || !wordmarkRail || !wordmarkMotionToggle) {
    console.error('The Asma ul Husna page is missing required controls.');
    return;
  }

  const validNames = Array.isArray(names) && names.length > 0 && names.every(function (name) {
    return Array.isArray(name) && name.length === 3 && name.every(function (value) {
      return typeof value === 'string' && value.trim().length > 0;
    });
  });
  if (!validNames) {
    count.textContent = 'The Names could not be loaded.';
    emptyMessage.textContent = 'The Names could not be loaded. Reload this page to try again.';
    empty.hidden = false;
    grid.hidden = true;
    search.disabled = true;
    allNamesButton.disabled = true;
    savedNamesButton.disabled = true;
    console.error('The Asma ul Husna data is missing or invalid.');
    return;
  }
  allNamesCount.textContent = String(names.length);

  const savedNamesKey = 'ruqyah-as-ma-husna-saved-v1';
  let savedNameIds = new Set();
  let showSavedOnly = false;
  try {
    const storedNames = JSON.parse(localStorage.getItem(savedNamesKey) || '[]');
    if (Array.isArray(storedNames)) {
      savedNameIds = new Set(storedNames.filter(function (id) {
        return Number.isInteger(id) && id >= 1 && id <= names.length;
      }));
    }
  } catch (error) {
    if (!(error instanceof SyntaxError) && !(error instanceof DOMException)) throw error;
    savedNameIds = new Set();
    savedNamesFeedback.textContent = 'Saved Names could not be loaded from browser storage. Changes will last for this visit.';
  }

  function normalizeSearch(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  const fragment = document.createDocumentFragment();
  names.forEach(function (name, index) {
    const card = document.createElement('article');
    card.className = 'name-card';
    card.dataset.nameId = String(index + 1);
    card.dataset.search = normalizeSearch(name.join(' '));

    const top = document.createElement('div');
    top.className = 'name-card__top';
    const number = document.createElement('span');
    number.className = 'name-card__number';
    number.textContent = String(index + 1).padStart(2, '0');
    const saveButton = document.createElement('button');
    saveButton.className = 'name-card__save';
    saveButton.type = 'button';
    saveButton.dataset.saveName = String(index + 1);
    saveButton.setAttribute('aria-pressed', String(savedNameIds.has(index + 1)));
    saveButton.setAttribute('aria-label', savedNameIds.has(index + 1)
      ? 'Remove ' + name[0] + ' from saved names'
      : 'Save ' + name[0] + ' for later');
    saveButton.title = savedNameIds.has(index + 1)
      ? 'Remove from saved names'
      : 'Save this Name for later';
    saveButton.classList.toggle('is-saved', savedNameIds.has(index + 1));
    saveButton.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.8L6 21V4.75Z"></path></svg>';
    top.append(number, saveButton);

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

  function updateSavedView() {
    savedNamesCount.textContent = String(savedNameIds.size);
    savedNamesButton.setAttribute('aria-pressed', String(showSavedOnly));
    allNamesButton.setAttribute('aria-pressed', String(!showSavedOnly));
    savedNamesButton.classList.toggle('is-active', showSavedOnly);
    allNamesButton.classList.toggle('is-active', !showSavedOnly);
  }

  function updateSaveButton(button, nameIndex) {
    const isSaved = savedNameIds.has(nameIndex);
    const name = names[nameIndex - 1];
    button.setAttribute('aria-pressed', String(isSaved));
    button.setAttribute('aria-label', isSaved
      ? 'Remove ' + name[0] + ' from saved names'
      : 'Save ' + name[0] + ' for later');
    button.title = isSaved ? 'Remove from saved names' : 'Save this Name for later';
    button.classList.toggle('is-saved', isSaved);
  }

  grid.addEventListener('click', function (event) {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest('[data-save-name]');
    if (!button) return;
    const nameIndex = Number(button.dataset.saveName);
    if (!Number.isInteger(nameIndex) || nameIndex < 1 || nameIndex > names.length) return;

    const wasSaved = savedNameIds.has(nameIndex);
    const willDisappearFromCurrentView = showSavedOnly && wasSaved;
    if (wasSaved) savedNameIds.delete(nameIndex);
    else savedNameIds.add(nameIndex);

    try {
      localStorage.setItem(savedNamesKey, JSON.stringify(Array.from(savedNameIds).sort(function (a, b) { return a - b; })));
      savedNamesFeedback.textContent = names[nameIndex - 1][0] + (wasSaved ? ' removed from your saved Names.' : ' saved on this device.');
    } catch (error) {
      if (!(error instanceof DOMException)) throw error;
      savedNamesFeedback.textContent = names[nameIndex - 1][0] + (wasSaved ? ' removed from your saved Names for this visit only because browser storage is unavailable.' : ' saved for this visit only because browser storage is unavailable.');
    }
    updateSaveButton(button, nameIndex);
    updateSavedView();
    filterNames();
    if (willDisappearFromCurrentView) savedNamesButton.focus();
  });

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
    document.body.classList.toggle('asma-motion-paused', isPaused);
    const label = isPaused ? 'Resume names and RGB light' : 'Pause names and RGB light';
    wordmarkMotionToggle.dataset.paused = String(isPaused);
    wordmarkMotionToggle.setAttribute('aria-pressed', String(isPaused));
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
      const matchesSavedView = !showSavedOnly || savedNameIds.has(Number(card.dataset.nameId));
      card.hidden = !matches || !matchesSavedView;
      if (!card.hidden) visible += 1;
    });
    count.textContent = showSavedOnly
      ? 'Showing ' + visible + ' of ' + savedNameIds.size + ' saved ' + (savedNameIds.size === 1 ? 'Name' : 'Names')
      : query
        ? 'Showing ' + visible + ' of ' + names.length + ' Names'
        : 'Showing all ' + names.length + ' Names';
    emptyMessage.textContent = showSavedOnly && savedNameIds.size === 0
      ? 'No saved Names yet. Use a bookmark button to keep a Name here.'
      : showSavedOnly
        ? 'No saved Names match that search.'
        : 'No Names match that search.';
    empty.hidden = visible !== 0;
    clearButton.hidden = !search.value;
  }

  allNamesButton.addEventListener('click', function () {
    showSavedOnly = false;
    updateSavedView();
    filterNames();
  });
  savedNamesButton.addEventListener('click', function () {
    showSavedOnly = true;
    updateSavedView();
    filterNames();
  });

  search.addEventListener('input', filterNames);
  clearButton.addEventListener('click', function () {
    search.value = '';
    filterNames();
    search.focus();
  });
  resetButton.addEventListener('click', function () {
    search.value = '';
    showSavedOnly = false;
    updateSavedView();
    filterNames();
    search.focus();
  });
  document.addEventListener('keydown', function (event) {
    const activeElement = document.activeElement;
    const isEditing = activeElement && activeElement.matches('input, textarea, select, [contenteditable="true"]');
    let shortcutsEnabled = true;
    try {
      shortcutsEnabled = localStorage.getItem('heynuo_shortcuts_enabled') !== 'false';
    } catch (error) {
      shortcutsEnabled = true;
    }
    if (event.key === '/' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && !isEditing && shortcutsEnabled) {
      event.preventDefault();
      search.focus();
    }
    if (event.key === 'Escape' && activeElement === search && search.value) {
      search.value = '';
      filterNames();
    }
  });
  updateSavedView();
  filterNames();
})();
