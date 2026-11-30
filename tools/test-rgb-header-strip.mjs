import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pages = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
  .map((entry) => entry.name);
const stylesheet = 'css/rgb-header-strip.css';
const failures = [];

for (const page of pages) {
  const html = await readFile(path.join(root, page), 'utf8');
  const links = html.match(/<link\b[^>]*href=["']css\/rgb-header-strip\.css(?:\?[^"']*)?["'][^>]*>/gi) ?? [];
  if (links.length !== 1) {
    failures.push(`${page}: expected exactly one link to ${stylesheet}, found ${links.length}`);
  }
}

try {
  const css = await readFile(path.join(root, stylesheet), 'utf8');
  assert.match(css, /html::before/);
  assert.match(css, /position:\s*fixed/);
  assert.match(css, /pointer-events:\s*none/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /@media\s+print/);
} catch (error) {
  failures.push(`${stylesheet}: ${error.message}`);
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`RGB header strip is present and accessible on all ${pages.length} root HTML pages.`);
}
