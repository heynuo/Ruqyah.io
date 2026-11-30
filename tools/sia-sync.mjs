import { createReadStream } from 'node:fs';
import { lstat, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  S3Client
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_BUCKET = 'ruqyah-site-backup';
const DEFAULT_PREFIX = 'ruqyah-site';
const SKIP_DIRECTORIES = new Set(['.git', 'node_modules', '.vscode']);
const SKIP_FILES = new Set(['.mcp.json']);
const MIME_TYPES = {
  '.css': 'text/css',
  '.gif': 'image/gif',
  '.html': 'text/html',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.m4a': 'audio/mp4',
  '.m4v': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1].startsWith('#')) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

function normalizePrefix(value) {
  return value.trim().replace(/^\/+|\/+$/g, '');
}

async function loadConfig() {
  const envPath = path.join(ROOT, '.env.sia');
  let env;
  try {
    env = parseEnv(await readFile(envPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('Missing .env.sia. Copy .env.sia.example to .env.sia and add your s3d settings.');
    }
    throw error;
  }

  const required = ['SIA_ACCESS_KEY_ID', 'SIA_SECRET_ACCESS_KEY'];
  const missing = required.filter(key => !env[key]?.trim());
  if (missing.length) {
    throw new Error(`Missing settings in .env.sia: ${missing.join(', ')}`);
  }

  const endpoint = (env.SIA_ENDPOINT || 'http://127.0.0.1:8000').trim();
  try {
    const parsedEndpoint = new URL(endpoint);
    if (!['http:', 'https:'].includes(parsedEndpoint.protocol)) throw new Error();
  } catch {
    throw new Error('SIA_ENDPOINT must be an HTTP(S) URL, such as http://127.0.0.1:8000.');
  }

  return {
    endpoint,
    region: (env.SIA_REGION || 'us-east-1').trim(),
    bucket: (env.SIA_BUCKET || DEFAULT_BUCKET).trim(),
    prefix: normalizePrefix(env.SIA_BACKUP_PREFIX || DEFAULT_PREFIX),
    accessKeyId: env.SIA_ACCESS_KEY_ID.trim(),
    secretAccessKey: env.SIA_SECRET_ACCESS_KEY.trim()
  };
}

async function collectFiles() {
  const found = [];

  async function visit(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.isDirectory() && SKIP_DIRECTORIES.has(entry.name)) continue;
      if (SKIP_FILES.has(entry.name)) continue;
      if (/^\.env(?:\.|$)/i.test(entry.name)) continue;

      const absolutePath = path.join(directory, entry.name);
      const info = await lstat(absolutePath);
      if (info.isDirectory()) {
        await visit(absolutePath);
      } else if (info.isFile()) {
        const relativePath = path.relative(ROOT, absolutePath);
        found.push({
          absolutePath,
          key: relativePath.split(path.sep).join('/'),
          size: info.size,
          contentType: MIME_TYPES[path.extname(absolutePath).toLowerCase()] || 'application/octet-stream'
        });
      }
    }
  }

  await visit(ROOT);
  return found.sort((a, b) => a.key.localeCompare(b.key));
}

function formatMiB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function createClient(config) {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey
    }
  });
}

async function createBucket(client, bucket) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }));
    console.log(`Bucket already exists: ${bucket}`);
    return;
  } catch (error) {
    const status = error.$metadata?.httpStatusCode;
    if (status !== 404 && error.name !== 'NotFound' && error.name !== 'NoSuchBucket') {
      throw error;
    }
  }
  await client.send(new CreateBucketCommand({ Bucket: bucket }));
  console.log(`Created bucket: ${bucket}`);
}

async function listObjects(client, config) {
  let continuationToken;
  let count = 0;
  let totalBytes = 0;

  do {
    const response = await client.send(new ListObjectsV2Command({
      Bucket: config.bucket,
      Prefix: config.prefix ? `${config.prefix}/` : undefined,
      ContinuationToken: continuationToken
    }));
    for (const object of response.Contents || []) {
      count++;
      totalBytes += object.Size || 0;
      console.log(`  ${object.Key} (${formatMiB(object.Size || 0)})`);
    }
    continuationToken = response.NextContinuationToken;
  } while (continuationToken);

  console.log(`Found ${count} object(s), ${formatMiB(totalBytes)} total.`);
}

async function uploadFiles(client, config, files) {
  let completed = 0;
  for (const file of files) {
    const key = config.prefix ? `${config.prefix}/${file.key}` : file.key;
    const upload = new Upload({
      client,
      params: {
        Bucket: config.bucket,
        Key: key,
        Body: createReadStream(file.absolutePath),
        ContentType: file.contentType
      },
      partSize: 8 * 1024 * 1024,
      queueSize: 2,
      leavePartsOnError: false
    });

    await upload.done();
    completed++;
    console.log(`[${completed}/${files.length}] Backed up: ${file.key}`);
  }
  console.log(`Sia backup complete: ${completed} file(s) uploaded.`);
}

async function main() {
  const args = process.argv.slice(2);
  const modes = ['--dry-run', '--list', '--create-bucket', '--help'].filter(arg => args.includes(arg));
  const validArgs = new Set(modes);
  const unknownArgs = args.filter(arg => !validArgs.has(arg));
  if (unknownArgs.length) throw new Error(`Unknown option(s): ${unknownArgs.join(', ')}`);
  if (modes.length > 1) throw new Error('Choose only one of --dry-run, --list, --create-bucket, or --help.');

  if (modes.includes('--help')) {
    console.log('Usage: npm run sia:sync [-- --dry-run | --create-bucket | --list]');
    return;
  }

  const files = await collectFiles();
  if (modes.includes('--dry-run')) {
    const totalBytes = files.reduce((total, file) => total + file.size, 0);
    console.log(`Dry run: ${files.length} repository file(s), ${formatMiB(totalBytes)} total.`);
    console.log('Excluded: .git, node_modules, .vscode, .mcp.json, and .env* files. Nothing was uploaded.');
    return;
  }

  const config = await loadConfig();
  const client = createClient(config);
  try {
    if (modes.includes('--create-bucket')) {
      await createBucket(client, config.bucket);
    } else if (modes.includes('--list')) {
      console.log(`Sia bucket: ${config.bucket}; prefix: ${config.prefix || '(root)'}`);
      await listObjects(client, config);
    } else {
      const totalBytes = files.reduce((total, file) => total + file.size, 0);
      console.log(`Backing up ${files.length} repository file(s), ${formatMiB(totalBytes)} total.`);
      await uploadFiles(client, config, files);
      console.log('Removed local files are not deleted from Sia.');
      console.log('Run "s3d flush" to send pending uploads to the Sia network now.');
    }
  } finally {
    client.destroy();
  }
}

main().catch(error => {
  console.error(`Sia backup error: ${error.message}`);
  process.exitCode = 1;
});
