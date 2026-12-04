const siteConfig = require('./tailwind.config.cjs');

module.exports = {
  ...siteConfig,
  content: [
    './quran.html',
    './js/quran-page.js',
    './js/r2-config.js',
    './js/r2-media.js',
    './js/script.js',
    './js/shared-layout.js'
  ]
};
