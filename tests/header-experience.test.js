const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

const sharedLayoutJs = read('js/shared-layout.js');
const sharedLayoutCss = read('css/shared-layout.css');
const sharedLayoutMinJs = read('js/shared-layout.min.js');
const sharedLayoutMinCss = read('css/shared-layout.min.css');

test('the shared header renders a decorative scroll-progress hairline', () => {
  assert.match(sharedLayoutJs, /id="headerProgress"[^>]*aria-hidden="true"/);
  assert.match(sharedLayoutJs, /id="headerProgressBar"/);
  assert.match(
    sharedLayoutCss,
    /#heynuo-header \.heynuo-header-progress \{[\s\S]*?position:\s*absolute;[\s\S]*?height:\s*2px;/
  );
  // Pages load the minified bundle, so the feature must survive the build.
  assert.match(sharedLayoutMinJs, /headerProgress/);
  assert.match(sharedLayoutMinCss, /heynuo-header-progress/);
});

test('the progress bar is scroll-linked and clamped to the page', () => {
  const block = sharedLayoutJs.match(/var syncHeaderScrollState = function \(\) \{[\s\S]*?\n      \};/)?.[0];
  assert.ok(block, 'the header scroll sync function should exist');
  assert.match(block, /Math\.min\(1, Math\.max\(0, window\.scrollY \/ scrollable\)\)/);
  assert.match(block, /style\.transform = 'scaleX\('/);
  assert.match(sharedLayoutJs, /addEventListener\('resize', onHeaderScroll, \{ passive: true \}\)/);
});

test('the mobile drawer keeps keyboard focus inside while open', () => {
  assert.match(sharedLayoutJs, /var drawerFocusables = function/);
  assert.match(sharedLayoutJs, /if \(event\.key !== 'Tab'\) return;/);
  assert.match(sharedLayoutJs, /event\.shiftKey \? last : first/);
  assert.match(sharedLayoutJs, /if \(mobileNav\.classList\.contains\('is-open'\)\) items\[0\]\.focus\(\)/);
  assert.match(
    sharedLayoutJs,
    /if \(target && target\.isConnected && target\.getClientRects\(\)\.length\) target\.focus\(\)/
  );
});
