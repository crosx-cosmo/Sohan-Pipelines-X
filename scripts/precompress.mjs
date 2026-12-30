import { readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import * as zlib from 'node:zlib';

const hasZstd = typeof zlib.zstdCompress === 'function';
const zstdCompress = hasZstd ? promisify(zlib.zstdCompress) : null;
const brotliCompress = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

const MIN_BYTES = 512;
const CONCURRENCY = 4;
const TARGET_DIRS = ['.next/static', 'public'];
const COMPRESSIBLE_EXTS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.css',
  '.html',
  '.svg',
  '.json',
  '.xml',
  '.txt',
  '.webmanifest',
  '.map',
  '.wasm',
  '.ico',
]);
const SIDECAR_EXTS = new Set(['.zst', '.br', '.gz']);

async function walk(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

async function writeIfSmaller(filePath, ext, rawLength, compressed) {
  const target = `${filePath}${ext}`;
  if (compressed.byteLength < rawLength) {
    await writeFile(target, compressed);
    return compressed.byteLength;
  }
  await unlink(target).catch(() => {});
  return rawLength;
}

function formatKB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function formatSaved(raw, comp) {
  if (raw <= 0) return '0.0%';
  return `${(((raw - comp) / raw) * 100).toFixed(1)}%`;
}

async function run() {
  const started = Date.now();
  const candidates = [];

  for (const dir of TARGET_DIRS) {
    for (const filePath of await walk(dir)) {
      const ext = path.extname(filePath).toLowerCase();
      if (SIDECAR_EXTS.has(ext) || !COMPRESSIBLE_EXTS.has(ext)) continue;
      const info = await stat(filePath).catch(() => null);
      if (!info || info.size < MIN_BYTES) continue;
      candidates.push(filePath);
    }
  }

  let fileCount = 0;
  let totalRaw = 0;
  let totalZst = 0;
  let totalBr = 0;
  let totalGz = 0;
  let index = 0;

  async function worker() {
    while (index < candidates.length) {
      const filePath = candidates[index++];
      const raw = await readFile(filePath);
      const jobs = [
        brotliCompress(raw, {
          params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
            [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
            [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.byteLength,
          },
        }),
        gzip(raw, { level: zlib.constants.Z_BEST_COMPRESSION }),
      ];

      if (zstdCompress) {
        const levelKey = zlib.constants.ZSTD_c_compressionLevel;
        jobs.unshift(
          zstdCompress(raw, typeof levelKey === 'number' ? { params: { [levelKey]: 19 } } : {})
        );
      }

      const results = await Promise.all(jobs);
      fileCount += 1;
      totalRaw += raw.byteLength;

      if (zstdCompress) {
        const [zstBuf, brBuf, gzBuf] = results;
        totalZst += await writeIfSmaller(filePath, '.zst', raw.byteLength, zstBuf);
        totalBr += await writeIfSmaller(filePath, '.br', raw.byteLength, brBuf);
        totalGz += await writeIfSmaller(filePath, '.gz', raw.byteLength, gzBuf);
      } else {
        const [brBuf, gzBuf] = results;
        totalBr += await writeIfSmaller(filePath, '.br', raw.byteLength, brBuf);
        totalGz += await writeIfSmaller(filePath, '.gz', raw.byteLength, gzBuf);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, candidates.length) }, worker));

  const elapsed = Date.now() - started;
  if (fileCount === 0) {
    console.log(`[precompress] No eligible static assets >= ${MIN_BYTES} bytes found.`);
    return;
  }

  const summary = [
    `[precompress] Compressed ${fileCount} static files (${formatKB(totalRaw)}) in ${elapsed}ms`,
  ];
  if (hasZstd) {
    summary.push(`  zstd (L19):   ${formatKB(totalZst)} (-${formatSaved(totalRaw, totalZst)})`);
  }
  summary.push(`  brotli (Q11): ${formatKB(totalBr)} (-${formatSaved(totalRaw, totalBr)})`);
  summary.push(`  gzip (L9):    ${formatKB(totalGz)} (-${formatSaved(totalRaw, totalGz)})`);
  console.log(summary.join('\n'));
}

run().catch((error) => {
  console.error('[precompress] Failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
