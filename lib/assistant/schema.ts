import { z } from 'zod';
import { allowedAction, type AssistantInput, type Reply } from './contract';
import { textField } from '@/lib/booking/contract';
import { safeOrigin } from '@/lib/origins';

const clean = (max: number) =>
  z
    .string()
    .trim()
    .refine((s) => textField(s, 1, max));
const request = z.object({ message: clean(500), lang: z.enum(['en', 'bn']).default('en') });
export function parseAssistant(input: unknown): AssistantInput | null {
  return request.safeParse(input).data ?? null;
}

const button = z
  .object({
    id: z.enum(['book', 'track', 'contact', 'services', 'parts', 'areas', 'faq', 'call', 'whatsapp']),
    label: clean(60),
    href: clean(160),
    variant: z.enum(['primary', 'secondary', 'whatsapp', 'call']),
    external: z.boolean(),
  })
  .refine((row) => allowedAction(row.id, row.href) && row.external === (row.id === 'whatsapp'));

const price = z.number().min(0).max(1e10).nullable();
const image = z
  .string()
  .max(1200)
  .refine((src) => {
    const base = safeOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
    try {
      const url = new URL(src);
      return (
        !!base &&
        url.origin === base &&
        url.pathname.startsWith('/storage/v1/object/public/spare-part-images/parts/')
      );
    } catch {
      return false;
    }
  })
  .nullable();
const card = z
  .object({
    id: clean(80),
    name: clean(180),
    category: clean(100).nullable(),
    sku: clean(100).nullable(),
    sellingPrice: price,
    stock: z.int().nonnegative().nullable(),
    inStock: z.boolean(),
    imageUrl: image,
  })
  .refine((p) => p.inStock === (p.stock ?? 0) > 0);
const service = z.object({
  id: clean(80),
  name: clean(180),
  slug: clean(120),
  description: z.string().max(500),
  startingPrice: price,
  duration: z.string().max(120),
  category: z.string().max(100),
});
const response = z.object({
  reply: clean(1400),
  actions: z.array(button).max(5),
  followUpPrompts: z.array(clean(120)).max(3),
  matchedServices: z.array(service).max(4),
  matchedProducts: z.array(card).max(4),
});
export function parseReply(input: unknown): Reply | null {
  return response.safeParse(input).data ?? null;
}
export const tools = ['services', 'parts', 'areas', 'booking', 'contact', 'faq'] as const;
export const toolSelection = z.strictObject({ tool: z.enum(tools) });
export type SelectedTool = z.infer<typeof toolSelection>['tool'];
