import { newId } from '@/lib/new-id';
import type { DbSparePart } from './catalog/parts';
import type { DbService } from './catalog/types';
import { MAX_LINES, validUnits, type Selection } from './cart-validation';
import { inr, paise } from './money';

export type QuotationLineItem = {
  id?: string;
  name: string;
  skuOrCode?: string | null;
  categoryOrMeta?: string | null;
  quantity: number;
  unitPrice: number | null;
  stock?: number | null;
  missing?: boolean;
};
export type ContactFields = {
  customerName?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  customerArea?: string | null;
  notes?: string | null;
};
export type QuoteDraft = ContactFields & {
  documentType: 'SPARE_PARTS_QUOTE' | 'SERVICE_ESTIMATE' | 'BOOKING_VOUCHER';
  preferredDate?: string | null;
  scheduledDate?: string | null;
  preferredTimeSlot?: string | null;
  scheduledTimeSlot?: string | null;
  urgencyLabel?: string | null;
  statusLabel?: string | null;
  items: readonly QuotationLineItem[];
  isBn?: boolean;
};
export type QuoteTarget = {
  kind: 'service' | 'part';
  id: string;
  quantity?: number;
  customerName?: string;
  customerArea?: string;
};
export type OfficialQuotationPayload = QuoteDraft & { referenceId: string; issuedAt?: number };

export function reconcileParts(items: Selection[], rows: DbSparePart[]): QuotationLineItem[] {
  const parts = new Map(rows.map((row) => [row.id, row]));
  if (parts.size !== rows.length) throw new Error('Ambiguous product');
  return items.map(({ id, quantity }) => {
    const part = parts.get(id);
    return part
      ? {
          id,
          name: part.name,
          skuOrCode: part.sku,
          categoryOrMeta: part.category,
          quantity,
          unitPrice: part.selling_price ?? null,
          stock: part.stock ?? null,
        }
      : { id, name: id, quantity, unitPrice: null, missing: true };
  });
}

export function serviceLine(
  service: Pick<DbService, 'id' | 'name' | 'slug' | 'duration' | 'price'>
): QuotationLineItem {
  return {
    id: service.id,
    name: service.name,
    quantity: 1,
    unitPrice: service.price ?? null,
    skuOrCode: service.slug,
    categoryOrMeta: service.duration,
  };
}

export function totals(items: readonly QuotationLineItem[]) {
  if (items.length > MAX_LINES) throw new RangeError('Too many quote lines');
  let units = 0,
    knownPaise = 0,
    unknown = 0,
    unavailable = 0;
  const lines = items.map((item) => {
    const { quantity, stock } = item;
    if (!validUnits(quantity) || !item.name.trim()) throw new RangeError('Invalid quotation');
    const unitPaise = paise(item.unitPrice);
    const blocked =
      !!item.missing || (stock != null && (!Number.isSafeInteger(stock) || stock < quantity));
    const amount = unitPaise === null || blocked ? null : unitPaise * quantity;
    units += quantity;
    if (blocked) unavailable++;
    else if (amount === null) unknown++;
    else knownPaise += amount;
    if (!Number.isSafeInteger(knownPaise)) throw new RangeError('Invalid subtotal');
    return { ...item, unitPaise, blocked, amount };
  });
  return { lines, units, knownPaise, unknown, unavailable };
}

export function totalLabel(summary: ReturnType<typeof totals>, isBn = false) {
  if (!summary.lines.length) return isBn ? 'কোনও পণ্য নেই' : 'No items';
  if (summary.unavailable) return isBn ? 'অপ্রাপ্য পণ্য সরিয়ে নিন' : 'Resolve unavailable items';
  if (summary.unknown === summary.lines.length)
    return isBn ? 'দাম জানতে যোগাযোগ করুন' : 'Price on enquiry';
  return (
    (summary.unknown
      ? isBn
        ? 'জানা দামের যোগফল'
        : 'Known subtotal'
      : isBn
        ? 'আনুমানিক মোট'
        : 'Estimated total') +
    '  ' +
    inr(summary.knownPaise, isBn)
  );
}

export const onRequest = (isBn = false) => (isBn ? 'জানতে যোগাযোগ করুন' : 'On enquiry');
export function quoteTitle(type: QuoteDraft['documentType'], isBn = false) {
  return type === 'BOOKING_VOUCHER'
    ? isBn
      ? 'বুকিং রসিদ'
      : 'Booking receipt'
    : type === 'SERVICE_ESTIMATE'
      ? isBn
        ? 'পরিষেবার আনুমানিক খরচ'
        : 'Service estimate'
      : isBn
        ? 'যন্ত্রাংশের দাম জানতে চাই'
        : 'Parts enquiry';
}
export function quoteNote(type: QuoteDraft['documentType'], isBn = false) {
  return type === 'BOOKING_VOUCHER'
    ? isBn
      ? 'পছন্দের সময় ও নিশ্চিত সময় আলাদা হতে পারে। কাজের আগে খরচ নিশ্চিত করুন।'
      : 'Requested times may differ from confirmed times. Check final pricing before work begins.'
    : type === 'SERVICE_ESTIMATE'
      ? isBn
        ? 'এটি প্রাথমিক হিসাব। কাজ দেখে চূড়ান্ত দাম ও সময় নিশ্চিত করা হবে।'
        : 'Starting estimate only. Please confirm the price and timing after inspection.'
      : isBn
        ? 'অনুগ্রহ করে স্টক ও চূড়ান্ত দাম নিশ্চিত করুন। এটি অর্ডার নয়।'
        : 'Please confirm current stock and final prices. This enquiry does not reserve stock.';
}

export function customerLines(q: QuoteDraft) {
  const bn = q.isBn;
  const fields = [
    [bn ? 'নাম' : 'Name', q.customerName],
    [bn ? 'ফোন' : 'Phone', q.customerPhone],
    [bn ? 'ঠিকানা' : 'Address', q.customerAddress],
    [bn ? 'এলাকা' : 'Area', q.customerArea],
    [bn ? 'অবস্থা' : 'Status', q.statusLabel],
    [bn ? 'অগ্রাধিকার' : 'Priority', q.urgencyLabel],
    [bn ? 'পছন্দের দিন' : 'Requested date', q.preferredDate],
    [bn ? 'পছন্দের সময়' : 'Requested time', q.preferredTimeSlot],
    [bn ? 'নির্ধারিত দিন' : 'Scheduled date', q.scheduledDate],
    [bn ? 'নির্ধারিত সময়' : 'Scheduled time', q.scheduledTimeSlot],
    [bn ? 'মন্তব্য' : 'Notes', q.notes],
  ] as const;
  return fields.flatMap(([label, value]) => (value?.trim() ? [label + '  ' + value.trim()] : []));
}

export function freezeQuote(
  draft: QuoteDraft,
  previous?: OfficialQuotationPayload | null,
  now = Date.now()
): OfficialQuotationPayload {
  const sum = totals(draft.items);
  if (!sum.lines.length || sum.unavailable || draft.documentType === 'BOOKING_VOUCHER')
    throw new RangeError('Cannot issue this estimate');
  // This is a local enquiry reference only. A booking ID always comes from the server.
  if (previous) {
    const { referenceId, issuedAt, ...prior } = previous;
    if (referenceId && issuedAt && JSON.stringify(prior) === JSON.stringify(draft)) return previous;
  }
  const prefix = draft.documentType === 'SERVICE_ESTIMATE' ? 'EST-' : 'QT-';
  const referenceId = prefix + newId().replaceAll('-', '').slice(0, 16).toUpperCase();
  const items = Object.freeze(draft.items.map((item) => Object.freeze({ ...item })));
  return Object.freeze({ ...draft, items, referenceId, issuedAt: now });
}
