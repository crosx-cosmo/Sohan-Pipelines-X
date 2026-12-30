import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import * as zlib from 'node:zlib';
import next from 'next';

const HAS_ZSTD = typeof zlib.createZstdCompress === 'function';
const PORT = Number(process.env.PORT || 3000);
const HOSTNAME = process.env.HOSTNAME || '0.0.0.0';
const ROOT_DIR = process.cwd();
const STATIC_ROOT = path.resolve(ROOT_DIR, '.next', 'static');
const PUBLIC_ROOT = path.resolve(ROOT_DIR, 'public');

const MIME_TYPES = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.ico': 'image/x-icon',
};

const COMPRESSIBLE_RE =
  /^(?:text\/[^\s;]+|application\/(?:json|javascript|ecmascript|xml|xhtml\+xml|manifest\+json|ld\+json|wasm)|image\/svg\+xml|font\/(?:ttf|otf)|application\/vnd\.ms-fontobject)(?:\s*;|$)/i;

const PRIORITY = HAS_ZSTD
  ? ['zstd', 'br', 'gzip', 'deflate']
  : ['br', 'gzip', 'deflate'];

const SIDECAR_EXT = {
  zstd: '.zst',
  br: '.br',
  gzip: '.gz',
};

function mergeVary(existing, token) {
  const parts = (typeof existing === 'string' ? existing : '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.some((p) => p.toLowerCase() === token.toLowerCase())) {
    parts.push(token);
  }
  return parts.join(', ');
}

function negotiate(header, available = PRIORITY) {
  if (!header || typeof header !== 'string') return null;

  const weights = new Map();
  let wildcardQ = null;

  for (const raw of header.split(',')) {
    const part = raw.trim();
    if (!part) continue;
    const segs = part.split(';');
    const name = segs[0]?.trim().toLowerCase();
    if (!name) continue;
    let q = 1;
    let valid = true;
    for (let i = 1; i < segs.length; i++) {
      const m = /^q\s*=\s*(.+)$/i.exec(segs[i]?.trim() || '');
      if (!m) continue;
      const val = Number(m[1]);
      if (!Number.isFinite(val) || val < 0 || val > 1) {
        valid = false;
        break;
      }
      q = val;
    }
    if (!valid) continue;
    if (name === '*') {
      wildcardQ = wildcardQ === null ? q : Math.max(wildcardQ, q);
    } else if (name === 'x-gzip') {
      const prev = weights.get('gzip');
      weights.set('gzip', prev === undefined ? q : Math.min(prev, q));
    } else {
      const prev = weights.get(name);
      weights.set(name, prev === undefined ? q : Math.min(prev, q));
    }
  }

  let best = null;
  let bestQ = 0;
  for (const enc of available) {
    const explicit = weights.get(enc);
    const q = explicit !== undefined ? explicit : (wildcardQ ?? 0);
    if (q > bestQ) {
      bestQ = q;
      best = enc;
    }
  }
  return best;
}

function safeResolve(baseDir, relativePath) {
  const resolved = path.resolve(baseDir, relativePath);
  if (resolved !== baseDir && !resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

function tryServePrecompressed(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  if (decoded.includes('\0')) return false;

  let targetPath = null;
  let isImmutable = false;

  if (decoded.startsWith('/_next/static/')) {
    targetPath = safeResolve(STATIC_ROOT, decoded.slice('/_next/static/'.length));
    isImmutable = true;
  } else if (decoded !== '/' && !decoded.startsWith('/_next/') && !decoded.startsWith('/api/')) {
    targetPath = safeResolve(PUBLIC_ROOT, decoded.replace(/^\/+/, ''));
  }

  if (!targetPath) return false;

  const ext = path.extname(targetPath).toLowerCase();
  const contentType = MIME_TYPES[ext];
  if (!contentType) return false;

  const acceptEncoding = req.headers['accept-encoding'];
  const candidates = [];
  for (const enc of ['zstd', 'br', 'gzip']) {
    if (enc === 'zstd' && !HAS_ZSTD) continue;
    const sidecar = `${targetPath}${SIDECAR_EXT[enc]}`;
    if (existsSync(sidecar)) {
      candidates.push(enc);
    }
  }

  if (candidates.length === 0) return false;
  const chosen = negotiate(acceptEncoding, candidates);
  if (!chosen) return false;

  const sidecarPath = `${targetPath}${SIDECAR_EXT[chosen]}`;
  let info;
  try {
    info = statSync(sidecarPath);
    if (!info.isFile()) return false;
  } catch {
    return false;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Encoding', chosen);
  res.setHeader('Content-Length', String(info.size));
  res.setHeader('Vary', mergeVary(res.getHeader('Vary'), 'Accept-Encoding'));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Cache-Control',
    isImmutable
      ? 'public, max-age=31536000, immutable'
      : decoded.startsWith('/assets/')
        ? 'public, max-age=31536000, immutable'
        : 'public, max-age=86400, stale-while-revalidate=604800'
  );

  if (req.method === 'HEAD') {
    res.end();
    return true;
  }

  createReadStream(sidecarPath).pipe(res);
  return true;
}

function createCompressor(encoding) {
  if (encoding === 'zstd' && HAS_ZSTD) {
    const levelKey = zlib.constants.ZSTD_c_compressionLevel;
    return zlib.createZstdCompress(
      typeof levelKey === 'number' ? { params: { [levelKey]: 5 } } : undefined
    );
  }
  if (encoding === 'br') {
    return zlib.createBrotliCompress({
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
        [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT,
      },
    });
  }
  if (encoding === 'gzip') {
    return zlib.createGzip({ level: 6 });
  }
  return zlib.createDeflate({ level: 6 });
}

function attachDynamicCompression(req, res) {
  if (req.method === 'HEAD') return;
  const encoding = negotiate(req.headers['accept-encoding']);
  if (!encoding) return;

  const origWriteHead = res.writeHead.bind(res);
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  let stream = null;
  let decided = false;
  let finished = false;

  res.once('close', () => {
    finished = true;
    if (stream && !stream.destroyed) {
      stream.destroy();
    }
  });

  function decide() {
    if (decided) return stream;
    decided = true;

    const alreadyEncoded = res.getHeader('content-encoding');
    const contentType = res.getHeader('content-type');
    const status = res.statusCode || 200;

    if (
      res.headersSent ||
      alreadyEncoded ||
      status === 204 ||
      status === 304 ||
      (status >= 100 && status < 200) ||
      typeof contentType !== 'string' ||
      !COMPRESSIBLE_RE.test(contentType)
    ) {
      return null;
    }

    const contentLength = Number(res.getHeader('content-length'));
    if (Number.isFinite(contentLength) && contentLength > 0 && contentLength < 512) {
      return null;
    }

    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Vary', mergeVary(res.getHeader('Vary'), 'Accept-Encoding'));
    res.removeHeader('Content-Length');

    stream = createCompressor(encoding);
    stream.on('data', (chunk) => {
      if (finished) return;
      const ok = origWrite(chunk);
      if (!ok && !stream.destroyed) {
        stream.pause();
        res.once('drain', () => {
          if (!finished && stream && !stream.destroyed) {
            stream.resume();
          }
        });
      }
    });
    stream.on('drain', () => {
      if (!finished) res.emit('drain');
    });
    stream.on('end', () => {
      if (!finished) origEnd();
    });
    stream.on('error', () => {
      if (!finished) origEnd();
    });
    return stream;
  }

  res.writeHead = function (statusCode, ...args) {
    res.statusCode = statusCode;
    const maybeHeaders = args.length > 0 ? args[args.length - 1] : undefined;
    if (maybeHeaders && typeof maybeHeaders === 'object' && !Array.isArray(maybeHeaders)) {
      for (const [k, v] of Object.entries(maybeHeaders)) {
        if (v !== undefined) res.setHeader(k, v);
      }
      args.pop();
    }
    decide();
    return origWriteHead(statusCode, ...args);
  };

  res.write = function (chunk, chunkEncoding, callback) {
    const s = decide();
    if (!s) return origWrite(chunk, chunkEncoding, callback);
    if (typeof chunkEncoding === 'function') {
      return s.write(chunk, chunkEncoding);
    }
    return s.write(chunk, chunkEncoding, callback);
  };

  res.end = function (chunk, chunkEncoding, callback) {
    const s = decide();
    if (!s) return origEnd(chunk, chunkEncoding, callback);
    if (typeof chunk === 'function') {
      s.end(chunk);
      return res;
    }
    if (typeof chunkEncoding === 'function') {
      s.end(chunk, chunkEncoding);
      return res;
    }
    if (chunk !== undefined) {
      s.end(chunk, chunkEncoding, callback);
    } else {
      s.end(callback);
    }
    return res;
  };
}

const app = next({ dev: false, hostname: HOSTNAME, port: PORT });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    let pathname = '/';
    const query = {};
    try {
      const parsed = new URL(req.url || '/', `http://localhost:${PORT}`);
      pathname = parsed.pathname || '/';
      for (const [k, v] of parsed.searchParams.entries()) {
        if (k in query) {
          query[k] = Array.isArray(query[k]) ? [...query[k], v] : [query[k], v];
        } else {
          query[k] = v;
        }
      }
    } catch {
      res.statusCode = 400;
      res.end('Bad Request');
      return;
    }
    const parsedUrl = { pathname, query };

    if (tryServePrecompressed(req, res, pathname)) {
      return;
    }

    const originalAccept = req.headers['accept-encoding'];
    if (negotiate(originalAccept)) {
      attachDynamicCompression(req, res);
      // Let server.mjs handle compression so zstd/br take priority over Next's built-in gzip.
      delete req.headers['accept-encoding'];
    }

    handle(req, res, parsedUrl);
  });

  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  server.listen(PORT, HOSTNAME, () => {
    console.log(
      `> SOHAN PIPELINES production server ready on http://${HOSTNAME}:${PORT} (codecs: ${PRIORITY.join(', ')})`
    );
  });
});
