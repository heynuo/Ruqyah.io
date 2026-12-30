const siteConfig = require('./tailwind.config.cjs');

module.exports = {
  ...siteConfig,
  content: [
    './index.html',
    './js/buttons.js',
    './js/audio-reciter-data.js',
    './js/home-page.js',
    './js/r2-config.js',
    './js/r2-media.js',
    './js/script.js',
    './js/shared-layout.js'
  ]
};
