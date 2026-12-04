const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const versePageScript = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'quran-verses-page.js'),
  'utf8'
);

const bookmarkHelpers = versePageScript.match(
  /function getBookmarkIds\(\) \{[\s\S]*?(?=\n      \/\/ 3\. Attach Card Interactive Handlers)/
);
assert.ok(bookmarkHelpers, 'the verse page should define its bookmark state helpers');

class FakeClassList {
  constructor() {
    this.values = new Set();
  }

  toggle(name, force) {
    if (force) this.values.add(name);
    else this.values.delete(name);
  }

  contains(name) {
    return this.values.has(name);
  }
}

class FakeBookmarkButton {
  constructor(id) {
    this.attributes = new Map([['data-id', id]]);
    this.classList = new FakeClassList();
    this.icon = { textContent: 'bookmark_border' };
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  querySelector(selector) {
    return selector === '.material-symbols-outlined' ? this.icon : null;
  }
}

function createBookmarkHarness(initialValue, buttons) {
  let savedValue = initialValue;
  const context = {
    localStorage: {
      getItem(key) {
        return key === 'heynuo-bookmarks' ? savedValue : null;
      },
      setItem(key, value) {
        if (key === 'heynuo-bookmarks') savedValue = value;
      }
    },
    document: {
      querySelectorAll() {
        return buttons;
      }
    }
  };
  const helpers = vm.runInNewContext(
    `${bookmarkHelpers[0]}\n({ getBookmarkIds, refreshBookmarkStates, toggleBookmarkState })`,
    context
  );

  return {
    ...helpers,
    readSavedIds() {
      return JSON.parse(savedValue);
    }
  };
}

test('verse bookmark state ignores legacy non-string entries and renders saved IDs', () => {
  const savedButton = new FakeBookmarkButton('2:255');
  const unsavedButton = new FakeBookmarkButton('2:256');
  const legacyObject = { url: 'quran.html', title: 'legacy bookmark' };
  const harness = createBookmarkHarness(JSON.stringify(['2:255', legacyObject, 7]), [
    savedButton,
    unsavedButton
  ]);

  assert.deepEqual(Array.from(harness.getBookmarkIds()), ['2:255']);

  harness.refreshBookmarkStates();
  assert.equal(savedButton.getAttribute('aria-pressed'), 'true');
  assert.equal(savedButton.icon.textContent, 'bookmark');
  assert.equal(savedButton.classList.contains('text-amber-700'), true);
  assert.equal(unsavedButton.getAttribute('aria-pressed'), 'false');
  assert.equal(unsavedButton.icon.textContent, 'bookmark_border');
});

test('toggling a verse bookmark updates every matching card and table control', () => {
  const cardButton = new FakeBookmarkButton('2:255');
  const tableButton = new FakeBookmarkButton('2:255');
  const unrelatedButton = new FakeBookmarkButton('2:256');
  const harness = createBookmarkHarness('[]', [cardButton, tableButton, unrelatedButton]);

  harness.toggleBookmarkState('2:255');
  assert.deepEqual(Array.from(harness.readSavedIds()), ['2:255']);
  for (const button of [cardButton, tableButton]) {
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(button.icon.textContent, 'bookmark');
  }
  assert.equal(unrelatedButton.getAttribute('aria-pressed'), null);

  harness.toggleBookmarkState('2:255');
  assert.deepEqual(Array.from(harness.readSavedIds()), []);
  for (const button of [cardButton, tableButton]) {
    assert.equal(button.getAttribute('aria-pressed'), 'false');
    assert.equal(button.icon.textContent, 'bookmark_border');
  }
});
