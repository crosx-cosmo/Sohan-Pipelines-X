import { withDeadline } from '@/lib/request';
import { businessInfo } from '@/lib/business-info';
import type { DbSparePart } from '@/lib/catalog/parts';
import { paise } from '@/lib/money';
import {
  baseReply,
  offlineAnswer,
  privateQuestion,
  trackingAnswer,
  type AssistantInput,
  type Reply,
} from './contract';
import { detectIntent, fold, publicHints, terms } from './intent';
import { parseReply, toolSelection, type SelectedTool } from './schema';

type Service = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number | null;
  duration: string | null;
};
type Area = { locality: string; pincode?: string | null; district?: string | null };
export interface AssistantSources {
  services: () => Promise<Service[]>;
  parts: () => Promise<DbSparePart[]>;
  areas: () => Promise<Area[]>;
  model?: (tokens: string[], signal: AbortSignal) => Promise<unknown>;
}

function cost(value: unknown) {
  const cents = paise(value);
  return cents === null ? null : cents / 100;
}
function matches(query: string[], ...fields: (string | undefined | null)[]) {
  const normalized = fold(fields.filter(Boolean).join(' '));
  return query.every((word) => normalized.includes(word));
}

async function route(
  input: AssistantInput,
  sources: AssistantSources,
  signal: AbortSignal
): Promise<SelectedTool | null> {
  const direct = detectIntent(input.message);
  if (direct) return direct;
  const hints = publicHints(input.message);
  if (!hints.length) return null;
  if (sources.model) {
    const model = sources.model;
    const raw = await withDeadline((s) => model(hints, s), 2500, signal).catch(() => null);
    const parsed = toolSelection.safeParse(raw);
    if (parsed.success) return parsed.data.tool;
  }
  if (signal.aborted) return null;
  return hints.some((word) => ['quote', 'invoice', 'support'].includes(word)) ? 'contact' : 'services';
}

export async function answer(
  input: AssistantInput,
  sources: AssistantSources,
  parent?: AbortSignal,
  timeout = 7500
): Promise<Reply> {
  const { lang, message } = input;
  const t = (en: string, bn: string) => (lang === 'bn' ? bn : en);
  if (privateQuestion(message)) return trackingAnswer(lang);
  const fallback = offlineAnswer(lang);
  try {
    const output = await withDeadline(
      async (signal) => {
        const tool = await route(input, sources, signal);
        if (signal.aborted) throw signal.reason;
        const query = terms(message);
        switch (tool) {
          case 'booking':
            return baseReply(
              t(
                'Choose a service, enter your contact details in the booking form and select your preferred time. A receipt confirms we received the request. The team will confirm the visit separately.',
                'পরিষেবা বাছুন, বুকিং ফর্মে যোগাযোগের তথ্য ও পছন্দের সময় দিন। রসিদ পাওয়ার পর টিম আলাদা করে সময় নিশ্চিত করবে।'
              ),
              lang,
              ['book', 'track', 'call']
            );
          case 'contact':
            return baseReply(
              t(
                businessInfo.hoursDays +
                  ', ' +
                  businessInfo.hours +
                  ' (IST). For urgent help, call the team to check availability.',
                'সোমবার থেকে শনিবার সকাল ১০টা থেকে বিকেল ৩টা। জরুরি কাজের সময় জানতে ফোন করুন।'
              ),
              lang,
              ['call', 'whatsapp', 'contact']
            );
          case 'faq':
            return baseReply(
              t(
                'See our service terms and payment information. Confirm the terms for your specific job with the team before work starts.',
                'কাজের শর্ত ও পেমেন্ট সম্পর্কে পড়ুন। কাজ শুরুর আগে টিমের সঙ্গে শর্ত নিশ্চিত করুন।'
              ),
              lang,
              ['faq', 'call']
            );
          case 'areas': {
            if (!query.length)
              return baseReply(
                t(
                  'Enter just a locality or six-digit PIN. Please omit your full address.',
                  'শুধু এলাকা বা ছয় সংখ্যার পিন দিন। পুরো ঠিকানা দেবেন না।'
                ),
                lang,
                ['areas', 'call']
              );
            const pin = fold(message).match(/\b[1-9]\d{5}\b/)?.[0];
            const area = (await sources.areas()).find((a) =>
              pin ? a.pincode === pin : matches(query, a.locality, a.district)
            );
            return area
              ? baseReply(
                  t(
                    area.locality +
                      ' is listed in the service directory. Please confirm availability for your visit.',
                    area.locality + ' পরিষেবা তালিকাভুক্ত। সময় নিশ্চিত করতে যোগাযোগ করুন।'
                  ),
                  lang,
                  ['book', 'areas', 'call']
                )
              : baseReply(
                  t(
                    'I could not verify coverage there. Please call to check the nearest service area.',
                    'এই এলাকায় পরিষেবা নিশ্চিত করা যায়নি। দয়া করে ফোন করুন।'
                  ),
                  lang,
                  ['areas', 'call']
                );
          }
          case 'parts': {
            const onlyAvailable = /\bin stock\b|\bavailable\b|স্টকে|মজুত/.test(fold(message));
            const found = (await sources.parts())
              .filter(
                (part) =>
                  (!onlyAvailable || (part.stock ?? 0) > 0) &&
                  matches(query, part.name, part.sku, part.category, part.supplier_name)
              )
              .slice(0, 4);
            if (!found.length)
              return baseReply(
                t(
                  'No matching spare parts were found. Try a product name or SKU, or ask the team.',
                  'মিলে যাওয়া যন্ত্রাংশ নেই। পণ্যের নাম বা কোড দিয়ে খুঁজুন।'
                ),
                lang,
                ['parts', 'whatsapp']
              );
            const result = baseReply(
              t(
                'These are catalogue items. Confirm availability and the final total before ordering.',
                'ক্যাটালগে এই পণ্যগুলি আছে। অর্ডারের আগে স্টক ও মোট দাম নিশ্চিত করুন।'
              ),
              lang,
              ['parts', 'whatsapp']
            );
            result.matchedProducts = found.map((p) => ({
              id: p.id,
              name: p.name,
              category: p.category || null,
              sku: p.sku || null,
              sellingPrice: cost(p.selling_price),
              stock: p.stock ?? null,
              inStock: (p.stock ?? 0) > 0,
              imageUrl: p.image_url ?? null,
            }));
            return result;
          }
          case 'services': {
            const available = await sources.services();
            const rows = available
              .filter((s) => matches(query, s.name, s.slug, s.description))
              .slice(0, 4);
            const suggestions = !!query.length && !rows.length && available.length > 0;
            const result = baseReply(
              suggestions
                ? t(
                    'No matching service was found. These other services are suggestions only.',
                    'মিল পাওয়া যায়নি। নিচের পরিষেবাগুলি বিকল্প হিসেবে দেখতে পারেন।'
                  )
                : rows.length
                  ? t(
                      'Here are the listed services. A final quote depends on the work required.',
                      'তালিকাভুক্ত পরিষেবা দেখুন। কাজ অনুযায়ী চূড়ান্ত দাম ঠিক হবে।'
                    )
                  : t(
                      'No services are currently listed. Please contact the team.',
                      'এখন তালিকায় পরিষেবা নেই। যোগাযোগ করুন।'
                    ),
              lang,
              ['services', 'book', 'call']
            );
            result.matchedServices = (suggestions ? available.slice(0, 2) : rows).map((s) => ({
              id: s.id,
              name: s.name,
              slug: s.slug,
              description: (s.description ?? '').slice(0, 500),
              startingPrice: cost(s.price),
              duration: s.duration ?? '',
              category: t('Plumbing', 'প্লাম্বিং'),
            }));
            return result;
          }
          default: {
            const result = baseReply(
              t(
                'I can help with services, spare parts, coverage and booking. Choose a topic or contact the team.',
                'পরিষেবা, যন্ত্রাংশ, এলাকা ও বুকিং সম্পর্কে জানতে একটি বিষয় বাছুন।'
              ),
              lang,
              ['services', 'parts', 'areas', 'call']
            );
            result.followUpPrompts =
              lang === 'bn' ? ['বুকিং দেখুন', 'কীভাবে বুক করব?'] : ['Track my booking', 'How do I book?'];
            return result;
          }
        }
      },
      timeout,
      parent
    );
    return parseReply(output) ?? fallback;
  } catch {
    return fallback;
  }
}
