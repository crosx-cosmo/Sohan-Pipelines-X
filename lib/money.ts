export function paise(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const raw = String(value);
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ''] = raw.split('.');
  const total = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(total) ? total : null;
}

const en = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const bn = new Intl.NumberFormat('bn-IN', { maximumFractionDigits: 2 });
export function inr(value: number, isBn = false) {
  return '₹' + (isBn ? bn : en).format(value / 100);
}

export function priceText(rupees: unknown, isBn = false, starting = false) {
  const value = paise(rupees);
  if (value === null) return isBn ? 'দাম জানতে যোগাযোগ করুন' : 'Price on enquiry';
  const amount = inr(value, isBn);
  if (!starting) return amount;
  return isBn ? amount + ' থেকে' : 'From ' + amount;
}
