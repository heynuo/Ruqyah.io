const assert = require('node:assert/strict');
const test = require('node:test');

async function loadValidator() {
  return import('../tools/sia-endpoint.mjs');
}

test('the local Sia gateway accepts loopback HTTP', async () => {
  const { validateSiaEndpoint } = await loadValidator();

  assert.equal(validateSiaEndpoint('http://127.0.0.1:8000'), 'http://127.0.0.1:8000');
  assert.equal(validateSiaEndpoint('http://localhost:8000'), 'http://localhost:8000');
  assert.equal(validateSiaEndpoint('http://[::1]:8000'), 'http://[::1]:8000');
});

test('remote Sia endpoints require HTTPS before S3 credentials are sent', async () => {
  const { validateSiaEndpoint } = await loadValidator();

  assert.throws(
    () => validateSiaEndpoint('http://storage.example.test:8000'),
    /HTTPS for non-loopback hosts/
  );
});

test('remote HTTPS Sia endpoints remain supported', async () => {
  const { validateSiaEndpoint } = await loadValidator();

  assert.equal(
    validateSiaEndpoint('https://storage.example.test:8000'),
    'https://storage.example.test:8000'
  );
});

test('the Sia endpoint rejects unsupported protocols', async () => {
  const { validateSiaEndpoint } = await loadValidator();

  assert.throws(() => validateSiaEndpoint('ftp://storage.example.test'), /HTTP\(S\) URL/);
});
