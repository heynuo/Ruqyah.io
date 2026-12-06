import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const missing = [];

function exists(relativeUrl) {
  const clean = relativeUrl.split(/[?#]/, 1)[0].replace(/^\/+/, '');
  if (!clean || clean.endsWith('/')) return true;
  const abs = path.resolve(root, clean);
  const relativePath = path.relative(root, abs);
  if (relativePath === '..' || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath)) return true;
  return fs.existsSync(abs);
}

function check(file, url) {
  if (!url || /^(https?:|data:|blob:|mailto:|tel:|#|javascript:)/i.test(url)) return;
  if (!exists(url)) missing.push(`${file} -> ${url.split(/[?#]/, 1)[0]}`);
}

for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const [tag] of html.matchAll(/<[a-z][^>]*>/gi)) {
    const attributes = new Map();
    for (const [, name, doubleQuoted, singleQuoted] of tag.matchAll(/\s([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      attributes.set(name.toLowerCase(), doubleQuoted ?? singleQuoted);
    }

    for (const name of ['src', 'href', 'poster']) {
      if (attributes.has(name) && !attributes.has(`data-media-${name}`)) {
        check(file, attributes.get(name));
      }
    }
  }
}

const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const precache = sw.match(/\bconst\s+PRECACHE_URLS\s*=\s*\[([\s\S]*?)\];/);
if (!precache) {
  console.error('sw.js: could not find PRECACHE_URLS array');
} else {
  for (const match of precache[1].matchAll(/'([^']*)'|"([^"]*)"|`([^`]*)`/g)) {
    const url = (match[1] ?? match[2] ?? match[3]).replace(/\$\{[^}]+\}/g, '');
    check('sw.js', url);
  }
}

console.log(missing.length ? missing.join('\n') : 'no missing local refs');
process.exit(missing.length || !precache ? 1 : 0);
