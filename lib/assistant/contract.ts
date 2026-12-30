import { businessInfo } from '@/lib/business-info';
export type ChatLanguage = 'en' | 'bn';
export interface AssistantInput {
  message: string;
  lang: ChatLanguage;
}
const targets = {
  book: '/book',
  track: '/find-booking',
  contact: '/contact',
  services: '/services',
  parts: '/spare-parts',
  areas: '/service-areas',
  faq: '/faq',
  call: 'tel:' + businessInfo.phone,
  whatsapp: 'https://wa.me/' + businessInfo.phone.replace(/\D/g, ''),
};
export type ActionId = keyof typeof targets;
const labels: Record<ActionId, [string, string]> = {
  book: ['Request a visit', 'পরিষেবা বুক করুন'],
  track: ['Verify and track', 'বুকিং যাচাই করুন'],
  contact: ['Contact us', 'যোগাযোগ'],
  services: ['Explore services', 'পরিষেবা দেখুন'],
  parts: ['Browse spare parts', 'যন্ত্রাংশ দেখুন'],
  areas: ['Check service areas', 'এলাকা দেখুন'],
  faq: ['Read FAQs', 'প্রশ্ন ও উত্তর'],
  call: ['Call the team', 'কল করুন'],
  whatsapp: ['WhatsApp', 'হোয়াটসঅ্যাপ'],
};
export function action(id: ActionId, bn = false) {
  return {
    id,
    label: labels[id][bn ? 1 : 0],
    href: targets[id],
    variant:
      id === 'call' || id === 'whatsapp'
        ? id
        : id === 'book' || id === 'track'
          ? ('primary' as const)
          : ('secondary' as const),
    external: id === 'whatsapp',
  };
}
export function allowedAction(id: string, href: string) {
  return Object.hasOwn(targets, id) && targets[id as ActionId] === href;
}
export type AssistantActionLink = ReturnType<typeof action>;
export interface AssistantProductCard {
  id: string;
  name: string;
  category: string | null;
  sku: string | null;
  sellingPrice: number | null;
  stock: number | null;
  inStock: boolean;
  imageUrl: string | null;
}
export interface AssistantServiceCard {
  id: string;
  name: string;
  slug: string;
  description: string;
  startingPrice: number | null;
  duration: string;
  category: string;
}
export interface Reply {
  reply: string;
  actions: AssistantActionLink[];
  followUpPrompts: string[];
  matchedProducts: AssistantProductCard[];
  matchedServices: AssistantServiceCard[];
}

export function privateQuestion(input: string) {
  const message = input.normalize('NFKC');
  return /(?:\p{N}[\s()+.-]*){9}|@|\b(?:sp|sop|spx|test)-[\da-z-]+|\b(?:track(?:ing)?|status|my booking|reference|booking id|appointment id)\b|বুকিং (?:আইডি|নম্বর)|অবস্থা|ট্র্যাক|বুকিং দেখুন/iu.test(
    message
  );
}

export const prompts = [
  ['Which plumbing service do I need?', 'কোন পরিষেবা দরকার?'],
  ['Find spare parts and prices', 'যন্ত্রাংশের দাম দেখুন'],
  ['Is my location serviceable?', 'আমার এলাকায় পরিষেবা আছে?'],
  ['How do I book a technician?', 'কীভাবে বুক করব?'],
  ['Help me track my booking', 'বুকিং দেখুন'],
  ['Talk to the team', 'যোগাযোগ করুন'],
] as const;
export function baseReply(
  reply: string,
  lang: ChatLanguage,
  ids: ActionId[] = ['call', 'whatsapp']
): Reply {
  return {
    reply,
    actions: ids.map((id) => action(id, lang === 'bn')),
    matchedProducts: [],
    matchedServices: [],
    followUpPrompts: [],
  };
}
export function trackingAnswer(lang: ChatLanguage) {
  return baseReply(
    lang === 'bn'
      ? 'গোপনীয়তার জন্য বুকিং আইডি ও ফোন নম্বর শুধু বুকিং যাচাই ফর্মে দিন।'
      : 'Use the secure tracking form to check your actual status. Enter your booking ID and phone there. Please keep personal details out of chat.',
    lang,
    ['track', 'call']
  );
}
export function offlineAnswer(lang: ChatLanguage) {
  return baseReply(
    lang === 'bn'
      ? 'এখন তথ্য পাওয়া যাচ্ছে না। দয়া করে আবার চেষ্টা করুন বা ফোন করুন।'
      : 'Information is temporarily unavailable. Please try again or contact the team.',
    lang,
    ['call', 'whatsapp', 'services']
  );
}
