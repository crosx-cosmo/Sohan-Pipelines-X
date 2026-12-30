export const pageContent = {
  '/services': {
    en: [
      'Services',
      'Plumbing services',
      'Choose a service to request a visit or check the starting price and prepare an estimate.',
    ],
    bn: ['পরিষেবা', 'প্লাম্বিং পরিষেবা', 'ভিজিটের অনুরোধ বা খরচের প্রাথমিক হিসাব পেতে পরিষেবা বেছে নিন।'],
  },
  '/service-areas': {
    en: [
      'Service areas',
      'Areas we serve',
      'Search for your locality or PIN code to check coverage around Dantan.',
    ],
    bn: [
      'পরিষেবার এলাকা',
      'যেসব জায়গায় কাজ করি',
      'দাঁতন ও আশপাশে পরিষেবা আছে কি না জানতে এলাকা বা পিন কোড লিখুন।',
    ],
  },
  '/book': {
    en: [
      'Booking',
      'Book a plumbing visit',
      'Choose a service and a preferred time. We’ll call to confirm your visit.',
    ],
    bn: ['বুকিং', 'ভিজিট বুক করুন', 'পরিষেবা ও পছন্দের সময় বেছে নিন। ফোন করে ভিজিটের সময় নিশ্চিত করব।'],
  },
  '/find-booking': {
    en: [
      'Track booking',
      'Track your booking',
      'Enter your booking ID and the phone number used for the request.',
    ],
    bn: ['বুকিং ট্র্যাক', 'বুকিংয়ের অবস্থা দেখুন', 'বুকিং আইডি এবং বুকিংয়ের সময় দেওয়া ফোন নম্বর লিখুন।'],
  },
  '/spare-parts': {
    en: [
      'Spare parts',
      'Plumbing parts & fittings',
      'Find parts, check stock and save an estimate before contacting the counter.',
    ],
    bn: [
      'যন্ত্রাংশ',
      'প্লাম্বিং যন্ত্রাংশ ও ফিটিং',
      'দোকানে যোগাযোগের আগে যন্ত্রাংশ খুঁজুন, স্টক দেখুন ও খরচের হিসাব রাখুন।',
    ],
  },
  '/reviews': {
    en: [
      'Reviews',
      'Customer reviews',
      'Read feedback from completed visits or use your booking details to share a review.',
    ],
    bn: [
      'রিভিউ',
      'গ্রাহকদের মতামত',
      'কাজ শেষ হওয়ার পর গ্রাহকদের লেখা রিভিউ পড়ুন বা নিজের বুকিংয়ের তথ্য দিয়ে মতামত জানান।',
    ],
  },
  '/about': {
    en: [
      'About',
      'About Sohan Pipeline’s & Plumbing',
      'Plumbing repairs, installations and spare parts in Dantan and nearby areas.',
    ],
    bn: [
      'আমাদের সম্পর্কে',
      'সোহান পাইপলাইনস অ্যান্ড প্লাম্বিং',
      'দাঁতন ও আশপাশে প্লাম্বিং মেরামত, নতুন সংযোগ এবং যন্ত্রাংশ।',
    ],
  },
  '/contact': {
    en: [
      'Contact',
      'Contact our team',
      'Call or message us to check a visit time, ask about parts or get directions.',
    ],
    bn: [
      'যোগাযোগ',
      'আমাদের সঙ্গে যোগাযোগ করুন',
      'ভিজিটের সময়, যন্ত্রাংশ বা দোকানের ঠিকানা জানতে ফোন করুন বা বার্তা দিন।',
    ],
  },
  '/faq': {
    en: [
      'Help & FAQ',
      'Frequently asked questions',
      'Find answers about visits, estimates, bookings and service areas.',
    ],
    bn: [
      'সাহায্য ও প্রশ্নোত্তর',
      'সাধারণ প্রশ্নের উত্তর',
      'ভিজিট, খরচ, বুকিং ও পরিষেবার এলাকা নিয়ে আপনার প্রশ্নের উত্তর খুঁজুন।',
    ],
  },
} as const;

export type PageRoute = keyof typeof pageContent;
