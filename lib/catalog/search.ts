import type { DbSparePart } from './parts';
export type SortOption = 'default' | 'price-asc' | 'price-desc' | 'stock-desc' | 'name-asc';
const normalize = (s: string | null | undefined) =>
  (s ?? '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
const alphabetical = new Intl.Collator(['en-IN', 'bn-IN'], { numeric: true, sensitivity: 'base' });
const categories = [
  [
    'pipes',
    'Pipes & Fittings',
    'পাইপ ও ফিটিং',
    /pipe|fitting|pvc|elbow|\btee\b|coupl|solvent|bend|পাইপ|ফিটিং|এলবো/,
  ],
  ['valves', 'Valves & Controls', 'ভালভ ও কন্ট্রোল', /valve|cock|\bnrv\b|regulator|\bcheck\b|ভালভ/],
  [
    'taps',
    'Taps & Diverters',
    'কল ও ডাইভার্টার',
    /tap|faucet|mixer|diverter|shower|bib|pillar|শাওয়ার|মিক্সার/,
  ],
  [
    'sanitary',
    'Sanitaryware & Flush',
    'স্যানিটারি ও ফ্লাশ',
    /sanitary|flush|cistern|commode|basin|trap|waste|ফ্লাশ|বেসিন/,
  ],
  ['heaters', 'Geysers & Heating', 'গিজার ও হিটিং', /geyser|heater|thermal|\bhot\b|braided|গিজার|হিটার/],
  ['tanks', 'Tanks & Accessories', 'ট্যাঙ্ক ও সরঞ্জাম', /tank|pump|motor|foot|nipple|ট্যাঙ্ক|ট্যাংক|পাম্প/],
] as const;

export function indexParts(parts: DbSparePart[], bn = false) {
  const enabled = new Set<string>();
  const exact = new Map<string, string>();
  const rows = parts.map((part) => {
    const fields = [
      part.name,
      part.category,
      part.sku,
      part.supplier_name,
      part.description,
      part.brand,
    ].map(normalize);
    const label = fields[1];
    const text = label + ' ' + fields[0];
    const tags = new Set<string>();
    for (const [id, , , pattern] of categories) {
      if (pattern.test(text)) {
        enabled.add(id);
        tags.add(id);
      }
    }
    if (label) {
      tags.add('exact:' + label);
      if (
        !categories.some(
          ([, en, bengali, pattern]) =>
            normalize(en) === label || normalize(bengali) === label || pattern.test(label)
        )
      )
        exact.set('exact:' + label, part.category!.trim());
    }
    return { part, fields, tags };
  });
  return {
    rows,
    categories: [
      { id: 'all', label: bn ? 'সব যন্ত্রাংশ' : 'All Hardware' },
      ...categories
        .filter(([id]) => enabled.has(id))
        .map(([id, en, bengali]) => ({ id, label: bn ? bengali : en })),
      ...[...exact].map(([id, label]) => ({ id, label })),
    ],
  };
}
type Index = ReturnType<typeof indexParts>;
function compareNumbers(a: number | null | undefined, b: number | null | undefined, sign: number) {
  return a == null ? (b == null ? 0 : 1) : b == null ? -1 : sign * (a - b);
}

export function searchParts(index: Index, query: string, category: string, sort: SortOption) {
  const q = normalize(query);
  const result: DbSparePart[] = [];
  for (const row of index.rows) {
    if (category !== 'all' && !row.tags.has(category)) continue;
    if (q && !row.fields.some((text) => text.includes(q))) continue;
    result.push(row.part);
  }
  if (sort !== 'default')
    result.sort((a, b) => {
      const diff =
        sort === 'name-asc'
          ? alphabetical.compare(a.name, b.name)
          : sort === 'stock-desc'
            ? compareNumbers(a.stock, b.stock, -1)
            : compareNumbers(a.selling_price, b.selling_price, sort === 'price-asc' ? 1 : -1);
      return diff || a.id.localeCompare(b.id);
    });
  return result;
}
