import { createReadStream } from 'node:fs';
import { lstat, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_MEDIA_PATHS = [
  'assets/videos',
  'assets/allah-background-videos',
  'assets/audio',
  'assets/pdf'
];
const CACHE_CONTROL = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';
const MIME_TYPES = {
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.m4a': 'audio/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.webp': 'image/webp'
};
const MEDIA_REFERENCE_PATTERN = /assets\/(?:videos|allah-background-videos|audio|pdf)\/[A-Za-z0-9._/-]+\.(?:gif|ico|jpeg|jpg|m4a|m4v|mov|mp3|mp4|pdf|png|svg|wav|webm|webp)(?:\?[^"'`\s)]*)?/gi;

function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1].startsWith('#')) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
    values[match[1]] = value;
  }
  return values;
}

function parseAccountNumber(args) {
  const accountArgs = args.filter((arg) => arg.startsWith('--account='));
  if (accountArgs.length > 1) throw new Error('Use --account only once.');
  if (!accountArgs.length) return 1;

  const value = accountArgs[0].slice('--account='.length);
  if (!/^[1-9]\d*$/.test(value)) throw new Error('--account must be a positive integer.');
  return Number(value);
}

function getEnvFileName(accountNumber) {
  return accountNumber === 1 ? '.env.r2' : `.env.r2-${accountNumber}`;
}

function parsePublicBaseUrl(name, value) {
  if (!value) return '';
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a public HTTPS origin.`);
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.pathname !== '/' ||
      parsed.search || parsed.hash || /\.r2\.cloudflarestorage\.com$/i.test(parsed.hostname)) {
    throw new Error(`${name} must be a public HTTPS origin (custom domain or r2.dev), not an S3 API endpoint.`);
  }
  return parsed.toString().replace(/\/+$/, '');
}

async function loadConfig(accountNumber, { requireCredentials = true } = {}) {
  const envFileName = getEnvFileName(accountNumber);
  const envPath = path.join(ROOT, envFileName);
  let env;
  try {
    env = parseEnv(await readFile(envPath, 'utf8'));
  } catch {
    const exampleFileName = accountNumber === 1 ? '.env.r2.example' : `${envFileName}.example`;
    throw new Error(`Missing ${envFileName}. Copy ${exampleFileName} to ${envFileName} and add your R2 settings.`);
  }

  const required = ['R2_ACCOUNT_ID', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'];
  if (requireCredentials) {
    const missing = required.filter((key) => !env[key]);
    if (missing.length) throw new Error(`Fill in these settings in ${envFileName}: ${missing.join(', ')}.`);
  }

  return {
    ...env,
    accountNumber,
    publicBaseUrl: parsePublicBaseUrl('R2_PUBLIC_BASE_URL', env.R2_PUBLIC_BASE_URL),
    sourcePublicBaseUrl: parsePublicBaseUrl('R2_SOURCE_PUBLIC_URL', env.R2_SOURCE_PUBLIC_URL)
  };
}

async function collectFiles(inputPaths, { allowMissingInputs = false } = {}) {
  const found = [];

  async function visit(targetPath, allowMissing = false) {
    const absolutePath = path.resolve(ROOT, targetPath);
    const relativePath = path.relative(ROOT, absolutePath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      throw new Error(`Path must stay inside the project: ${targetPath}`);
    }

    let info;
    try {
      info = await lstat(absolutePath);
    } catch (error) {
      if (allowMissing && error.code === 'ENOENT') return;
      throw error;
    }

    if (info.isSymbolicLink()) throw new Error(`Symbolic links are not uploaded: ${targetPath}`);
    if (info.isDirectory()) {
      const entries = await readdir(absolutePath, { withFileTypes: true });
      for (const entry of entries) {
        await visit(path.join(relativePath, entry.name));
      }
      return;
    }

    if (!info.isFile()) return;
    const extension = path.extname(absolutePath).toLowerCase();
    if (!MIME_TYPES[extension]) {
      throw new Error(`Unsupported media type: ${relativePath}`);
    }
    found.push({
      absolutePath,
      key: relativePath.split(path.sep).join('/'),
      size: info.size,
      contentType: MIME_TYPES[extension]
    });
  }

  for (const inputPath of inputPaths) await visit(inputPath, allowMissingInputs);
  return found.sort((a, b) => a.key.localeCompare(b.key));
}

function formatBytes(bytes) {
  const mib = bytes / (1024 * 1024);
  return `${mib.toFixed(1)} MiB`;
}

async function writePublicConfig(publicBaseUrl) {
  if (!publicBaseUrl) return false;
  const configPath = path.join(ROOT, 'js', 'r2-config.js');
  const contents = [
    '// Public URL only. Keep R2 credentials in the ignored .env.r2 file.',
    `window.RUQYAH_R2_PUBLIC_URL = ${JSON.stringify(publicBaseUrl)};`,
    ''
  ].join('\n');
  await writeFile(configPath, contents, 'utf8');
  return true;
}

async function collectMediaReferences() {
  const keys = new Set();
  const sourceFiles = [];

  async function visitJavaScript(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const absolutePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        await visitJavaScript(absolutePath);
      } else if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.js') {
        sourceFiles.push(absolutePath);
      }
    }
  }

  for (const entry of await readdir(ROOT, { withFileTypes: true })) {
    if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.html') {
      sourceFiles.push(path.join(ROOT, entry.name));
    }
  }
  await visitJavaScript(path.join(ROOT, 'js'));

  for (const sourceFile of sourceFiles) {
    const source = await readFile(sourceFile, 'utf8');
    for (const match of source.matchAll(MEDIA_REFERENCE_PATTERN)) {
      keys.add(match[0].split('?')[0]);
    }
  }

  return [...keys].sort();
}

async function collectMirrorFiles(sourcePublicBaseUrl) {
  if (!sourcePublicBaseUrl) {
    throw new Error('Set R2_SOURCE_PUBLIC_URL in the account config before using --mirror-current.');
  }

  const files = await collectFiles(DEFAULT_MEDIA_PATHS, { allowMissingInputs: true });
  const localKeys = new Set(files.map((file) => file.key));
  const remoteKeys = (await collectMediaReferences()).filter((key) => !localKeys.has(key));

  for (const key of remoteKeys) {
    const sourceUrl = new URL(key, `${sourcePublicBaseUrl}/`);
    const response = await fetch(sourceUrl, { method: 'HEAD' });
    if (!response.ok) {
      throw new Error(`Current public R2 copy is unavailable: ${key} (${response.status}).`);
    }

    files.push({
      key,
      sourceUrl: sourceUrl.toString(),
      size: Number(response.headers.get('content-length')) || 0,
      contentType: MIME_TYPES[path.extname(key).toLowerCase()]
    });
  }

  return files.sort((a, b) => a.key.localeCompare(b.key));
}

async function getUploadBody(file) {
  if (file.absolutePath) return createReadStream(file.absolutePath);

  const response = await fetch(file.sourceUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Could not download current R2 object ${file.key} (${response.status}).`);
  }
  return Readable.fromWeb(response.body);
}

async function verifyPublicMedia(publicBaseUrl) {
  const keys = await collectMediaReferences();
  const results = await Promise.all(keys.map(async (key) => {
    const response = await fetch(new URL(key, `${publicBaseUrl}/`), { method: 'HEAD' });
    return { key, status: response.status };
  }));
  const missing = results.filter((result) => result.status < 200 || result.status >= 300);
  if (missing.length) {
    const details = missing.map(({ key, status }) => `${key} (${status})`).join(', ');
    throw new Error(`Account bucket is not ready to serve all site media; missing or inaccessible: ${details}`);
  }
  console.log(`Verified ${keys.length} referenced media object(s) on the public URL.`);
}

async function main() {
  const args = process.argv.slice(2);
  const accountNumber = parseAccountNumber(args);
  const dryRun = args.includes('--dry-run');
  const mirrorCurrent = args.includes('--mirror-current');
  const switchSite = args.includes('--switch-site');
  const inputPaths = args.filter((arg) => !arg.startsWith('--'));
  if (mirrorCurrent && accountNumber === 1) throw new Error('--mirror-current requires a secondary account.');
  if (mirrorCurrent && inputPaths.length) throw new Error('--mirror-current cannot be combined with custom paths.');

  let config;
  if (mirrorCurrent) {
    config = await loadConfig(accountNumber, { requireCredentials: !dryRun });
  }
  const files = mirrorCurrent
    ? await collectMirrorFiles(config.sourcePublicBaseUrl)
    : await collectFiles(
      inputPaths.length ? inputPaths : DEFAULT_MEDIA_PATHS,
      { allowMissingInputs: inputPaths.length === 0 }
    );

  if (!files.length) throw new Error('No supported media files were found to upload.');
  const totalSize = files.reduce((sum, file) => sum + file.size, 0);
  const action = dryRun ? 'R2 upload preview' : mirrorCurrent ? 'Mirroring current R2 media' : 'Uploading to R2';
  console.log(`${action}: ${files.length} file(s), ${formatBytes(totalSize)} total.`);
  for (const file of files) {
    console.log(`  ${file.key} (${formatBytes(file.size)})${file.sourceUrl ? ' [from current R2]' : ''}`);
  }

  if (dryRun) return;

  config = config || await loadConfig(accountNumber);
  if (switchSite && !config.publicBaseUrl) {
    throw new Error(`Set R2_PUBLIC_BASE_URL in ${getEnvFileName(accountNumber)} before switching the live site.`);
  }
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.R2_ACCESS_KEY_ID,
      secretAccessKey: config.R2_SECRET_ACCESS_KEY
    }
  });

  let cursor = 0;
  let completed = 0;
  const errors = [];
  const worker = async () => {
    while (cursor < files.length) {
      const file = files[cursor++];
      try {
        const upload = new Upload({
          client,
          params: {
            Bucket: config.R2_BUCKET,
            Key: file.key,
            Body: await getUploadBody(file),
            ContentLength: file.size || undefined,
            ContentType: file.contentType,
            CacheControl: CACHE_CONTROL
          },
          partSize: 16 * 1024 * 1024,
          queueSize: 2,
          leavePartsOnError: false
        });
        await upload.done();
        completed += 1;
        console.log(`[${completed}/${files.length}] Uploaded ${file.key}`);
      } catch (error) {
        errors.push({ key: file.key, message: error?.message || 'Unknown upload error' });
        console.error(`Failed to upload ${file.key}: ${error?.message || 'Unknown upload error'}`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(2, files.length) }, worker));
  client.destroy();

  if (errors.length) {
    throw new Error(`${errors.length} upload(s) failed; the site URL was not switched to R2.`);
  }

  if (switchSite) {
    await verifyPublicMedia(config.publicBaseUrl);
    await writePublicConfig(config.publicBaseUrl);
    console.log(`Updated js/r2-config.js to use ${config.publicBaseUrl}. Commit and deploy the site to switch media delivery.`);
  } else if (accountNumber === 1 && config.publicBaseUrl) {
    await writePublicConfig(config.publicBaseUrl);
    console.log(`Updated js/r2-config.js to use ${config.publicBaseUrl}. Commit and deploy the site to switch media delivery to R2.`);
  } else if (accountNumber > 1) {
    console.log('The live site URL was not changed. After all site media is present in this bucket, rerun with --switch-site.');
  } else {
    console.log('Upload complete. Set R2_PUBLIC_BASE_URL to a connected public custom domain to switch the site to R2.');
  }
}

main().catch((error) => {
  console.error(`R2 upload stopped: ${error.message}`);
  process.exitCode = 1;
});
