// Local, read-only inventory of owner-provided JSON arrays. Never connect to a database.
// Optional export goes to a private directory and preserves ALL originals, including conflicts.
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const digest = (input) => createHash('sha256').update(JSON.stringify(input)).digest('hex');
const metrics = [
  'workmanship',
  'punctuality',
  'pricingTransparency',
  'siteCleanliness',
  'technicianCourtesy',
  'materialQuality',
];
const validRating = (n) => Number.isInteger(n) && n >= 1 && n <= 5;
const clean = (value) => (typeof value === 'string' ? value.trim().normalize('NFC') : '');

export function inventory(sources) {
  const groups = new Map();
  const originals = [];
  const report = {
    sources: sources.map((rows) => rows.length),
    rows: 0,
    invalid: 0,
    duplicates: 0,
    conflicts: 0,
    pending: 0,
    groups: [],
  };
  sources.forEach((rows, source) => {
    if (!Array.isArray(rows)) throw new Error('Expected one JSON array per source');
    rows.forEach((row, index) => {
      report.rows++;
      const ref = clean(row?.bookingId ?? row?.booking_id).toUpperCase();
      const stableId = digest(['legacy-review', ref || digest(row)]).slice(0, 32);
      const content = {
        rating: row?.rating,
        metrics: metrics.map((k) => row?.metrics?.[k]),
        headline: clean(row?.headline),
        comment: clean(row?.comment),
        role: clean(row?.customerRole ?? row?.customer_role),
        highlights: Array.isArray(row?.highlights) ? row.highlights.map(clean).sort() : null,
        recommend: row?.wouldRecommend ?? row?.would_recommend,
      };
      const valid =
        /^[A-Z0-9][A-Z0-9-]{3,63}$/.test(ref) &&
        validRating(content.rating) &&
        content.metrics.every(validRating) &&
        content.headline.length > 0 &&
        content.headline.length <= 140 &&
        content.comment.length >= 10 &&
        content.comment.length <= 1200 &&
        content.role.length > 0 &&
        content.role.length <= 60 &&
        typeof content.recommend === 'boolean' &&
        content.highlights !== null &&
        content.highlights.length <= 8;
      if (!valid) report.invalid++;
      const signature = digest(content);
      const group = groups.get(stableId) ?? { variants: new Set(), count: 0, invalid: false };
      if (group.variants.has(signature)) report.duplicates++;
      group.count++;
      group.variants.add(signature);
      group.invalid ||= !valid;
      groups.set(stableId, group);
      originals.push({ source, index, stableId, signature, original: row });
    });
  });
  for (const [stableId, group] of groups) {
    const status = group.variants.size > 1 ? 'conflict' : group.invalid ? 'incomplete' : 'pending';
    if (status === 'conflict') report.conflicts++;
    if (status === 'pending') report.pending++;
    report.groups.push({ stableId, count: group.count, variants: group.variants.size, status });
  }
  report.groups.sort((a, b) => a.stableId.localeCompare(b.stableId));
  return { report, originals };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  const archive = args[0] === '--export';
  if (archive) args.shift();
  if (!args.length) throw new Error('Pass at least one local JSON array path');
  const input = [];
  for (const file of args) {
    try {
      input.push(JSON.parse(await readFile(file, 'utf8')));
    } catch {
      throw new Error('Cannot read review array ' + (input.length + 1));
    }
  }
  const { report, originals } = inventory(input);
  if (archive) {
    await mkdir('.local-evidence', { recursive: true, mode: 0o700 });
    const path = '.local-evidence/review-archive-' + Date.now() + '.json';
    await writeFile(path, JSON.stringify({ version: 1, report, originals }), {
      mode: 0o600,
      flag: 'wx',
    });
    console.error('Private archive ' + path);
  }
  console.log(JSON.stringify(report, null, 2));
}
