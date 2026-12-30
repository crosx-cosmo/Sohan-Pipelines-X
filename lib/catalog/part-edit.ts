import { paise } from '../money';
import { textField } from '../booking/contract';

function money(field: FormDataEntryValue | null) {
  if (field === null || field === '') return null;
  const cents = paise(field);
  if (cents === null) throw new RangeError('price');
  return cents / 100;
}
function units(field: FormDataEntryValue | null) {
  if (field === null || field === '') return null;
  if (typeof field !== 'string' || !/^\d+$/.test(field) || Number(field) > 2147483647)
    throw new RangeError('quantity');
  return Number(field);
}
function label(value: FormDataEntryValue | null, max: number, required = false) {
  if (!required && (!value || !String(value).trim())) return null;
  if (!textField(value, 1, max)) throw new TypeError('field');
  return value.trim();
}
export function partEdit(input: FormData) {
  return {
    name: label(input.get('name'), 160, true),
    sku: label(input.get('sku'), 80),
    category: label(input.get('category'), 100),
    selling_price: money(input.get('selling_price')),
    purchase_price: money(input.get('purchase_price')),
    stock: units(input.get('stock')),
    reorder_level: units(input.get('reorder_level')),
  };
}
