(function () {
  'use strict';

  const track = document.getElementById('home-asma-track');
  const motionToggle = document.getElementById('home-asma-motion');
  const names = window.ASMA_UL_HUSNA_NAMES;
  if (!track || !motionToggle) {
    console.error('The homepage Asma ul Husna strip is missing required controls.');
    return;
  }
  if (!Array.isArray(names) || !names.length || !names.every(function (name) {
    return Array.isArray(name) && typeof name[0] === 'string' && name[0].trim().length > 0;
  })) {
    console.error('The homepage Asma ul Husna data is missing or invalid.');
    return;
  }

  function buildSet(className) {
    const set = document.createElement('div');
    set.className = className;
    names.forEach(function (name) {
      const item = document.createElement('span');
      item.className = 'home-asma-strip__name';
      item.textContent = name[0];
      set.append(item);
    });
    return set;
  }

  track.append(
    buildSet('home-asma-strip__set'),
    buildSet('home-asma-strip__set home-asma-strip__set--duplicate')
  );
  motionToggle.addEventListener('click', function () {
    const isPaused = track.classList.toggle('is-paused');
    const label = isPaused ? 'Resume the moving Names' : 'Pause the moving Names';
    motionToggle.setAttribute('aria-pressed', String(isPaused));
    motionToggle.setAttribute('aria-label', label);
    motionToggle.setAttribute('title', label);
  });
})();
