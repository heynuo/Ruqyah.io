const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const checker = path.join(__dirname, '..', 'tools', 'check-local-refs.mjs');

test('local reference checker ignores R2 media and unrelated service-worker strings', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ruqyah-local-refs-'));

  try {
    fs.mkdirSync(path.join(root, 'css'));
    fs.mkdirSync(path.join(root, 'assets', 'videos'), { recursive: true });
    fs.writeFileSync(path.join(root, 'index.html'), [
      '<a href="present.html">Present</a>',
      '<a href="missing.html">Missing</a>',
      '<a href="assets/videos/remote.mp4" data-media-href="assets/videos/remote.mp4">Remote</a>',
      '<video><source data-media-src="assets/videos/remote.mp4"></video>'
    ].join('\n'));
    fs.writeFileSync(path.join(root, 'present.html'), '');
    fs.writeFileSync(path.join(root, 'css', 'app.css'), '');
    fs.writeFileSync(path.join(root, 'sw.js'), [
      'const PRECACHE_URLS = [',
      "  './', 'index.html', 'missing-offline.js', `css/app.css?v=${BUILD_STAMP}`",
      '];',
      "self.addEventListener('install', () => 'SKIP_WAITING');"
    ].join('\n'));

    const result = spawnSync(process.execPath, [checker], {
      cwd: root,
      encoding: 'utf8'
    });

    assert.equal(result.status, 1);
    assert.equal(result.stderr, '');
    assert.deepEqual(result.stdout.trim().split(/\r?\n/).sort(), [
      'index.html -> missing.html',
      'sw.js -> missing-offline.js'
    ]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
