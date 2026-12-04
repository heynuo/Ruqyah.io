// Build-time compaction for the 114-Surah directory metadata in
// js/quran-page.js. The readable source stays in the repository; the minified
// runtime receives positional rows plus a small decoder instead of 114 objects
// that repeat every property name. Every value, missing field, and key order is
// preserved, so the public SURAHS objects are unchanged at runtime.
import vm from 'node:vm';

const COLUMNS = [
  'id',
  'name',
  'arabic',
  'rawArabic',
  'meaning',
  'ayahs',
  'type',
  'page',
  'revOrder',
  'juz',
  'words',
  'letters',
  'badge',
  'desc'
];

const ARRAY_START = 'const SURAHS = [';

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function findArrayEnd(source, openIndex) {
  let depth = 0;
  let quote = null;

  for (let i = openIndex; i < source.length; i++) {
    const char = source[i];

    if (quote) {
      if (char === '\\') {
        i++;
        continue;
      }
      if (char === quote) quote = null;
      continue;
    }

    if (char === '"' || char === "'" || char === '`') {
      quote = char;
      continue;
    }

    if (char === '/' && source[i + 1] === '/') {
      const lineEnd = source.indexOf('\n', i);
      if (lineEnd === -1) break;
      i = lineEnd;
      continue;
    }

    if (char === '/' && source[i + 1] === '*') {
      const commentEnd = source.indexOf('*/', i + 2);
      if (commentEnd === -1) break;
      i = commentEnd + 1;
      continue;
    }

    if (char === '[') depth++;
    else if (char === ']') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }

  throw new Error('Could not find the end of the SURAHS array.');
}

export function compactSurahs(source) {
  const statementStart = source.indexOf(ARRAY_START);
  if (statementStart === -1) {
    throw new Error('The SURAHS declaration was not found in quran-page.js.');
  }

  const openIndex = source.indexOf('[', statementStart);
  const closeIndex = findArrayEnd(source, openIndex);
  const literal = source.slice(openIndex, closeIndex);
  const data = vm.runInNewContext(`(${literal})`, Object.create(null));

  if (!Array.isArray(data) || data.length !== 114) {
    throw new Error(`Expected 114 Surah records, found ${data.length}.`);
  }

  const rows = data.map((surah, index) => {
    for (const key of Object.keys(surah)) {
      if (!COLUMNS.includes(key)) {
        throw new Error(`Surah ${index + 1} has an unsupported field: ${key}`);
      }
      if (surah[key] === null) {
        throw new Error(`Surah ${index + 1} has a null field (${key}); the compact format uses null for missing fields.`);
      }
    }

    return COLUMNS.map((key) => (key in surah ? surah[key] : null));
  });

  const compactSnippet = [
    `const SURAH_COLUMNS = ${safeJson(COLUMNS)};`,
    `const SURAH_ROWS = ${safeJson(rows)};`,
    'const SURAHS = SURAH_ROWS.map((row) => {',
    '  const surah = {};',
    '  for (let i = 0; i < SURAH_COLUMNS.length; i++) {',
    '    if (row[i] !== null) surah[SURAH_COLUMNS[i]] = row[i];',
    '  }',
    '  return surah;',
    '});'
  ].join('\n');

  const decoded = vm.runInNewContext(`${compactSnippet}\nSURAHS`, Object.create(null));
  if (JSON.stringify(decoded) !== JSON.stringify(data)) {
    throw new Error('The compact Surah encoding changed the dataset.');
  }

  let statementEnd = closeIndex;
  while (/\s/.test(source[statementEnd] || '')) statementEnd++;
  if (source[statementEnd] === ';') statementEnd++;

  return {
    code: `${source.slice(0, statementStart)}${compactSnippet}${source.slice(statementEnd)}`,
    data,
    compactSnippet
  };
}
