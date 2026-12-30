const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

function loadScript(file, globals) {
  const context = {};
  vm.createContext(context);
  vm.runInContext(`${read(file)}\n;globalThis.__exports = {${globals.join(', ')}};`, context, { filename: file });
  return context.__exports;
}

function loadVerseData(file) {
  return loadScript(file, ['MASTER_VERSES_DATA', 'TOP_CROSS_REFERENCED_ADDITIONAL', 'MASTER_COMPILATION_META']);
}

test('the verse dataset ships in a compact, lossless form', () => {
  const source = loadVerseData('js/data/master-verses-data.js');
  const shipped = loadVerseData('js/data/master-verses-data.min.js');

  assert.equal(shipped.MASTER_VERSES_DATA.length, 108);
  assert.equal(shipped.TOP_CROSS_REFERENCED_ADDITIONAL.length, 3);

  // Values, missing fields, nulls, and key order all have to survive the
  // compact encoding because the page exports the decoded objects as JSON.
  assert.equal(JSON.stringify(shipped.MASTER_VERSES_DATA), JSON.stringify(source.MASTER_VERSES_DATA));
  assert.equal(JSON.stringify(shipped.TOP_CROSS_REFERENCED_ADDITIONAL), JSON.stringify(source.TOP_CROSS_REFERENCED_ADDITIONAL));
  assert.equal(JSON.stringify(shipped.MASTER_COMPILATION_META), JSON.stringify(source.MASTER_COMPILATION_META));

  const size = fs.statSync(path.join(root, 'js/data/master-verses-data.min.js')).size;
  assert.ok(size < 120000, `compact verse dataset should stay below 120 KB, found ${size} bytes`);
});

test('the Quran directory data is compacted at build time without loss', async () => {
  const { compactSurahs } = await import(pathToFileURL(path.join(root, 'tools/compact-surahs.mjs')).href);
  const source = read('js/quran-page.js');
  const { code, data, compactSnippet } = compactSurahs(source);

  assert.equal(data.length, 114);
  const context = {};
  vm.createContext(context);
  vm.runInContext(`${compactSnippet}\n;globalThis.__surahs = SURAHS;`, context);
  assert.equal(JSON.stringify(context.__surahs), JSON.stringify(data));
  assert.ok(code.length < source.length, 'the transformed build input should be smaller than the source');

  const size = fs.statSync(path.join(root, 'js/quran-page.min.js')).size;
  assert.ok(size < 85000, `compact Quran controller should stay below 85 KB, found ${size} bytes`);
});

test('the asset build regenerates the compact verse dataset and does not overwrite it', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts['build:assets'], /build-verse-data/);

  const build = read('tools/build-assets.mjs');
  assert.doesNotMatch(build, /master-verses-data/, 'the generic minifier must not clobber the compact dataset');
});
