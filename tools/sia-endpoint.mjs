import { isIP } from 'node:net';

function isLoopbackHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (host === 'localhost' || host.endsWith('.localhost')) return true;

  const family = isIP(host);
  if (family === 4) return host.startsWith('127.');
  return family === 6 && host === '::1';
}

export function validateSiaEndpoint(value) {
  const endpoint = String(value || '').trim();
  let parsedEndpoint;

  try {
    parsedEndpoint = new URL(endpoint);
    if (!['http:', 'https:'].includes(parsedEndpoint.protocol)) throw new Error();
  } catch {
    throw new Error('SIA_ENDPOINT must be an HTTP(S) URL, such as http://127.0.0.1:8000.');
  }

  if (parsedEndpoint.protocol === 'http:' && !isLoopbackHost(parsedEndpoint.hostname)) {
    throw new Error('SIA_ENDPOINT must use HTTPS for non-loopback hosts; keep the s3d gateway on loopback.');
  }

  return endpoint;
}
