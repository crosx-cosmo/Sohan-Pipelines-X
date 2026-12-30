import { asciiDigits } from '../digits';
const REGIONAL_PINCODE_DIRECTORY: Record<
  string,
  { pincode: string; district: string; block: string; subdivision: string }
> = {
  belda: {
    pincode: '721424',
    district: 'West Medinipur',
    block: 'Narayangarh',
    subdivision: 'Kharagpur',
  },
  keshrambha: {
    pincode: '721451',
    district: 'West Medinipur',
    block: 'Dantan-I',
    subdivision: 'Kharagpur',
  },
  bahardaltitia: {
    pincode: '721451',
    district: 'West Medinipur',
    block: 'Dantan-I',
    subdivision: 'Kharagpur',
  },
  dantan: {
    pincode: '721426',
    district: 'West Medinipur',
    block: 'Dantan-I',
    subdivision: 'Kharagpur',
  },
  narayangarh: {
    pincode: '721437',
    district: 'West Medinipur',
    block: 'Narayangarh',
    subdivision: 'Kharagpur',
  },
  kharagpur: {
    pincode: '721301',
    district: 'West Medinipur',
    block: 'Kharagpur',
    subdivision: 'Kharagpur',
  },
  midnapore: {
    pincode: '721101',
    district: 'West Medinipur',
    block: 'Midnapore Sadar',
    subdivision: 'Medinipur Sadar',
  },
  medinipur: {
    pincode: '721101',
    district: 'West Medinipur',
    block: 'Midnapore Sadar',
    subdivision: 'Medinipur Sadar',
  },
  debra: {
    pincode: '721126',
    district: 'West Medinipur',
    block: 'Debra',
    subdivision: 'Kharagpur',
  },
  pingla: {
    pincode: '721140',
    district: 'West Medinipur',
    block: 'Pingla',
    subdivision: 'Kharagpur',
  },
  sabang: {
    pincode: '721144',
    district: 'West Medinipur',
    block: 'Sabang',
    subdivision: 'Kharagpur',
  },
  keshiary: {
    pincode: '721133',
    district: 'West Medinipur',
    block: 'Keshiary',
    subdivision: 'Kharagpur',
  },
  mohanpur: {
    pincode: '721436',
    district: 'West Medinipur',
    block: 'Mohanpur',
    subdivision: 'Kharagpur',
  },
  makrampur: {
    pincode: '721437',
    district: 'West Medinipur',
    block: 'Narayangarh',
    subdivision: 'Kharagpur',
  },
  bakhrabad: {
    pincode: '721424',
    district: 'West Medinipur',
    block: 'Narayangarh',
    subdivision: 'Kharagpur',
  },
  khakurda: {
    pincode: '721445',
    district: 'West Medinipur',
    block: 'Narayangarh',
    subdivision: 'Kharagpur',
  },
  angus: {
    pincode: '721426',
    district: 'West Medinipur',
    block: 'Dantan-I',
    subdivision: 'Kharagpur',
  },
  menkapur: {
    pincode: '721435',
    district: 'West Medinipur',
    block: 'Dantan-II',
    subdivision: 'Kharagpur',
  },
  khandrui: {
    pincode: '721451',
    district: 'West Medinipur',
    block: 'Dantan-II',
    subdivision: 'Kharagpur',
  },
  turka: {
    pincode: '721445',
    district: 'West Medinipur',
    block: 'Dantan-II',
    subdivision: 'Kharagpur',
  },
  ghatal: {
    pincode: '721212',
    district: 'West Medinipur',
    block: 'Ghatal',
    subdivision: 'Ghatal',
  },
  chandrakona: {
    pincode: '721201',
    district: 'West Medinipur',
    block: 'Chandrakona',
    subdivision: 'Ghatal',
  },
  daspur: {
    pincode: '721211',
    district: 'West Medinipur',
    block: 'Daspur',
    subdivision: 'Ghatal',
  },
  keshpur: {
    pincode: '721150',
    district: 'West Medinipur',
    block: 'Keshpur',
    subdivision: 'Medinipur Sadar',
  },
  salboni: {
    pincode: '721147',
    district: 'West Medinipur',
    block: 'Salboni',
    subdivision: 'Medinipur Sadar',
  },
  garhbeta: {
    pincode: '721127',
    district: 'West Medinipur',
    block: 'Garhbeta',
    subdivision: 'Medinipur Sadar',
  },
  contai: {
    pincode: '721401',
    district: 'Purba Medinipur',
    block: 'Contai',
    subdivision: 'Contai',
  },
  kanthi: {
    pincode: '721401',
    district: 'Purba Medinipur',
    block: 'Contai',
    subdivision: 'Contai',
  },
  egra: {
    pincode: '721429',
    district: 'Purba Medinipur',
    block: 'Egra',
    subdivision: 'Egra',
  },
  patashpur: {
    pincode: '721439',
    district: 'Purba Medinipur',
    block: 'Patashpur',
    subdivision: 'Egra',
  },
  potashpur: {
    pincode: '721439',
    district: 'Purba Medinipur',
    block: 'Patashpur',
    subdivision: 'Egra',
  },
  bhagwanpur: {
    pincode: '721601',
    district: 'Purba Medinipur',
    block: 'Bhagwanpur',
    subdivision: 'Egra',
  },
  digha: {
    pincode: '721428',
    district: 'Purba Medinipur',
    block: 'Ramnagar',
    subdivision: 'Contai',
  },
  ramnagar: {
    pincode: '721441',
    district: 'Purba Medinipur',
    block: 'Ramnagar',
    subdivision: 'Contai',
  },
  tamluk: {
    pincode: '721636',
    district: 'Purba Medinipur',
    block: 'Tamluk',
    subdivision: 'Tamluk',
  },
  panskura: {
    pincode: '721139',
    district: 'Purba Medinipur',
    block: 'Panskura',
    subdivision: 'Tamluk',
  },
  kolaghat: {
    pincode: '721134',
    district: 'Purba Medinipur',
    block: 'Kolaghat',
    subdivision: 'Tamluk',
  },
  haldia: {
    pincode: '721602',
    district: 'Purba Medinipur',
    block: 'Haldia',
    subdivision: 'Haldia',
  },
  jhargram: {
    pincode: '721507',
    district: 'Jhargram',
    block: 'Jhargram',
    subdivision: 'Jhargram',
  },
  gopiballavpur: {
    pincode: '721506',
    district: 'Jhargram',
    block: 'Gopiballavpur',
    subdivision: 'Jhargram',
  },
  nayagram: {
    pincode: '721125',
    district: 'Jhargram',
    block: 'Nayagram',
    subdivision: 'Jhargram',
  },
  jaleswar: {
    pincode: '756032',
    district: 'Balasore',
    block: 'Jaleswar',
    subdivision: 'Balasore',
  },
};

const normalize = (value: string) => value.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
const aliases = new Map([
  ['দাঁতন', 'dantan'],
  ['বেলদা', 'belda'],
  ['খড়গপুর', 'kharagpur'],
  ['মেদিনীপুর', 'medinipur'],
]);
function region(value: string) {
  return normalize(value)
    .replace(/^paschim /, 'west ')
    .replace(/^purba /, 'east ')
    .replace('midnapore', 'medinipur');
}
type Coverage = {
  locality: string;
  district: string;
  pincode: string | null;
  block?: string | null;
  subdivision?: string | null;
};
export function resolveCoverage(row: Coverage) {
  const key = normalize(row.locality);
  const name = aliases.get(key) ?? key;
  const match = Object.hasOwn(REGIONAL_PINCODE_DIRECTORY, name)
    ? REGIONAL_PINCODE_DIRECTORY[name]
    : null;
  const pin = row.pincode?.trim() || null;
  const district = row.district.trim();
  const accepted =
    match &&
    (!pin || pin === match.pincode) &&
    (!district || region(district) === region(match.district))
      ? match
      : null;
  return {
    locality: row.locality.trim(),
    pincode: pin || accepted?.pincode || null,
    district: district || accepted?.district || '',
    block: row.block?.trim() || accepted?.block || null,
    subdivision: row.subdivision?.trim() || accepted?.subdivision || null,
  };
}

export function formatDistrictHeading(district: string): string {
  const normalized = district.trim().toLowerCase();
  if (normalized === 'west medinipur' || normalized === 'paschim medinipur') {
    return 'Paschim Medinipur (West Medinipur)';
  }
  if (normalized === 'east medinipur' || normalized === 'purba medinipur') {
    return 'Purba Medinipur (East Medinipur)';
  }
  return district;
}

const searchKey = (text: string) => asciiDigits(normalize(text));
export function searchAreas<T extends Coverage>(areas: T[], query: string): T[] {
  const input = searchKey(query);
  if (!input) return areas;
  const words = input.split(' ').map((word) => aliases.get(word) ?? word);
  return areas.filter((area) => {
    const locality = searchKey(area.locality);
    const text = searchKey(
      [
        aliases.get(locality) ?? locality,
        area.block,
        area.subdivision,
        formatDistrictHeading(area.district),
        area.pincode,
      ]
        .filter(Boolean)
        .join(' ')
    );
    return words.every((word) => text.includes(word));
  });
}
