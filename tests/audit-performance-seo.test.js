const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const indexHtml = read('index.html');
const quranHtml = read('quran.html');
const verseHtml = read('quran-verses.html');
const versePageScript = read('js/quran-verses-page.js');
const videosHtml = read('videos.html');
const sharedCss = read('css/shared-layout.css');
const tailwindTokens = read('js/tailwind-config.js');
const sitemap = read('sitemap.xml');
const serviceWorker = read('sw.js');
const sharedLayoutSource = read('js/shared-layout.js');
const buildAssets = read('tools/build-assets.mjs');

test('the homepage keeps its featured story and on-page video library with deferred media', () => {
  assert.match(indexHtml, /id="tawakkul-motion-story"/);
  assert.match(indexHtml, /id="video-library"/);
  assert.match(indexHtml, /id="allah-tribute-section"/);
  assert.match(indexHtml, /data-lazy-src="Tawakkul\.html"/);
  assert.match(indexHtml, /data-lazy-src="Allah\.html"/);
  assert.match(indexHtml, /href="css\/allah-tribute\.css/);
  assert.match(indexHtml, /src="js\/allah-tribute\.js"/);

  const videoLibrary = indexHtml.match(/id="video-library"[\s\S]*?<!-- 7\. ARCHIVE RESOURCES -->/)?.[0] || '';
  const videos = [...videoLibrary.matchAll(/<video\b[^>]*>/g)].map(([tag]) => tag);
  assert.equal(videos.length, 5);
  assert.ok(videos.every((tag) => /preload="none"/.test(tag)));
  assert.equal((videoLibrary.match(/data-media-src="assets\/videos\/video-/g) || []).length, 5);
  assert.doesNotMatch(videoLibrary, /<source\b[^>]*\ssrc=/);

  assert.doesNotMatch(indexHtml, /id="media-archive-promo"/);
  assert.match(videosHtml, /id="tawakkul-motion-story"/);
  assert.match(videosHtml, /id="allah-tribute"/);
  assert.match(videosHtml, /id="media-library"/);
});

test('the video archive uses descriptive names instead of numbered placeholders', () => {
  assert.doesNotMatch(videosHtml, />Video [1-5]<\/h[23]>/);
  for (const title of [
    'Ruqyah Healing Verses (Part 1)',
    'Protection &amp; Concordance Study (Part 2)',
    'Reflection &amp; Contemplation (Part 3)',
    'Tafsir &amp; Scholastic Context (Part 4)',
    'Complete Ruqyah Master Compilation'
  ]) {
    assert.ok(videosHtml.includes(title), `videos.html should include "${title}"`);
  }
});

test('the homepage keeps Arabic text at regular weight and preserves Inter Latin Extended', () => {
  assert.doesNotMatch(indexHtml, /class="[^"]*font-arabic-sacred[^"]*\bfont-(?:bold|semibold)\b/);
  assert.doesNotMatch(sharedCss, /amiri-(?:italic-400|normal-400|normal-700)-latin\.woff2/);
  assert.match(sharedCss, /inter-normal-400-800-latin-ext\.woff2/);
  assert.match(sharedCss, /amiri-normal-400-arabic\.woff2/);
});

test('the verse archive avoids loading unused Amiri Arabic weight and style files', () => {
  assert.doesNotMatch(verseHtml, /class="italic font-arabic-sacred[^"]*"[^>]*>[^<]*[\u0600-\u06ff]/i);
  assert.doesNotMatch(versePageScript, /font-arabic-sacred text-xs font-semibold/);
});

test('the code font uses the platform monospace face first', () => {
  assert.match(tailwindTokens, /"code-mono":\s*\["ui-monospace"/);
});

test('homepage loads a focused Tailwind bundle built from homepage dependencies', () => {
  assert.match(indexHtml, /css\/tailwind\.home\.generated\.css/);
  const homeConfig = read('tailwind.home.config.cjs');
  assert.match(homeConfig, /index\.html/);
  assert.doesNotMatch(homeConfig, /['"]\.\/\*\.html/);
  assert.ok(
    fs.statSync(path.join(root, 'css/tailwind.home.generated.css')).size <
      fs.statSync(path.join(root, 'css/tailwind.generated.css')).size,
    'the homepage Tailwind bundle should be smaller than the site-wide bundle'
  );
});

test('the Quran reader loads a focused Tailwind bundle built from its dependencies', () => {
  assert.match(quranHtml, /css\/tailwind\.quran\.generated\.css/);
  const quranConfig = read('tailwind.quran.config.cjs');
  assert.match(quranConfig, /quran\.html/);
  assert.match(quranConfig, /js\/quran-page\.js/);
  assert.doesNotMatch(quranConfig, /['"]\.\/\*\.html/);
  assert.ok(
    fs.statSync(path.join(root, 'css/tailwind.quran.generated.css')).size <
      fs.statSync(path.join(root, 'css/tailwind.generated.css')).size,
    'the Quran Tailwind bundle should be smaller than the site-wide bundle'
  );
  assert.match(
    serviceWorker,
    /css\/tailwind\.quran\.generated\.css\?v=\$\{BUILD_STAMP\}/,
    'the worker should precache the Quran bundle'
  );
});

test('the verse archive loads a focused Tailwind bundle built from its dependencies', () => {
  assert.match(verseHtml, /css\/tailwind\.verses\.generated\.css/);
  const versesConfig = read('tailwind.verses.config.cjs');
  assert.match(versesConfig, /quran-verses\.html/);
  assert.match(versesConfig, /js\/quran-verses-page\.js/);
  assert.doesNotMatch(versesConfig, /['"]\.\/\*\.html/);
  assert.ok(
    fs.statSync(path.join(root, 'css/tailwind.verses.generated.css')).size <
      fs.statSync(path.join(root, 'css/tailwind.generated.css')).size,
    'the verse archive Tailwind bundle should be smaller than the site-wide bundle'
  );
  assert.match(
    serviceWorker,
    /css\/tailwind\.verses\.generated\.css\?v=\$\{BUILD_STAMP\}/,
    'the worker should precache the verse archive bundle'
  );
});

test('the button runtime only loads on pages that use it', () => {
  const pages = fs.readdirSync(root).filter((file) => file.endsWith('.html') && !file.startsWith('_'));
  for (const page of pages) {
    const html = read(page);
    const usesRuntime =
      /class="(?:[^"]*\s)?btn(?:\s[^"]*)?"/.test(html) || html.includes('data-offline-disable');
    if (html.includes('buttons.min.js')) {
      assert.ok(usesRuntime, `${page} loads buttons.min.js but has no .btn control`);
    }
  }
});

test('shared layout is minified, deferred, and included in the asset build', () => {
  assert.match(buildAssets, /js\/shared-layout\.js/);
  assert.match(buildAssets, /js\/shared-layout\.min\.js/);

  const pages = fs.readdirSync(root).filter((file) => file.endsWith('.html'));
  const pagesWithSharedLayout = pages.filter((file) =>
    read(file).includes('js/shared-layout.min.js')
  );
  assert.ok(pagesWithSharedLayout.length >= 9);
  for (const file of pagesWithSharedLayout) {
    assert.match(read(file), /<script defer src="js\/shared-layout\.min\.js/);
    assert.doesNotMatch(read(file), /src="js\/shared-layout\.js/);
  }

  assert.match(serviceWorker, /'js\/shared-layout\.min\.js'/);
  assert.doesNotMatch(serviceWorker, /'js\/shared-layout\.js'/);
});

test('test pages are not indexed or precached and the retired heart link is not promoted', () => {
  const testPages = [
    'animated-heart-emoji.html',
    'Byealtareremix.html',
    'rainbow.html',
    'rgb-strip.html',
    'disco-lights.html'
  ];

  for (const page of testPages) {
    assert.doesNotMatch(sitemap, new RegExp(page.replace('.', '\\.')));
    assert.doesNotMatch(serviceWorker, new RegExp(`'${page.replace('.', '\\.')}'`));
  }

  assert.doesNotMatch(read('js/script.js'), /animated-heart-emoji\.html/);
  assert.doesNotMatch(sharedLayoutSource, /animated-heart-emoji\.html/);
});

test('the search suggestions are numbered sequentially', () => {
  const start = indexHtml.indexOf('id="searchResultsList"');
  const end = indexHtml.indexOf('id="shortcutsModal"', start);
  const suggestions = indexHtml.slice(start, end).match(/>0[1-3]<\/span>/g) || [];
  assert.deepEqual(suggestions, ['>01</span>', '>02</span>', '>03</span>']);
});

test('search inputs keep a visible keyboard focus indicator', () => {
  const pages = fs.readdirSync(root).filter((file) => file.endsWith('.html'));
  for (const page of pages) {
    const html = read(page);
    for (const [, input] of html.matchAll(/<input\b[^>]*>/g)) {
      if (/search/.test(input)) {
        assert.ok(
          !/focus:outline-none focus:ring-0/.test(input),
          `${page} search input strips focus without a visible replacement`
        );
      }
    }
  }
});

test('llms.txt exists for agentic browsing discovery', () => {
  assert.ok(fs.existsSync(path.join(root, 'llms.txt')), 'llms.txt should exist at the site root');
  const llms = fs.readFileSync(path.join(root, 'llms.txt'), 'utf8');
  assert.ok(llms.includes('# Ruqyah'), 'llms.txt should name the site');
  assert.ok(llms.includes('https://heynuo.github.io/Ruqyah.io/'), 'llms.txt should link the homepage');
});
