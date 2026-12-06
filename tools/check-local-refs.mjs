import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const missing = [];

function exists(relativeUrl) {
  const clean = relativeUrl.split('?')[0].split('#')[0];
  if (!clean || clean.endsWith('/')) return true;
  const abs = path.resolve(root, clean);
  if (!abs.startsWith(root)) return true;
  return fs.existsSync(abs);
}

function check(file, url) {
  if (!url || /^(https?:|data:|mailto:|tel:|#|javascript:)/i.test(url)) return;
  if (!exists(url)) missing.push(`${file} -> ${url.split('?')[0]}`);
}

const attr = /(?:src|href|poster)=["']([^"']+)["']/g;
for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.html'))) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  for (const match of html.matchAll(attr)) check(file, match[1]);
}

const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
for (const match of sw.matchAll(/'([^']+)'/g)) {
  const url = match[1];
  if (url === './' || url.includes('${')) continue;
  if (!exists(url)) missing.push(`sw.js -> ${url.split('?')[0]}`);
}

console.log(missing.length ? missing.join('\n') : 'no missing local refs');
process.exit(missing.length ? 1 : 0);
