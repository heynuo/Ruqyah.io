// Generates the minified runtime assets that the HTML pages load.
// Edit the source files, then run `npm run build:assets` to refresh the
// `.min.js` / `.min.css` copies. The verse dataset is generated separately by
// tools/build-verse-data.mjs, which that script runs first. The originals stay
// in the repository so the code remains readable, reviewable, and testable.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { compactSurahs } from './compact-surahs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const targets = [
  { input: 'js/home-page.js', output: 'js/home-page.min.js', loader: 'js' },
  { input: 'js/quran-page.js', output: 'js/quran-page.min.js', loader: 'js', compact: compactSurahs },
  { input: 'js/quran-verses-page.js', output: 'js/quran-verses-page.min.js', loader: 'js' },
  { input: 'js/script.js', output: 'js/script.min.js', loader: 'js' },
  { input: 'js/shared-layout.js', output: 'js/shared-layout.min.js', loader: 'js' },
  { input: 'js/buttons.js', output: 'js/buttons.min.js', loader: 'js' },
  { input: 'css/shared-layout.css', output: 'css/shared-layout.min.css', loader: 'css' }
];

for (const target of targets) {
  let source = await readFile(path.join(ROOT, target.input), 'utf8');
  if (target.compact) source = target.compact(source).code;
  const result = await transform(source, {
    loader: target.loader,
    minify: true,
    target: target.loader === 'js' ? 'es2020' : undefined,
    legalComments: 'none',
    charset: 'utf8'
  });
  const outputPath = path.join(ROOT, target.output);
  await writeFile(outputPath, result.code);
  const sourceBytes = Buffer.byteLength(source);
  const outputBytes = Buffer.byteLength(result.code);
  console.log(
    `${target.output}  ${(sourceBytes / 1024).toFixed(1)} KiB -> ` +
    `${(outputBytes / 1024).toFixed(1)} KiB (saved ${((sourceBytes - outputBytes) / 1024).toFixed(1)} KiB)`
  );
}
