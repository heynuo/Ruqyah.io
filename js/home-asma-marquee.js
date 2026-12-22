(function () {
  'use strict';

  const track = document.getElementById('home-asma-track');
  const names = window.ASMA_UL_HUSNA_NAMES;
  if (!track || !Array.isArray(names) || !names.length) return;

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
})();
