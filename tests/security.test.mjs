import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import * as zlib from 'node:zlib';

const root = process.cwd();

test('safeJsonLd escapes script-breaking characters and remains valid JSON', async () => {
  const { safeJsonLd } = await import('../lib/json-ld.ts');
  const payload = {
    name: 'Pipe </script><script>alert(1)</script> & Valve',
    note: 'line\u2028sep\u2029end',
  };
  const encoded = safeJsonLd(payload);
  assert.ok(!encoded.includes('</script>'));
  assert.ok(!encoded.includes('<'));
  assert.ok(!encoded.includes('>'));
  assert.ok(!encoded.includes('&'));
  assert.ok(!encoded.includes('\u2028'));
  assert.ok(!encoded.includes('\u2029'));
  assert.deepEqual(JSON.parse(encoded), payload);
});

test('safeOrigin rejects non-HTTPS, credentials, paths, queries, and wildcards', async () => {
  const { safeOrigin } = await import('../lib/origins.ts');
  assert.equal(safeOrigin('https://example.com'), 'https://example.com');
  assert.equal(safeOrigin('http://localhost:3000'), 'http://localhost:3000');
  assert.equal(safeOrigin('http://127.0.0.1:3000'), 'http://127.0.0.1:3000');
  assert.equal(safeOrigin('http://example.com'), null);
  assert.equal(safeOrigin('https://*.run.app'), null);
  assert.equal(safeOrigin('https://user:pass@example.com'), null);
  assert.equal(safeOrigin('https://example.com/path'), null);
  assert.equal(safeOrigin('https://example.com?foo=bar'), null);
  assert.equal(safeOrigin('javascript:alert(1)'), null);
});

test('booking contract validates canonical Indian phones and rejects malformed values', async () => {
  const { canonicalPhone, reference, textField, validName } = await import('../lib/booking/contract.ts');
  assert.equal(canonicalPhone('+91 98765 43210'), '9876543210');
  assert.equal(canonicalPhone('09876543210'), '9876543210');
  assert.equal(canonicalPhone('৯৮৭৬৫৪৩২১০'), '9876543210');
  assert.equal(canonicalPhone('12345'), null);
  assert.equal(canonicalPhone('111119876543210'), null);
  assert.equal(reference('sop-12345'), 'SOP-12345');
  assert.equal(reference('../etc/passwd'), null);
  assert.equal(textField('hello\u0000world', 1, 50), false);
  assert.equal(textField('hello\u202eworld', 1, 50), false);
  assert.equal(validName('Ramesh Das'), true);
  assert.equal(validName('X'), false);
});

test('assistant privacy guard catches phones, emails, booking IDs, and tracking intents', async () => {
  const { privateQuestion, allowedAction } = await import('../lib/assistant/contract.ts');
  assert.equal(privateQuestion('9876543210'), true);
  assert.equal(privateQuestion('check SOP-123456'), true);
  assert.equal(privateQuestion('email me at a@b.com'), true);
  assert.equal(privateQuestion('track my booking status'), true);
  assert.equal(privateQuestion('বুকিং আইডি দেখব'), true);
  assert.equal(privateQuestion('Do you install CPVC pipes?'), false);
  assert.equal(allowedAction('book', '/book'), true);
  assert.equal(allowedAction('book', 'https://evil.example'), false);
  assert.equal(allowedAction('arbitrary', '/'), false);
});

test('media assetPath rejects traversal, invalid kinds, and bad MIME types', async () => {
  const { assetPath, mediaIssue, MAX_MEDIA_BYTES } = await import('../lib/media.ts');
  const part = assetPath('part', 'valve-123');
  assert.equal(part.bucket, 'spare-part-images');
  assert.match(part.path, /^parts\/valve-123-[0-9a-f-]{36}\.webp$/);
  const ws = assetPath('workshop', 'main_hub');
  assert.equal(ws.bucket, 'Plumbing Assets');
  assert.match(ws.path, /^workshop\/main_hub-[0-9a-f-]{36}\.webp$/);
  assert.throws(() => assetPath('part', '../secret'));
  assert.throws(() => assetPath('admin', 'abc'));
  assert.ok(mediaIssue('image/svg+xml', 100) !== null);
  assert.ok(mediaIssue('image/jpeg', MAX_MEDIA_BYTES + 1) !== null);
  assert.equal(mediaIssue('image/webp', 1024), null);
});

test('checkClientActionCooldown enforces limit without unbounded map growth', async () => {
  const { checkClientActionCooldown } = await import('../lib/security-shield.ts');
  const key = 'test-cooldown-' + Date.now();
  for (let i = 0; i < 3; i++) {
    assert.equal(checkClientActionCooldown(key, 3, 60_000).allowed, true);
  }
  const blocked = checkClientActionCooldown(key, 3, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.waitSeconds >= 1);
  // Churn many distinct keys to verify pruning runs without throwing
  for (let i = 0; i < 200; i++) {
    checkClientActionCooldown(`churn-${i}`, 5, 1000);
  }
});

test('4-codec compression negotiates priority, respects q=0, and round-trips cleanly', async () => {
  const {
    negotiateEncoding,
    compressBuffer,
    compressJsonResponse,
    hasZstdSupport,
    isCompressibleContentType,
  } = await import('../lib/server/compression.ts');
  assert.equal(isCompressibleContentType('text/html; charset=utf-8'), true);
  assert.equal(isCompressibleContentType('application/json; charset=utf-8'), true);
  assert.equal(isCompressibleContentType('image/png'), false);
  assert.equal(negotiateEncoding('gzip, deflate, br, zstd'), hasZstdSupport() ? 'zstd' : 'br');
  assert.equal(negotiateEncoding('zstd;q=0, br;q=0, gzip;q=1'), 'gzip');
  assert.equal(negotiateEncoding('br;q=0.5, gzip;q=0.9'), 'gzip');
  assert.equal(negotiateEncoding('deflate'), 'deflate');
  assert.equal(negotiateEncoding('identity'), null);

  const sample = Buffer.from(JSON.stringify({ ok: true, items: Array(40).fill('sohan-pipelines') }));
  for (const enc of hasZstdSupport() ? ['zstd', 'br', 'gzip', 'deflate'] : ['br', 'gzip', 'deflate']) {
    const out = await compressBuffer(sample, enc, 'dynamic');
    assert.ok(out.byteLength < sample.byteLength, `expected ${enc} to shrink payload`);
    let decoded;
    if (enc === 'zstd') decoded = zlib.zstdDecompressSync(out);
    else if (enc === 'br') decoded = zlib.brotliDecompressSync(out);
    else if (enc === 'gzip') decoded = zlib.gunzipSync(out);
    else decoded = zlib.inflateSync(out);
    assert.deepEqual(decoded, sample);
  }

  const req = new Request('http://localhost:3000/api/workshops', {
    headers: { 'accept-encoding': 'br, gzip' },
  });
  const res = await compressJsonResponse(
    { workshops: Array(15).fill({ name: 'Midnapore Workshop', city: 'Midnapore' }) },
    { request: req }
  );
  assert.equal(res.headers.get('content-encoding'), 'br');
  assert.ok((res.headers.get('vary') || '').toLowerCase().includes('accept-encoding'));
});

test('static security invariants across repository files', () => {
  const walk = (dir, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.next', '.next-dev', '.aistudio'].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  const files = [...walk(path.join(root, 'app')), ...walk(path.join(root, 'components'))];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!content.includes('user_metadata'), `user_metadata found in ${file}`);
    assert.ok(!content.includes('SUPABASE_SECRET_KEY'), `SUPABASE_SECRET_KEY found in ${file}`);
    assert.ok(!content.includes('GEMINI_API_KEY'), `GEMINI_API_KEY found in ${file}`);
    assert.ok(
      !/dangerouslySetInnerHTML\s*=\s*\{\{\s*__html:\s*JSON\.stringify/s.test(content),
      `Unescaped JSON.stringify in dangerouslySetInnerHTML in ${file}`
    );
  }
  const unused = fs
    .readdirSync(path.join(root, 'public/assets/aistudio'))
    .filter((f) => f.startsWith('Screenshot_'));
  assert.deepEqual(unused, []);
  assert.ok(
    fs.existsSync(path.join(root, 'public/assets/aistudio/IMG-20261116-WA0001_1b0ce0ea.jpg'))
  );
});
