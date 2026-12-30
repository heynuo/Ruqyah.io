const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const sharedLayoutJs = read('js/shared-layout.js');
const sharedLayoutCss = read('css/shared-layout.css');
const sharedLayoutMinJs = read('js/shared-layout.min.js');
const sharedLayoutMinCss = read('css/shared-layout.min.css');

test('the footer opens with a brand masthead and a top control', () => {
  assert.match(sharedLayoutJs, /class="footer-masthead"/);
  assert.match(sharedLayoutJs, /class="footer-brand-mark"[^>]*>RQ</);
  assert.match(sharedLayoutJs, /class="footer-top-link"/);
  assert.match(sharedLayoutJs, /<h2>Explore<\/h2>/);

  // The feature must survive minification because pages load the bundles.
  assert.match(sharedLayoutMinJs, /footer-masthead/);
  assert.match(sharedLayoutMinCss, /footer-masthead/);
});

test('both back-to-top controls scroll up and return focus to the content', () => {
  assert.match(sharedLayoutJs, /class="footer-top-link"[^>]*data-back-to-top/);
  assert.match(sharedLayoutJs, /class="footer-back-top"[^>]*data-back-to-top/);

  assert.match(sharedLayoutJs, /querySelectorAll\('\[data-back-to-top\]'\)/);
  assert.match(sharedLayoutJs, /mainLandmark\.focus\(\{ preventScroll: true \}\)/);
  assert.match(sharedLayoutJs, /scrollToTop\(\);/);
  // <main> only takes focus when it is programmatically focusable.
  assert.match(sharedLayoutJs, /setAttribute\('tabindex', '-1'\)/);
});

test('footer labels share one uppercase treatment', () => {
  assert.match(
    sharedLayoutCss,
    /#heynuo-footer h2 \{[\s\S]*?font-family:\s*"JetBrains Mono"[\s\S]*?letter-spacing:\s*0\.1em;[\s\S]*?text-transform:\s*uppercase;/
  );
  assert.match(sharedLayoutCss, /--footer-accent:\s*#9cf2e8;/);
});

test('the sitemap collapses to two columns on narrow layouts', () => {
  const block = sharedLayoutCss.match(/@media \(max-width: 1100px\) \{[\s\S]*?\n\}/)?.[0];
  assert.ok(block, 'the 1100px footer breakpoint should exist');
  assert.match(block, /#heynuo-footer \.footer-columns \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
});

test('the footer keeps comfortable touch targets', () => {
  assert.match(
    sharedLayoutCss,
    /#heynuo-footer \.footer-back-top \{[\s\S]*?width: 2\.75rem; height: 2\.75rem;/
  );
  assert.match(sharedLayoutCss, /#heynuo-footer \.footer-back-top \{ width: 44px; height: 44px; \}/);
  assert.match(sharedLayoutCss, /#heynuo-footer \.footer-top-link \{ min-height: 44px; \}/);
});
