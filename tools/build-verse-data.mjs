// Generates js/data/master-verses-data.min.js from the readable dataset.
//
// The source file repeats every property name on all 111 records. The shipped
// copy stores positional rows plus small dictionaries for repeated values
// (Surah names, source books, categories, cross-reference labels) and derives
// fields that are fully determined by the others (verseRange, alislamAppUrl).
// The decoder restores the exact original objects, including key order, missing
// fields, and null values, so the page and the JSON export are unchanged.
//
// Run through: npm run build:assets
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INPUT = path.join(ROOT, 'js/data/master-verses-data.js');
const OUTPUT = path.join(ROOT, 'js/data/master-verses-data.min.js');

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function unique(values) {
  return [...new Set(values)];
}

function loadSource(source) {
  const context = {};
  vm.createContext(context);
  vm.runInContext(
    `${source}\n;globalThis.__data = { MASTER_VERSES_DATA, TOP_CROSS_REFERENCED_ADDITIONAL, MASTER_COMPILATION_META };`,
    context,
    { filename: 'master-verses-data.js' }
  );
  return context.__data;
}

function loadGenerated(code) {
  const context = {};
  vm.createContext(context);
  vm.runInContext(
    `${code}\n;globalThis.__data = { MASTER_VERSES_DATA, TOP_CROSS_REFERENCED_ADDITIONAL, MASTER_COMPILATION_META };`,
    context,
    { filename: 'master-verses-data.min.js' }
  );
  return context.__data;
}

function verseRange(verse) {
  return `${verse.surah}:${verse.startAyah}${verse.endAyah !== verse.startAyah ? `-${verse.endAyah}` : ''}`;
}

function alislamUrl(verse) {
  return `https://www.alislam.org/quran/app/${verse.surah}:${verse.startAyah || 1}`;
}

function assertEqual(actual, expected, label) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a !== b) {
    throw new Error(`${label} changed during compaction.`);
  }
}

function build(source) {
  const data = loadSource(source);
  const master = data.MASTER_VERSES_DATA;
  const bonus = data.TOP_CROSS_REFERENCED_ADDITIONAL;
  const all = [...master, ...bonus];

  if (!Array.isArray(master) || master.length !== 108) throw new Error('Expected 108 master verses.');
  if (!Array.isArray(bonus) || bonus.length !== 3) throw new Error('Expected 3 bonus verses.');

  const surahMeta = [];
  const surahMetaIndex = new Map();
  const metaKey = (verse) => JSON.stringify(
    verse.surahTranslation === undefined
      ? [verse.surahName, verse.surahNameAr]
      : [verse.surahName, verse.surahNameAr, verse.surahTranslation]
  );

  const sourceBooks = unique(all.map((verse) => verse.sourceBook));
  const categories = unique(all.map((verse) => verse.category));
  const crossReferences = unique(all.map((verse) => verse.crossReferenced).filter((value) => value !== null));

  const sourceBookIndex = new Map(sourceBooks.map((value, index) => [value, index]));
  const categoryIndex = new Map(categories.map((value, index) => [value, index]));
  const crossReferenceIndex = new Map(crossReferences.map((value, index) => [value, index]));

  // Missing values and boolean states are encoded as 0/1/2 so the rows stay
  // compact; `null` and `true`/`false` are restored by the decoder.
  const toRow = (verse, index, isMaster) => {
    const key = metaKey(verse);
    if (!surahMetaIndex.has(key)) {
      surahMetaIndex.set(key, surahMeta.length);
      const meta = [verse.surahName, verse.surahNameAr];
      if (verse.surahTranslation !== undefined) meta.push(verse.surahTranslation);
      surahMeta.push(meta);
    }

    if (verse.verseRange !== verseRange(verse)) {
      throw new Error(`Verse ${verse.id} has a verseRange that cannot be derived.`);
    }
    if (verse.alislamAppUrl !== alislamUrl(verse)) {
      throw new Error(`Verse ${verse.id} has an alislamAppUrl that cannot be derived.`);
    }
    if (!sourceBookIndex.has(verse.sourceBook)) throw new Error(`Unknown source book for verse ${verse.id}.`);
    if (!categoryIndex.has(verse.category)) throw new Error(`Unknown category for verse ${verse.id}.`);
    if (verse.crossReferenced !== null && !crossReferenceIndex.has(verse.crossReferenced)) {
      throw new Error(`Unknown cross-reference label for verse ${verse.id}.`);
    }
    if (isMaster && verse.id !== index + 1) {
      throw new Error(`Master verse ${verse.id} is not in sequential order.`);
    }

    return [
      isMaster ? 0 : verse.id,
      verse.bonusNumber ?? 0,
      verse.surah,
      surahMetaIndex.get(key),
      verse.startAyah,
      verse.endAyah === verse.startAyah ? 0 : verse.endAyah,
      verse.pdfRef ?? 0,
      verse.topic,
      sourceBookIndex.get(verse.sourceBook),
      categoryIndex.get(verse.category),
      verse.crossReferenced === null ? 0 : crossReferenceIndex.get(verse.crossReferenced) + 1,
      verse.isTopCrossReferenced ? 1 : 0,
      verse.isFullSurah === undefined ? 0 : verse.isFullSurah ? 2 : 1,
      verse.audioVerses.length === 1 ? verse.audioVerses[0] : verse.audioVerses,
      verse.arabic,
      verse.transliteration,
      verse.translation
    ];
  };

  const masterRows = master.map((verse, index) => toRow(verse, index, true));
  const bonusRows = bonus.map((verse, index) => toRow(verse, index, false));

  const decode = [
    'function decodeVerseRows(rows) {',
    '  return rows.map((row, index) => {',
    '    const meta = SURAH_META[row[3]];',
    '    const verse = { id: row[0] === 0 ? index + 1 : row[0] };',
    '    if (row[1] !== 0) verse.bonusNumber = row[1];',
    '    verse.surah = row[2];',
    '    verse.surahName = meta[0];',
    '    verse.surahNameAr = meta[1];',
    '    if (meta.length > 2) verse.surahTranslation = meta[2];',
    '    const endAyah = row[5] === 0 ? row[4] : row[5];',
    '    verse.verseRange = verse.surah + ":" + row[4] + (endAyah !== row[4] ? "-" + endAyah : "");',
    '    if (row[6] !== 0) verse.pdfRef = row[6];',
    '    verse.startAyah = row[4];',
    '    verse.endAyah = endAyah;',
    '    verse.topic = row[7];',
    '    verse.sourceBook = SOURCE_BOOKS[row[8]];',
    '    verse.category = CATEGORIES[row[9]];',
    '    verse.crossReferenced = row[10] === 0 ? null : CROSS_REFERENCES[row[10] - 1];',
    '    verse.isTopCrossReferenced = row[11] === 1;',
    '    if (row[12] !== 0) verse.isFullSurah = row[12] === 2;',
    '    verse.audioVerses = Array.isArray(row[13]) ? row[13] : [row[13]];',
    '    verse.arabic = row[14];',
    '    verse.transliteration = row[15];',
    '    verse.translation = row[16];',
    '    verse.alislamAppUrl = "https://www.alislam.org/quran/app/" + verse.surah + ":" + (verse.startAyah || 1);',
    '    return verse;',
    '  });',
    '}'
  ].join('\n');

  const code = [
    `const SURAH_META = ${safeJson(surahMeta)};`,
    `const SOURCE_BOOKS = ${safeJson(sourceBooks)};`,
    `const CATEGORIES = ${safeJson(categories)};`,
    `const CROSS_REFERENCES = ${safeJson(crossReferences)};`,
    decode,
    `const MASTER_VERSES_DATA = decodeVerseRows(${safeJson(masterRows)});`,
    `const TOP_CROSS_REFERENCED_ADDITIONAL = decodeVerseRows(${safeJson(bonusRows)});`,
    `const MASTER_COMPILATION_META = ${safeJson(data.MASTER_COMPILATION_META)};`
  ].join('\n');

  // Verify the readable generated code before minifying it.
  assertEqual(loadGenerated(code), data, 'Generated verse dataset');

  return { code };
}

const source = await readFile(INPUT, 'utf8');
const { code } = build(source);

const minified = await transform(code, {
  loader: 'js',
  minify: true,
  target: 'es2020',
  legalComments: 'none',
  charset: 'utf8'
});

// Verify the exact bytes that will be written.
const shipped = loadSource(source);
assertEqual(loadGenerated(minified.code), shipped, 'Minified verse dataset');

await writeFile(OUTPUT, minified.code);

const sourceBytes = Buffer.byteLength(source);
const outputBytes = Buffer.byteLength(minified.code);
console.log(
  `${path.relative(ROOT, OUTPUT)}  ${(sourceBytes / 1024).toFixed(1)} KiB -> ` +
  `${(outputBytes / 1024).toFixed(1)} KiB (saved ${((sourceBytes - outputBytes) / 1024).toFixed(1)} KiB)`
);
