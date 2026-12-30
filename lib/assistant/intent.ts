import { asciiDigits } from '../digits';
import type { SelectedTool } from './schema';

export function fold(value: string) {
  return asciiDigits(value.normalize('NFKC').toLowerCase())
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}
const related: Record<string, string> = {
  লিক: 'leak',
  পাইপ: 'pipe',
  পাম্প: 'pump',
  ট্যাংক: 'tank',
  ট্যাঙ্ক: 'tank',
  মেরামত: 'repair',
  কলের: 'tap',
  বাথরুম: 'bathroom',
  বেসিন: 'basin',
  শাওয়ার: 'shower',
  এলবো: 'elbow',
  ভালভ: 'valve',
  leaking: 'leak',
  leakage: 'leak',
  leaks: 'leak',
  repairs: 'repair',
  taps: 'tap',
  pipes: 'pipe',
};
const ignore = new Set(
  (
    'i we would like me my our the a an can could how do you please there is are near at to or and by in for of with this ' +
    'find show get need want help what which does cost costs price prices from much give have your plumbing plumber technician ' +
    'services service spare parts part product products inventory stock available availability area areas coverage cover covered serve serviceable ' +
    'location locations pin pincode code visit check browse search list all any sku buy স্টকে মজুত do here tell about ' +
    'করেন কি কী দেখুন কত দাম চাই আছে হবে আমার আমাদের কোন দরকার আমাকে যন্ত্রাংশ যন্ত্রাংশের আপনি আপনাদের এলাকায় আসবেন পরিষেবা পরিষেবার খুঁজুন কিনতে সাহায্য করুন'
  ).split(' ')
);
export function terms(message: string) {
  return Array.from(
    new Set(
      fold(message)
        .split(' ')
        .filter((v) => v && !ignore.has(v))
        .map((v) => (Object.hasOwn(related, v) ? related[v] : v))
    )
  ).slice(0, 16);
}

export function detectIntent(message: string): SelectedTool | null {
  const text = fold(message);
  if (
    /emergency|urgent|call|contact|whatsapp|talk|phone|hours|sunday|office|জরুরি|ফোন|যোগাযোগ|সময়সূচি/.test(
      text
    )
  )
    return 'contact';
  if (/warranty|annual|payment|guarantee|faq|ওয়ারেন্টি|পেমেন্ট/.test(text)) return 'faq';
  if (
    /coverage|serviceable|location|area|pincode|pin code|\bcover\b|\bserve\b|\b[1-9][0-9]{5}\b|এলাকা|পিন|আসবেন/.test(
      text
    )
  )
    return 'areas';
  if (/parts?|stock|sku|product|buy|inventory|cpvc|upvc|elbow|valve|যন্ত্রাংশ|কিনতে|এলবো|ভালভ/.test(text))
    return 'parts';
  if (/booking|\bbook\b|appointment|schedule|বুক/.test(text)) return 'booking';
  if (
    /service|plumb|repair|leak|install|drain|sewer|tank|pump|pipe|bathroom|geyser|plumber|লিক|পরিষেবা|পাইপ|মেরামত|বাথরুম|পাম্প/.test(
      text
    )
  )
    return 'services';
  return null;
}

// The model receives a bounded, closed vocabulary. No text, location, history or booking record is forwarded.
const hints = new Set(
  'faucet dripping loose broken shower pressure slow water replacement replace fitting fittings clogged tap basin toilet flush blocked tapware heater leaking overflow estimate invoice support washroom kitchen sink issue cost quote'.split(
    ' '
  )
);
export function publicHints(message: string) {
  return [
    ...new Set(
      fold(message)
        .split(' ')
        .filter((word) => hints.has(word))
    ),
  ].slice(0, 8);
}
