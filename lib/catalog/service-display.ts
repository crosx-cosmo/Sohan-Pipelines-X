import {
  Wrench,
  Droplets,
  Bath,
  ShowerHead,
  Gauge,
  Flame,
  Pipette,
  Building2,
  AlertTriangle,
  type LucideIcon,
} from 'lucide-react';

export function getServiceIcon(slugOrName: string): LucideIcon {
  const s = (slugOrName || '').toLowerCase();
  if (s.includes('drain') || s.includes('sewer')) return Droplets;
  if (s.includes('bath') || s.includes('shower') || s.includes('toilet') || s.includes('sanitary'))
    return Bath;
  if (s.includes('tank') || s.includes('booster') || s.includes('pump')) return Gauge;
  if (s.includes('leak') || s.includes('detect') || s.includes('waterproof')) return AlertTriangle;
  if (s.includes('geyser') || s.includes('heater')) return Flame;
  if (s.includes('commercial') || s.includes('industrial')) return Building2;
  if (s.includes('kitchen') || s.includes('ro') || s.includes('purifier')) return ShowerHead;
  if (s.includes('fitting') || s.includes('repiping') || s.includes('pipe')) return Pipette;
  return Wrench;
}

export const serviceCategories = {
  all: ['All services', 'সব পরিষেবা'],
  residential: ['Residential', 'বাড়ির কাজ'],
  commercial: ['Commercial', 'ব্যবসায়িক'],
  emergency: ['Emergency', 'জরুরি'],
  installation: ['Installation', 'নতুন সংযোগ'],
  maintenance: ['Maintenance', 'মেরামত ও রক্ষণাবেক্ষণ'],
} as const;
export type ServiceCategory = keyof typeof serviceCategories;

export function getServiceCategory(slugOrName: string): Exclude<ServiceCategory, 'all'> {
  const value = slugOrName.normalize('NFC').toLowerCase();
  if (/emergency|urgent|24\/7|জরুরি/.test(value)) return 'emergency';
  if (/commercial|industrial|complex|ব্যবসা|বাণিজ্যিক/.test(value)) return 'commercial';
  if (/install|setup|fitting|স্থাপন|বসানো|সংযোগ/.test(value)) return 'installation';
  if (/drain|clean|repair|maintenance|পরিষ্কার|মেরামত|রক্ষণাবেক্ষণ/.test(value)) return 'maintenance';
  return 'residential';
}

export function matchesService(
  row: { slug: string; name: string; description: string | null },
  category: ServiceCategory,
  query: string
) {
  const current = getServiceCategory(row.slug || row.name);
  if (category !== 'all' && current !== category) return false;
  const normal = (value: string) => value.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
  const target = normal(query);
  return (
    !target ||
    normal([row.name, row.slug, row.description, ...serviceCategories[current]].join(' ')).includes(
      target
    )
  );
}

export function previewServices<T extends { image_url?: string | null }>(rows: T[]) {
  const featured = rows.filter((row) => row.image_url).slice(0, 2);
  if (featured.length === 2) return featured;
  return [...featured, ...rows.filter((row) => !row.image_url).slice(0, 2 - featured.length)];
}

// Discussion prompts, never contractual inclusions, warranty or equipment claims.
export function getServiceFeatures(slugOrName: string, isBn = false): string[] {
  const name = slugOrName.toLowerCase();
  if (/drain|sewer|নর্দমা/.test(name))
    return isBn
      ? ['কোথায় জল জমছে', 'লাইন পরিষ্কারের আগের তারিখ', 'ড্রেনের মুখে পৌঁছনোর পথ']
      : ['Which drains are blocked', 'When the line was last cleared', 'Access to the drain opening'];
  if (/bath|sanitary|toilet|faucet|tap|বাথরুম/.test(name))
    return isBn
      ? ['কল, বেসিন বা ফ্লাশের ধরন', 'পুরনো ফিটিং ও সংযোগের মাপ', 'নতুন যন্ত্রাংশ কে আনবেন']
      : [
          'Tap, basin or flush type',
          'Existing fittings and connection sizes',
          'Who will supply new parts',
        ];
  if (/heater|geyser|হিটার/.test(name))
    return isBn
      ? ['হিটারের ধরন ও ক্ষমতা', 'গরম ও ঠান্ডা জলের সংযোগ', 'লাইন বন্ধ করার ভালভ']
      : ['Heater type and capacity', 'Hot and cold water connections', 'Access to isolation valves'];
  if (/leak|লিক/.test(name))
    return isBn
      ? ['জল কোথায় দেখা যাচ্ছে', 'লাইন বন্ধ করলে কী হয়', 'দেওয়াল বা মেঝের নিচে পাইপ আছে কি না']
      : [
          'Where water appears',
          'Whether it stops with the supply off',
          'Any pipes behind walls or floors',
        ];
  if (/pipe|fitting|পাইপ/.test(name))
    return isBn
      ? ['পাইপের উপাদান ও ব্যাস', 'ক্ষতিগ্রস্ত জোড়ার স্থান', 'জলের লাইন বন্ধ করার ব্যবস্থা']
      : ['Pipe material and diameter', 'Location of affected joints', 'Where the water can be shut off'];
  if (/tank|pump|ট্যাঙ্ক|পাম্প/.test(name))
    return isBn
      ? ['ট্যাঙ্ক বা পাম্পের ক্ষমতা', 'ছাদে বা ট্যাঙ্কে পৌঁছনোর ব্যবস্থা', 'ভালভ ও জলের লাইন']
      : ['Tank or pump capacity', 'Roof or tank access', 'Valves and pipe connections'];
  return isBn
    ? ['কী কাজ দরকার', 'যন্ত্রাংশ ও শ্রমের খরচ', 'পছন্দের ভিজিটের সময়']
    : ['Work needed', 'Parts and labour costs', 'Preferred visit time'];
}
