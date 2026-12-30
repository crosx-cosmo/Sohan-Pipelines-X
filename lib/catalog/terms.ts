import { isRecord } from '@/lib/booking/contract';
import { validId, type Selection } from '@/lib/cart-validation';
import { paise } from '@/lib/money';
import { reconcileParts, serviceLine, type QuoteTarget, type QuotationLineItem } from '@/lib/quotation';
import { CatalogError } from './cache';
import { publicRead } from './read';
import { partsById } from './parts';

// Bypass the display cache for enquiry terms. Never require an image listing to check a price.
export async function readTerms(
  target: QuoteTarget | null,
  items: Selection[],
  signal: AbortSignal
): Promise<QuotationLineItem[]> {
  if (target && !validId(target.id)) throw new CatalogError('invalid');
  if (target?.kind === 'service') {
    const params = new URLSearchParams({
      select: 'id,name,slug,duration,price,active',
      active: 'eq.true',
      id: 'eq.' + target.id,
      limit: '1',
    });
    const [row] = await publicRead('/rest/v1/services?' + params, signal);
    if (!row) return [{ id: target.id, name: target.id, quantity: 1, unitPrice: null, missing: true }];
    if (
      !isRecord(row) ||
      row.id !== target.id ||
      row.active !== true ||
      typeof row.name !== 'string' ||
      typeof row.slug !== 'string'
    )
      throw new CatalogError('invalid');
    const price = paise(row.price);
    return [
      serviceLine({
        id: row.id,
        name: row.name,
        slug: row.slug,
        duration: typeof row.duration === 'string' ? row.duration : null,
        price: price === null ? null : price / 100,
      }),
    ];
  }
  const requested = target ? [{ id: target.id, quantity: target.quantity ?? 1 }] : items;
  return reconcileParts(
    requested,
    await partsById(
      requested.map((item) => item.id),
      signal
    )
  );
}
