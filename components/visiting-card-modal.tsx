'use client';

import * as React from 'react';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import {
  Contact,
  Download,
  Phone,
  Mail,
  MapPin,
  Clock,
  Share2,
  Check,
  X,
  ShieldCheck,
  MessageCircle,
  FileDown,
  RotateCw,
  QrCode,
  ImageDown,
  ExternalLink,
  Copy,
  CheckCircle2,
  Languages,
  Eye,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { businessInfo } from '@/lib/business-info';
import { trackRegionalPlumbingEvent } from '@/components/google-analytics';

interface VisitingCardModalProps {
  workshopName?: string;
  workshopAddress?: string;
  workshopPin?: string;
  triggerVariant?: 'footer' | 'contact';
}

type CardViewMode = 'front' | 'back' | 'original';
type CardLang = 'en' | 'bn';
type QrTarget = 'whatsapp' | 'website';

const PRIMARY_MOB = '8670143003';
const SECONDARY_MOB = '9382882517';
const ORIGINAL_BOARD_IMG = '/assets/aistudio/IMG-20261116-WA0001_1b0ce0ea.jpg';

const CARD_COPY = {
  en: {
    modalHeader: "Sohan Pipeline's — Official Dealer & Service Visiting Card",
    frontTab: 'Showroom Card (Front)',
    backTab: 'QR & Directory (Back)',
    originalTab: 'Original Print Board',
    authorizedDealer: 'AUTHORIZED DEALER',
    topMotto: 'QUALITY PLUMBING   |   RELIABLE SERVICE   |   A BETTER TOMORROW',
    totalPlumbingRibbon: 'TOTAL PLUMBING SOLUTION',
    subMotto: 'COMPLETE RANGE   |   GENUINE PRODUCTS   |   EXPERT SUPPORT',
    redPromiseLeft: 'EVERY HOME DESERVES BETTER PLUMBING',
    redPromiseRight: 'Your Trusted Plumbing Partner',
    locations: [
      'BAHARDALTITIA',
      'KESHRAMBHA',
      'DANTAN',
      'PASCHIM MEDINIPUR',
    ],
    categories: [
      {
        id: 'pipes',
        title: 'PIPES & FITTINGS',
        sub: 'PVC | CPVC | HDPE',
      },
      {
        id: 'bathroom',
        title: 'BATHROOM FITTINGS',
        sub: 'TAPS | SHOWERS | ACCESSORIES',
      },
      {
        id: 'sanitary',
        title: 'SANITARY WARE',
        sub: 'EWC | WASH BASIN | URINALS',
      },
      {
        id: 'services',
        title: 'PLUMBING SERVICES',
        sub: 'INSTALLATION | REPAIR | MAINTENANCE',
      },
      {
        id: 'brands',
        title: 'GENUINE BRANDS',
        sub: 'DURABILITY | TRUST | VALUE',
      },
    ],
    bottomPillars: [
      { id: 'range', line1: 'WIDE PRODUCT', line2: 'RANGE' },
      { id: 'genuine', line1: 'GENUINE & BRANDED', line2: 'PRODUCTS' },
      { id: 'expert', line1: 'EXPERT', line2: 'GUIDANCE' },
      { id: 'satisfaction', line1: 'CUSTOMER', line2: 'SATISFACTION' },
    ],
    backHeader: 'Authorized Dealership, Showroom Address & Instant Scan QR',
    backSub:
      'Bright Print Back Side — Scan QR with your phone camera or tap any number to connect',
    qrWhatsapp: 'WhatsApp QR',
    qrWebsite: 'Booking QR',
    workshopDefault: 'Main Showroom, Spare Parts Counter & Service Hub',
    hoursLabel: `${businessInfo.hours} (${businessInfo.hoursDays})`,
    saveContactBtn: 'Save to Phone Contacts (.vcf)',
    saveImageBtn: 'Download HD Card (.png)',
    savePdfBtn: 'Print-Ready PDF (Front & Back)',
    shareWhatsappBtn: 'Send on WhatsApp',
    shareCopyBtn: 'Share / Copy Card Details',
    copiedBtn: 'Copied Card Details!',
  },
  bn: {
    modalHeader: 'সোহান পাইপলাইন’স — অফিসিয়াল ডিলার ও সার্ভিস ভিজিটিং কার্ড',
    frontTab: 'শোরুম কার্ড (সামনে)',
    backTab: 'QR ও ঠিকানা (পিছনে)',
    originalTab: 'অরিজিনাল বোর্ড',
    authorizedDealer: 'অথরাইজড ডিলার',
    topMotto: 'উন্নত প্লাম্বিং   |   নির্ভরযোগ্য পরিষেবা   |   সুন্দর আগামী',
    totalPlumbingRibbon: 'টোটাল প্লাম্বিং সলিউশন',
    subMotto: 'সম্পূর্ণ রেঞ্জ   |   আসল পণ্য   |   দক্ষ সহায়তা',
    redPromiseLeft: 'প্রতিটি বাড়ির প্রাপ্য উন্নত প্লাম্বিং',
    redPromiseRight: 'Your Trusted Plumbing Partner',
    locations: ['বাহারদলতিতিয়া', 'কেশরম্ভা', 'দাঁতন', 'পশ্চিম মেদিনীপুর'],
    categories: [
      {
        id: 'pipes',
        title: 'পাইপ ও ফিটিংস',
        sub: 'PVC | CPVC | HDPE',
      },
      {
        id: 'bathroom',
        title: 'বাথরুম ফিটিংস',
        sub: 'ট্যাপ | শাওয়ার | অ্যাক্সেসরিজ',
      },
      {
        id: 'sanitary',
        title: 'স্যানিটারি ওয়্যার',
        sub: 'EWC | ওয়াশ বেসিন | ইউরিনাল',
      },
      {
        id: 'services',
        title: 'প্লাম্বিং সার্ভিস',
        sub: 'ইনস্টলেশন | রিপেয়ার | মেইনটেন্যান্স',
      },
      {
        id: 'brands',
        title: 'আসল ব্র্যান্ডস',
        sub: 'স্থায়িত্ব | বিশ্বাস | সঠিক মূল্য',
      },
    ],
    bottomPillars: [
      { id: 'range', line1: 'বিশাল পণ্যের', line2: 'সম্ভার' },
      { id: 'genuine', line1: 'আসল ও ব্র্যান্ডেড', line2: 'পণ্যসমূহ' },
      { id: 'expert', line1: 'বিশেষজ্ঞের', line2: 'পরামর্শ' },
      { id: 'satisfaction', line1: 'গ্রাহকের সম্পূর্ণ', line2: 'সন্তুষ্টি' },
    ],
    backHeader: 'অথরাইজড ডিলারশিপ, শোরুমের ঠিকানা ও তাৎক্ষণিক QR স্ক্যান',
    backSub: 'সরাসরি যুক্ত হতে ফোনের ক্যামেরা দিয়ে QR স্ক্যান করুন অথবা নম্বরে ট্যাপ করুন',
    qrWhatsapp: 'হোয়াটসঅ্যাপ QR',
    qrWebsite: 'ওয়েবসাইট QR',
    workshopDefault: 'প্রধান শোরুম, স্পেয়ার পার্টস কাউন্টার ও সার্ভিস হাব',
    hoursLabel: `${businessInfo.hours} (সোম - শনি)`,
    saveContactBtn: 'ফোনে নম্বর সেভ করুন (.vcf)',
    saveImageBtn: 'HD কার্ড ডাউনলোড (.png)',
    savePdfBtn: 'প্রিন্ট করার PDF ডাউনলোড',
    shareWhatsappBtn: 'হোয়াটসঅ্যাপে পাঠান',
    shareCopyBtn: 'শেয়ার / কপি করুন',
    copiedBtn: 'কপি হয়েছে!',
  },
} as const;

/**
 * Hand-crafted gold SVG icons matching the 5 category boxes on the physical board
 */
function CategoryGoldIcon({ id }: { id: string }) {
  switch (id) {
    case 'pipes':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9 sm:h-10 sm:w-10" fill="none">
          <defs>
            <linearGradient id="goldPipeGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="50%" stopColor="#E6B33D" />
              <stop offset="100%" stopColor="#A67014" />
            </linearGradient>
          </defs>
          {/* 3 Stacked Angled Pipes with Hollow Ends */}
          <path
            d="M12 26L28 10C30.5 10 33 12.5 33 15L17 31"
            stroke="url(#goldPipeGrad)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="14.5" cy="28.5" r="4" stroke="url(#goldPipeGrad)" strokeWidth="2.8" fill="#071F3B" />
          <path
            d="M20 32L34 18C36.5 18 39 20.5 39 23L25 37"
            stroke="url(#goldPipeGrad)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="22.5" cy="34.5" r="4" stroke="url(#goldPipeGrad)" strokeWidth="2.8" fill="#071F3B" />
          <circle cx="15" cy="18" r="3.5" stroke="url(#goldPipeGrad)" strokeWidth="2.5" fill="#071F3B" />
        </svg>
      );
    case 'bathroom':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9 sm:h-10 sm:w-10" fill="none">
          <defs>
            <linearGradient id="goldTapGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="55%" stopColor="#E6B33D" />
              <stop offset="100%" stopColor="#A67014" />
            </linearGradient>
          </defs>
          {/* Classic Faucet Tap + Two Water Drops */}
          <rect x="14" y="9" width="14" height="4" rx="2" fill="url(#goldTapGrad)" />
          <rect x="19" y="13" width="4" height="6" fill="url(#goldTapGrad)" />
          <path
            d="M14 19H29C33.4 19 36 21.8 36 26V29H30V26C30 24.8 29 24 27.5 24H14V19Z"
            fill="url(#goldTapGrad)"
          />
          <rect x="14" y="25" width="7" height="4" rx="1" fill="url(#goldTapGrad)" />
          {/* Two droplets */}
          <path
            d="M17.5 32C17.5 32 14.5 36.2 14.5 38.2C14.5 39.9 15.8 41.2 17.5 41.2C19.2 41.2 20.5 39.9 20.5 38.2C20.5 36.2 17.5 32 17.5 32Z"
            stroke="url(#goldTapGrad)"
            strokeWidth="2.2"
          />
          <path
            d="M33 32C33 32 30 36.2 30 38.2C30 39.9 31.3 41.2 33 41.2C34.7 41.2 36 39.9 36 38.2C36 36.2 33 32 33 32Z"
            stroke="url(#goldTapGrad)"
            strokeWidth="2.2"
          />
        </svg>
      );
    case 'sanitary':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9 sm:h-10 sm:w-10" fill="none">
          <defs>
            <linearGradient id="goldWcGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="55%" stopColor="#E6B33D" />
              <stop offset="100%" stopColor="#A67014" />
            </linearGradient>
          </defs>
          {/* EWC Cistern + Bowl + Pedestal */}
          <rect x="14" y="9" width="8" height="14" rx="2.5" fill="url(#goldWcGrad)" />
          <path d="M14 25H35C35 31.5 30.5 35 25 35H20C16.5 35 14 31 14 25Z" fill="url(#goldWcGrad)" />
          <path d="M18 35H27L29 41H16L18 35Z" fill="url(#goldWcGrad)" />
        </svg>
      );
    case 'services':
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9 sm:h-10 sm:w-10" fill="none">
          <defs>
            <linearGradient id="goldToolGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="55%" stopColor="#E6B33D" />
              <stop offset="100%" stopColor="#A67014" />
            </linearGradient>
          </defs>
          {/* Crossed Wrench & Screwdriver */}
          <path
            d="M13 13L35 35M11 15L15 11L19 15L15 19L11 15Z"
            stroke="url(#goldToolGrad)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M35 13L13 35"
            stroke="url(#goldToolGrad)"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="35" cy="13" r="4.5" stroke="url(#goldToolGrad)" strokeWidth="3" fill="#071F3B" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className="h-9 w-9 sm:h-10 sm:w-10" fill="none">
          <defs>
            <linearGradient id="goldGearGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF3B0" />
              <stop offset="55%" stopColor="#E6B33D" />
              <stop offset="100%" stopColor="#A67014" />
            </linearGradient>
          </defs>
          {/* Genuine Brand Gear Emblem */}
          <circle cx="24" cy="24" r="9.5" stroke="url(#goldGearGrad)" strokeWidth="4.5" />
          <path
            d="M24 8V13M24 35V40M8 24H13M35 24H40M12.7 12.7L16.2 16.2M31.8 31.8L35.3 35.3M35.3 12.7L31.8 16.2M16.2 31.8L12.7 35.3"
            stroke="url(#goldGearGrad)"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

/**
 * Hand-crafted Golden Faucet 'h' with Glistening Blue Water Drop for "Sohan"
 */
function GoldenFaucetH() {
  return (
    <span
      className="relative inline-flex items-baseline justify-center mx-[-1px] select-none"
      aria-label="h"
    >
      <svg
        viewBox="0 0 58 84"
        className="h-[1.08em] w-[0.76em] translate-y-[0.12em] overflow-visible drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]"
        fill="none"
      >
        <defs>
          <linearGradient id="sohanFaucetGold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFF6B7" />
            <stop offset="40%" stopColor="#F0BC42" />
            <stop offset="78%" stopColor="#B87D14" />
            <stop offset="100%" stopColor="#FCE38A" />
          </linearGradient>
          <linearGradient id="sohanWaterDrop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E0F7FF" />
            <stop offset="45%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0284C7" />
          </linearGradient>
        </defs>
        {/* Top T-Bar Valve Handle of the 'h' */}
        <rect x="4" y="4" width="24" height="5.5" rx="2.75" fill="url(#sohanFaucetGold)" />
        <rect x="13" y="9" width="6" height="6" fill="url(#sohanFaucetGold)" />
        {/* Left Vertical Stem of 'h' */}
        <rect x="9" y="15" width="14" height="51" rx="2" fill="url(#sohanFaucetGold)" />
        <rect x="6" y="62" width="20" height="4.5" rx="1.5" fill="url(#sohanFaucetGold)" />
        {/* Curved Faucet Spout Forming the Arch of 'h' */}
        <path
          d="M22 33H37C45.5 33 50 38 50 46V53H36V46.5C36 44 34.2 42.5 31 42.5H22V33Z"
          fill="url(#sohanFaucetGold)"
        />
        {/* Faucet Nozzle Lip */}
        <rect x="34" y="51" width="18" height="4.5" rx="1.5" fill="url(#sohanFaucetGold)" />
        {/* Glistening Blue Water Droplet Falling from the 'h' Nozzle */}
        <path
          d="M43 58C43 58 34.5 69 34.5 74.5C34.5 79.2 38.3 83 43 83C47.7 83 51.5 79.2 51.5 74.5C51.5 69 43 58 43 58Z"
          fill="url(#sohanWaterDrop)"
        />
        {/* Specular Highlight on Water Droplet */}
        <ellipse
          cx="40"
          cy="73.5"
          rx="2.3"
          ry="4.2"
          transform="rotate(-18 40 73.5)"
          fill="#FFFFFF"
          fillOpacity="0.85"
        />
      </svg>
    </span>
  );
}

export function VisitingCardModal({
  workshopName = 'Main Showroom, Spare Parts Counter & Service Hub',
  workshopAddress = businessInfo.address,
  workshopPin = businessInfo.pincode,
  triggerVariant = 'footer',
}: VisitingCardModalProps) {
  const [open, setOpen] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<CardViewMode>('front');
  const [lang, setLang] = React.useState<CardLang>('en');
  const [qrTarget, setQrTarget] = React.useState<QrTarget>('whatsapp');
  const [copied, setCopied] = React.useState(false);
  const [phoneCopied, setPhoneCopied] = React.useState<string | null>(null);
  const [downloadingPng, setDownloadingPng] = React.useState(false);
  const [downloadingPdf, setDownloadingPdf] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  const t = CARD_COPY[lang];
  const resolvedWorkshopName =
    workshopName && workshopName.trim() ? workshopName : t.workshopDefault;

  const whatsappDirectUrl = `https://wa.me/919382882517?text=${encodeURIComponent(
    "Hello Sohan Pipeline's & Plumbing, I viewed your official Visiting Card and would like to inquire about plumbing products / service."
  )}`;
  const websiteBookingUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/book`
      : 'https://sohan-pipelines.netlify.app/book';

  const activeQrData =
    qrTarget === 'whatsapp' ? whatsappDirectUrl : websiteBookingUrl;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=8&color=071F3B&bgcolor=ffffff&data=${encodeURIComponent(
    activeQrData
  )}`;

  const handleCopyNumber = async (num: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(`+91${num}`);
      setPhoneCopied(num);
      toast.success(`Mobile Number Copied (+91 ${num})`);
      setTimeout(() => setPhoneCopied(null), 2000);
    } catch {
      toast.info(`+91 ${num}`);
    }
  };

  const handleSaveVcf = async () => {
    const { downloadVisitingCardVcf } = await import(
      '@/lib/visiting-card-export'
    );
    downloadVisitingCardVcf({
      workshopName: resolvedWorkshopName,
      workshopAddress,
      workshopPin,
    });
    trackRegionalPlumbingEvent('save_vcard_contact', {
      source: triggerVariant,
    });
    toast.success('Official Contact (.vcf) Downloaded', {
      description: `Includes both mobile numbers (${PRIMARY_MOB} & ${SECONDARY_MOB}) and dealer details.`,
    });
  };

  const handleSavePng = async () => {
    try {
      setDownloadingPng(true);
      const { downloadVisitingCardPng } = await import(
        '@/lib/visiting-card-export'
      );
      await downloadVisitingCardPng(
        {
          workshopName: resolvedWorkshopName,
          workshopAddress,
          workshopPin,
        },
        qrImageUrl
      );
      trackRegionalPlumbingEvent('download_visiting_card_png', {
        source: triggerVariant,
      });
      toast.success('HD Showroom Visiting Card (.png) Downloaded');
    } catch {
      toast.error('Could not save image. Please try the PDF or Contact option.');
    } finally {
      setDownloadingPng(false);
    }
  };

  const handleSavePdf = async () => {
    try {
      setDownloadingPdf(true);
      const { downloadVisitingCardPdf } = await import(
        '@/lib/visiting-card-export'
      );
      downloadVisitingCardPdf({
        workshopName: resolvedWorkshopName,
        workshopAddress,
        workshopPin,
      });
      trackRegionalPlumbingEvent('download_visiting_card_pdf', {
        source: triggerVariant,
      });
      toast.success('Print-Ready Front & Back Visiting Card PDF Downloaded');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const shareText = [
    `*${businessInfo.name}* — *Total Plumbing Solution*`,
    `Authorized Dealer: Jaguar | Prayag | Vessco Water | Ori-Plast | Supreme`,
    `━━━━━━━━━━━━━━━━━━━━━━`,
    `📞 *Mob:* +91 ${PRIMARY_MOB} / +91 ${SECONDARY_MOB}`,
    `📍 *Location:* BAHARDALTITIA  ||  KESHRAMBHA  ||  DANTAN  ||  PASCHIM MEDINIPUR (PIN: ${workshopPin})`,
    `🛠️ *Range:* Pipes & Fittings (PVC/CPVC/HDPE), Bathroom Fittings, Sanitary Ware, Plumbing Services & Genuine Brands`,
    `🕒 *Hours:* ${businessInfo.hours} (${businessInfo.hoursDays})`,
    `🌐 *Google Maps:* ${businessInfo.googleMapsUrl}`,
  ].join('\n');

  const handleShareOrCopy = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${businessInfo.name} — Official Visiting Card`,
          text: shareText,
          url: window.location.origin,
        });
        trackRegionalPlumbingEvent('share_visiting_card', {
          method: 'native_share',
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      toast.success('Official Visiting Card Details Copied');
      setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.info(`Mob: ${PRIMARY_MOB} / ${SECONDARY_MOB}`);
    }
  };

  return (
    <>
      {triggerVariant === 'footer' ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group inline-flex items-center gap-2.5 rounded-xl border border-amber-500/45 bg-gradient-to-r from-amber-500/15 via-primary/10 to-emerald-500/15 hover:from-amber-500/25 hover:to-emerald-500/25 px-4 py-2.5 text-xs font-semibold text-foreground shadow-crisp-xs transition-[background-color,border-color,transform] duration-150 cursor-pointer active:scale-[0.98]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#08223F] text-amber-300 shadow-2xs">
            <Contact className="h-3.5 w-3.5" />
          </span>
          <span>Official Showroom Visiting Card &amp; Save Contact</span>
          <QrCode className="h-3.5 w-3.5 text-primary transition-transform group-hover:scale-110" />
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(true)}
          className="w-full justify-between h-12 rounded-2xl border-amber-500/45 bg-gradient-to-r from-amber-500/[0.08] via-primary/[0.05] to-emerald-500/[0.08] hover:from-amber-500/[0.15] hover:to-emerald-500/[0.15] text-foreground font-semibold text-xs sm:text-sm px-4 shadow-crisp-xs"
        >
          <span className="flex items-center gap-3 truncate">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#08223F] text-amber-300 shrink-0">
              <Contact className="h-4 w-4" />
            </span>
            <span className="truncate text-left">
              <span className="block font-bold text-xs sm:text-sm leading-tight">
                Official Showroom Visiting Card &amp; Dealer Board
              </span>
              <span className="block text-[0.6875rem] text-muted-foreground font-medium">
                Mob: {PRIMARY_MOB} / {SECONDARY_MOB} · Save Contact (.vcf) · HD Card
              </span>
            </span>
          </span>
          <QrCode className="h-4 w-4 text-primary shrink-0 ml-2" />
        </Button>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4">
                {/* Soft Studio Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => setOpen(false)}
                  className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs"
                  aria-hidden="true"
                />

                {/* Bright Print-Studio Ivory Modal Shell (Never Dark Mode Gloom) */}
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="visiting-card-title"
                  initial={{ opacity: 0, scale: 0.96, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 w-full max-w-4xl rounded-2xl border-2 border-[#D4A238]/60 bg-[#F8FAFC] p-3 sm:p-5 text-slate-900 shadow-2xl space-y-3.5 max-h-[94dvh] overflow-y-auto"
                >
                  {/* Top Control Bar: Clean Studio Title + 3-Mode Switcher + Language + Close */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#08223F] text-amber-300 font-serif font-bold text-xs shadow-xs">
                        SP
                      </span>
                      <span
                        id="visiting-card-title"
                        className="text-xs sm:text-sm font-bold text-slate-900 tracking-tight"
                      >
                        {t.modalHeader}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Segmented View Mode Switcher */}
                      <div className="inline-flex items-center rounded-xl bg-slate-200/80 p-1 text-[0.6875rem] font-semibold">
                        <button
                          type="button"
                          onClick={() => setViewMode('front')}
                          className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                            viewMode === 'front'
                              ? 'bg-[#08223F] text-white shadow-xs'
                              : 'text-slate-700 hover:text-slate-950'
                          }`}
                        >
                          {t.frontTab}
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('back')}
                          className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                            viewMode === 'back'
                              ? 'bg-[#08223F] text-white shadow-xs'
                              : 'text-slate-700 hover:text-slate-950'
                          }`}
                        >
                          {t.backTab}
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('original')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                            viewMode === 'original'
                              ? 'bg-[#08223F] text-white shadow-xs'
                              : 'text-slate-700 hover:text-slate-950'
                          }`}
                        >
                          <Eye className="h-3 w-3" />
                          <span>{t.originalTab}</span>
                        </button>
                      </div>

                      {/* EN / বাংলা Toggle */}
                      <button
                        type="button"
                        onClick={() =>
                          setLang((prev) => (prev === 'en' ? 'bn' : 'en'))
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1.5 text-[0.6875rem] font-bold text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                        title="Switch Language (English / বাংলা)"
                      >
                        <Languages className="h-3.5 w-3.5 text-[#08223F]" />
                        <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
                      </button>

                      {/* Close Button */}
                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 hover:text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer"
                        aria-label="Close visiting card modal"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* ========================================================== */}
                  {/* CARD VIEWPORT: FRONT / BACK / ORIGINAL BOARD PHOTO         */}
                  {/* ========================================================== */}
                  <div className="relative select-none">
                    <AnimatePresence mode="wait" initial={false}>
                      {viewMode === 'front' ? (
                        /* ====================================================== */
                        /* 1. HAND-CRAFTED SHOWROOM SIGNBOARD & DEALER CARD       */
                        /* ====================================================== */
                        <motion.div
                          key="showroom-front"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="relative overflow-hidden rounded-xl border-[3px] border-[#C9962C] bg-[#071F3B] shadow-[0_16px_40px_rgba(7,31,59,0.28)]"
                        >
                          {/* Top Physical Signboard 4 Warm Halogen Spotlight Glows */}
                          <div
                            className="pointer-events-none absolute inset-x-0 top-0 h-6 z-20 flex justify-around px-16"
                            aria-hidden="true"
                          >
                            {[0, 1, 2, 3].map((lamp) => (
                              <div
                                key={lamp}
                                className="h-2.5 w-24 rounded-full bg-amber-100/80 blur-[6px]"
                              />
                            ))}
                          </div>

                          {/* Upper 3-Column Signboard Section: Left White Dealer Wing | Center Royal Blue | Right White Emblem Wing */}
                          <div className="relative grid grid-cols-1 lg:grid-cols-12">
                            {/* LEFT WING: Bright Pearl-White "AUTHORIZED DEALER" Brand Column */}
                            <div className="lg:col-span-3 relative bg-gradient-to-b from-white via-[#F9FAFB] to-[#EEF2F6] text-slate-900 p-3.5 sm:p-4 border-b-2 lg:border-b-0 lg:border-r-[3px] border-[#D4A238] flex flex-col justify-between">
                              <div>
                                <p className="text-[0.625rem] sm:text-[0.6875rem] font-extrabold tracking-[0.14em] text-slate-800 text-center border-b border-slate-300 pb-1.5 uppercase">
                                  {t.authorizedDealer}
                                </p>

                                {/* 5 Authentic Dealer Brand Lockups */}
                                <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 items-center text-center">
                                  {/* 1. JAGUAR */}
                                  <div className="py-1 border-b border-slate-200/80">
                                    <svg
                                      viewBox="0 0 120 26"
                                      className="h-5 mx-auto text-slate-900"
                                      fill="none"
                                    >
                                      {/* Hand-crafted leaping jaguar silhouette */}
                                      <path
                                        d="M22 18C30 12 44 9 62 11C74 12 86 9 96 5C91 12 83 15 73 16C82 18 92 20 98 23C86 22 74 19 60 18C45 17 32 20 22 23Z"
                                        stroke="#0F172A"
                                        strokeWidth="1.8"
                                        fill="#FFFFFF"
                                      />
                                    </svg>
                                    <div className="font-serif text-base sm:text-lg font-black tracking-wider text-slate-950 leading-none">
                                      JAGUAR
                                    </div>
                                    <div className="text-[0.53125rem] font-semibold text-slate-600 tracking-tight mt-0.5">
                                      Complete Bathroom Solutions
                                    </div>
                                  </div>

                                  {/* 2. prayag */}
                                  <div className="py-1 border-b border-slate-200/80">
                                    <div className="font-sans text-lg sm:text-xl font-black tracking-tight text-slate-950 leading-none">
                                      prayag
                                      <sup className="text-[0.5rem] font-bold ml-0.5">®</sup>
                                    </div>
                                    <div className="text-[0.5625rem] font-bold tracking-[0.12em] text-slate-700 uppercase mt-0.5">
                                      BATH FITTINGS
                                    </div>
                                  </div>

                                  {/* 3. VESSCO WATER */}
                                  <div className="py-1 border-b border-slate-200/80">
                                    <div className="font-sans text-base sm:text-lg font-black tracking-wide text-[#00509E] leading-none">
                                      VESSCO
                                    </div>
                                    <div className="text-[0.53125rem] font-extrabold tracking-[0.18em] text-sky-600 uppercase text-right pr-3 mt-0.5">
                                      WATER
                                    </div>
                                  </div>

                                  {/* 4. Ori-Plast */}
                                  <div className="py-1 border-b border-slate-200/80">
                                    <div className="font-serif italic text-lg sm:text-xl font-black text-[#D91B24] leading-none">
                                      Ori-Plast
                                      <sup className="text-[0.5rem] not-italic text-slate-800 ml-0.5">
                                        ®
                                      </sup>
                                    </div>
                                    <div className="text-[0.46875rem] font-extrabold tracking-wider text-slate-900 uppercase mt-0.5">
                                      LIFE LINES... NOT JUST PIPE LINES
                                    </div>
                                  </div>

                                  {/* 5. Supreme */}
                                  <div className="py-1 col-span-2 sm:col-span-1">
                                    <div className="inline-block bg-[#D91B24] px-3 py-0.5 rounded-xs shadow-2xs">
                                      <span className="font-sans italic text-base sm:text-lg font-black text-white tracking-wide leading-none">
                                        Supreme
                                      </span>
                                    </div>
                                    <div className="text-[0.53125rem] font-bold text-slate-800 mt-1">
                                      People who know plastics best
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Bottom-Left Hand-Crafted PVC / HDPE Pipe Stack & Water Splash Graphic */}
                              <div className="mt-3 pt-2 border-t border-slate-200/90 flex items-center justify-center">
                                <svg
                                  viewBox="0 0 220 74"
                                  className="w-full max-w-[12.5rem] h-14"
                                  fill="none"
                                >
                                  {/* Water splash wave */}
                                  <path
                                    d="M150 68C168 62 185 46 196 26C198 44 190 58 176 68H150Z"
                                    fill="#0284C7"
                                    fillOpacity="0.25"
                                  />
                                  {/* Dark HDPE Pipe Cylinders */}
                                  <rect x="8" y="8" width="22" height="36" rx="3" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                                  <rect x="36" y="14" width="24" height="34" rx="3" fill="#0F172A" stroke="#475569" strokeWidth="1.5" />
                                  <rect x="66" y="16" width="24" height="34" rx="3" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                                  {/* White Ori-Plast Pipe with Red Stripe */}
                                  <path
                                    d="M16 26L118 46L112 64L10 44Z"
                                    fill="#F8FAFC"
                                    stroke="#CBD5E1"
                                    strokeWidth="1.5"
                                  />
                                  <line x1="34" y1="34" x2="96" y2="47" stroke="#D91B24" strokeWidth="2.5" />
                                  {/* Pipe Cross-Section Rings */}
                                  <circle cx="24" cy="56" r="13" fill="#E2E8F0" stroke="#64748B" strokeWidth="2" />
                                  <circle cx="24" cy="56" r="8.5" fill="#334155" />
                                  <circle cx="54" cy="58" r="12" fill="#F1F5F9" stroke="#64748B" strokeWidth="2" />
                                  <circle cx="54" cy="58" r="7.5" fill="#1E293B" />
                                  <circle cx="84" cy="58" r="12" fill="#E2E8F0" stroke="#64748B" strokeWidth="2" />
                                  <circle cx="84" cy="58" r="7.5" fill="#334155" />
                                  <circle cx="114" cy="56" r="11" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
                                  <circle cx="114" cy="56" r="7" fill="#334155" />
                                </svg>
                              </div>
                            </div>

                            {/* CENTER PANEL: Royal Prussian Blue Signboard with Gold & Pearl Typography */}
                            <div className="lg:col-span-6 relative bg-gradient-to-b from-[#071D36] via-[#0B2D53] to-[#06182E] p-4 sm:p-5 flex flex-col justify-between text-white">
                              {/* Top Bar: Quality Tagline + Crimson Red Mobile Pill Badge */}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-[0.5625rem] sm:text-[0.625rem] font-bold tracking-[0.12em] text-sky-100/90 uppercase">
                                  {t.topMotto}
                                </p>

                                {/* Crimson Red Dual Mobile Number Pill (Matches Top-Right Red Badge in Image) */}
                                <div className="inline-flex items-center gap-2.5 rounded-full bg-gradient-to-b from-[#EF232C] to-[#B00E16] border-2 border-amber-300/80 px-3.5 py-1.5 shadow-lg">
                                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#D91B24] shadow-xs shrink-0">
                                    <Phone className="h-3.5 w-3.5 fill-current" />
                                  </span>
                                  <div className="font-sans text-xs sm:text-sm font-black tracking-tight text-white leading-tight tabular-nums">
                                    <div className="flex items-center gap-1.5">
                                      <a
                                        href={`tel:+91${PRIMARY_MOB}`}
                                        className="hover:underline"
                                        title="Call 8670143003"
                                      >
                                        Mob: {PRIMARY_MOB}
                                      </a>
                                      <button
                                        type="button"
                                        onClick={(e) =>
                                          handleCopyNumber(PRIMARY_MOB, e)
                                        }
                                        className="opacity-80 hover:opacity-100 cursor-pointer"
                                        title="Copy 8670143003"
                                      >
                                        {phoneCopied === PRIMARY_MOB ? (
                                          <Check className="h-3 w-3 text-amber-200" />
                                        ) : (
                                          <Copy className="h-2.5 w-2.5" />
                                        )}
                                      </button>
                                    </div>
                                    <div className="flex items-center justify-end gap-1.5">
                                      <a
                                        href={`tel:+91${SECONDARY_MOB}`}
                                        className="hover:underline"
                                        title="Call 9382882517"
                                      >
                                        {SECONDARY_MOB}
                                      </a>
                                      <button
                                        type="button"
                                        onClick={(e) =>
                                          handleCopyNumber(SECONDARY_MOB, e)
                                        }
                                        className="opacity-80 hover:opacity-100 cursor-pointer"
                                        title="Copy 9382882517"
                                      >
                                        {phoneCopied === SECONDARY_MOB ? (
                                          <Check className="h-3 w-3 text-amber-200" />
                                        ) : (
                                          <Copy className="h-2.5 w-2.5" />
                                        )}
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Centerpiece Hand-Crafted Title: "Sohan" (Gold with Faucet 'h' + Water Drop) + "Pipeline's" (White) */}
                              <div className="my-3 text-center">
                                <div className="inline-flex flex-wrap items-baseline justify-center gap-x-2.5 font-serif text-[clamp(2.25rem,4.5vw,3.375rem)] font-black tracking-tight leading-none select-none">
                                  <span className="inline-flex items-baseline">
                                    <span className="bg-gradient-to-b from-[#FFF6B7] via-[#E8B53E] to-[#9E680E] bg-clip-text text-transparent drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]">
                                      So
                                    </span>
                                    <GoldenFaucetH />
                                    <span className="bg-gradient-to-b from-[#FFF6B7] via-[#E8B53E] to-[#9E680E] bg-clip-text text-transparent drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]">
                                      an
                                    </span>
                                  </span>
                                  <span className="bg-gradient-to-b from-white via-slate-100 to-slate-300 bg-clip-text text-transparent drop-shadow-[0_4px_6px_rgba(0,0,0,0.7)]">
                                    Pipeline&apos;s
                                  </span>
                                </div>

                                {/* Metallic Brushed Gold Ribbon Bar with Rivet Dots */}
                                <div className="mt-3.5 flex justify-center">
                                  <div className="inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-[#C89126] via-[#FFF0A8] to-[#C89126] px-5 sm:px-7 py-1.5 border border-amber-100/80 shadow-[0_4px_14px_rgba(0,0,0,0.45)]">
                                    <span className="h-2 w-2 rounded-full bg-slate-900" />
                                    <span className="text-[0.6875rem] sm:text-sm font-black tracking-[0.22em] text-slate-950 uppercase">
                                      {t.totalPlumbingRibbon}
                                    </span>
                                    <span className="h-2 w-2 rounded-full bg-slate-900" />
                                  </div>
                                </div>

                                {/* Complete Range | Genuine Products | Expert Support */}
                                <p className="mt-2 text-[0.59375rem] sm:text-[0.6875rem] font-bold tracking-[0.16em] text-slate-200 uppercase">
                                  {t.subMotto}
                                </p>
                              </div>

                              {/* 5 Hand-Crafted Gold Icon Category Boxes */}
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                                {t.categories.map((cat) => (
                                  <div
                                    key={cat.id}
                                    className="rounded-xl bg-[#051529]/90 border border-[#D4A238]/55 px-2 py-2.5 flex flex-col items-center text-center justify-between shadow-inner hover:border-amber-300 transition-colors"
                                  >
                                    <CategoryGoldIcon id={cat.id} />
                                    <div className="mt-1.5">
                                      <p className="text-[0.59375rem] sm:text-[0.625rem] font-extrabold tracking-tight text-white uppercase leading-tight">
                                        {cat.title}
                                      </p>
                                      <p className="text-[0.46875rem] sm:text-[0.5rem] font-medium text-amber-200/90 tracking-tight mt-0.5 leading-tight">
                                        {cat.sub}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* RIGHT WING: Bright Pearl-White House Crest, Script Motto & Sanitary Suite Column */}
                            <div className="lg:col-span-3 relative bg-gradient-to-b from-white via-[#F9FAFB] to-[#EEF2F6] text-slate-900 p-3.5 sm:p-4 border-t-2 lg:border-t-0 lg:border-l-[3px] border-[#D4A238] flex flex-col justify-between items-center text-center">
                              {/* Top Sohan Pipeline's Blue House & Pipe-Wrench Roof Emblem */}
                              <div className="w-full flex flex-col items-center">
                                <svg
                                  viewBox="0 0 180 105"
                                  className="w-36 h-20"
                                  fill="none"
                                >
                                  {/* Blue House Roof with Pipe Wrench Chimneys */}
                                  <path
                                    d="M25 46L90 10L155 46H138L90 20L42 46H25Z"
                                    fill="#004A99"
                                  />
                                  <path
                                    d="M42 46L90 22L138 46V52H42V46Z"
                                    fill="#072B61"
                                  />
                                  {/* 4 Window Panes */}
                                  <rect x="81" y="31" width="7" height="7" fill="#FFFFFF" />
                                  <rect x="91" y="31" width="7" height="7" fill="#FFFFFF" />
                                  <rect x="81" y="40" width="7" height="7" fill="#FFFFFF" />
                                  <rect x="91" y="40" width="7" height="7" fill="#FFFFFF" />
                                  {/* Framed Brand Name Box */}
                                  <rect
                                    x="22"
                                    y="53"
                                    width="136"
                                    height="24"
                                    rx="3"
                                    fill="#FFFFFF"
                                    stroke="#004A99"
                                    strokeWidth="2"
                                  />
                                  <text
                                    x="90"
                                    y="69"
                                    textAnchor="middle"
                                    fill="#072B61"
                                    fontFamily="Georgia, serif"
                                    fontWeight="bold"
                                    fontSize="14.5"
                                  >
                                    Sohan Pipeline&apos;s
                                  </text>
                                  {/* Bottom Blue Ribbon */}
                                  <rect x="30" y="81" width="120" height="12" rx="6" fill="#004A99" />
                                  <text
                                    x="90"
                                    y="89.5"
                                    textAnchor="middle"
                                    fill="#FFFFFF"
                                    fontFamily="sans-serif"
                                    fontWeight="bold"
                                    fontSize="6"
                                    letterSpacing="0.6"
                                  >
                                    QUALITY PLUMBING • A BETTER TOMORROW
                                  </text>
                                </svg>

                                {/* Hand-Lettered Script Motto: "Flowing Towards a Better Home" */}
                                <div className="mt-1 -rotate-6">
                                  <p className="font-serif italic text-base sm:text-lg font-bold text-slate-900 leading-snug">
                                    Flowing
                                    <br />
                                    Towards a
                                    <br />
                                    Better Home
                                  </p>
                                  <div className="mx-auto mt-0.5 h-1 w-24 rounded-full bg-gradient-to-r from-[#D91B24] to-amber-500" />
                                </div>
                              </div>

                              {/* Bottom-Right Chrome Mixer Tap, Rain Shower & Ceramic Sanitary Suite Illustration */}
                              <div className="mt-3 w-full pt-2 border-t border-slate-200/90 flex flex-col items-center">
                                <svg
                                  viewBox="0 0 210 92"
                                  className="w-full max-w-[12.1875rem] h-20"
                                  fill="none"
                                >
                                  {/* Overhead Rain Shower & Falling Water Streams */}
                                  <ellipse cx="145" cy="14" rx="22" ry="5" fill="#64748B" stroke="#334155" strokeWidth="1.5" />
                                  <path
                                    d="M130 19L126 52M137 19L134 54M145 19V55M153 19L155 54M160 19L163 52"
                                    stroke="#38BDF8"
                                    strokeWidth="1.4"
                                    strokeDasharray="3 2"
                                  />
                                  {/* Chrome Basin Mixer Faucet on Left */}
                                  <rect x="20" y="28" width="14" height="58" rx="3" fill="#94A3B8" stroke="#334155" strokeWidth="1.8" />
                                  <path
                                    d="M22 28L46 18L48 23L26 32Z"
                                    fill="#CBD5E1"
                                    stroke="#334155"
                                    strokeWidth="1.5"
                                  />
                                  <path
                                    d="M34 40L64 52L59 58L34 49Z"
                                    fill="#CBD5E1"
                                    stroke="#334155"
                                    strokeWidth="1.5"
                                  />
                                  {/* Ceramic Wash Basin */}
                                  <path
                                    d="M66 44H112C112 54 102 60 89 60C76 60 66 54 66 44Z"
                                    fill="#FFFFFF"
                                    stroke="#94A3B8"
                                    strokeWidth="1.8"
                                  />
                                  {/* Ceramic Western Commode (EWC) on Right */}
                                  <rect x="166" y="28" width="24" height="24" rx="3" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.8" />
                                  <path
                                    d="M142 52H188C188 68 178 76 165 76C152 76 142 68 142 52Z"
                                    fill="#FFFFFF"
                                    stroke="#94A3B8"
                                    strokeWidth="1.8"
                                  />
                                  <path d="M154 76H176L179 88H151L154 76Z" fill="#F1F5F9" stroke="#94A3B8" strokeWidth="1.8" />
                                </svg>
                              </div>
                            </div>
                          </div>

                          {/* ================================================== */}
                          {/* FULL-WIDTH BOTTOM TRI-BAND (RED + GREEN + NAVY/GOLD) */}
                          {/* ================================================== */}

                          {/* Band 1: Crimson Red Promise Strip */}
                          <div className="bg-gradient-to-r from-[#9E0E16] via-[#D91B24] to-[#9E0E16] border-t border-amber-300/50 px-4 py-2 flex flex-wrap items-center justify-center gap-2 sm:gap-4 text-white text-center">
                            <span className="inline-flex items-center gap-1.5 text-[0.6875rem] sm:text-xs font-extrabold tracking-[0.14em] uppercase">
                              <ShieldCheck className="h-4 w-4 text-amber-300 shrink-0" />
                              <span>{t.redPromiseLeft}</span>
                            </span>
                            <span className="hidden sm:inline text-amber-200/70 font-light">
                              |
                            </span>
                            <span className="font-serif italic text-sm sm:text-base font-bold text-amber-200">
                              {t.redPromiseRight}
                            </span>
                          </div>

                          {/* Band 2: Emerald Green Location Hub Ribbon */}
                          <div className="bg-gradient-to-r from-[#044729] via-[#066A3E] to-[#044729] border-t border-emerald-300/30 px-3 py-2 flex flex-wrap items-center justify-center gap-2 sm:gap-3.5 text-white text-center">
                            <MapPin className="h-4 w-4 text-white shrink-0" />
                            {t.locations.map((loc, idx) => (
                              <React.Fragment key={loc}>
                                <span className="text-[0.6875rem] sm:text-sm font-black tracking-[0.1em] uppercase">
                                  {loc}
                                </span>
                                {idx < t.locations.length - 1 && (
                                  <span className="text-amber-300 font-black tracking-tighter">
                                    ||
                                  </span>
                                )}
                              </React.Fragment>
                            ))}
                          </div>

                          {/* Band 3: Dark Navy 4-Feature Guarantee Bar + Angled Gold "Build Connect Flow" Plaque */}
                          <div className="relative bg-[#051326] border-t border-[#D4A238]/60 grid grid-cols-1 lg:grid-cols-12 items-center">
                            <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-4 divide-x divide-white/15 py-2.5 px-2">
                              {t.bottomPillars.map((pillar) => (
                                <div
                                  key={pillar.id}
                                  className="px-2.5 py-1 flex items-center justify-center gap-2 text-left"
                                >
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-400/50 bg-amber-400/10 text-amber-300 text-xs font-bold">
                                    ✓
                                  </span>
                                  <div className="text-[0.5625rem] sm:text-[0.625rem] font-bold tracking-wider text-slate-200 uppercase leading-tight">
                                    <div>{pillar.line1}</div>
                                    <div className="text-amber-300">
                                      {pillar.line2}
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Bottom-Right Brushed Gold Calligraphic Plaque */}
                            <div className="lg:col-span-3 h-full bg-gradient-to-r from-[#D4A238] via-[#FCE79C] to-[#C68B22] py-2.5 px-4 flex items-center justify-center text-center shadow-inner">
                              <span className="font-serif italic text-base sm:text-lg font-black text-slate-950 tracking-wide">
                                Build &nbsp; Connect &nbsp; Flow
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      ) : viewMode === 'back' ? (
                        /* ====================================================== */
                        /* 2. BRIGHT PRINT BACK SIDE: QR HUB & SHOWROOM DIRECTORY */
                        /* ====================================================== */
                        <motion.div
                          key="showroom-back"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="relative overflow-hidden rounded-xl border-[3px] border-[#08223F] bg-white text-slate-900 shadow-xl"
                        >
                          {/* Top Royal Blue & Gold Header Strip */}
                          <div className="bg-gradient-to-r from-[#071F3B] via-[#0C315A] to-[#071F3B] border-b-4 border-[#D4A238] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 text-white">
                            <div>
                              <h4 className="font-serif text-base sm:text-lg font-bold text-amber-300">
                                {t.backHeader}
                              </h4>
                              <p className="text-xs text-slate-200">
                                {t.backSub}
                              </p>
                            </div>

                            {/* QR Target Toggle */}
                            <div className="inline-flex rounded-xl bg-white/10 border border-white/20 p-1">
                              <button
                                type="button"
                                onClick={() => setQrTarget('whatsapp')}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                  qrTarget === 'whatsapp'
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'text-white hover:bg-white/10'
                                }`}
                              >
                                {t.qrWhatsapp}
                              </button>
                              <button
                                type="button"
                                onClick={() => setQrTarget('website')}
                                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                  qrTarget === 'website'
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'text-white hover:bg-white/10'
                                }`}
                              >
                                {t.qrWebsite}
                              </button>
                            </div>
                          </div>

                          {/* Bright Print Body: Left Contact & Address Directory + Right Scannable QR */}
                          <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-center bg-gradient-to-b from-white to-[#F8FAFC]">
                            <div className="md:col-span-8 space-y-3.5">
                              {/* Dual Mobile Numbers Card */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 flex items-center justify-between">
                                  <div>
                                    <span className="text-[0.625rem] font-extrabold uppercase tracking-wider text-[#D91B24] block">
                                      Primary Showroom Desk
                                    </span>
                                    <a
                                      href={`tel:+91${PRIMARY_MOB}`}
                                      className="font-mono text-base font-black text-slate-900 hover:text-[#D91B24] tabular-nums"
                                    >
                                      +91 {PRIMARY_MOB}
                                    </a>
                                  </div>
                                  <a
                                    href={`tel:+91${PRIMARY_MOB}`}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#D91B24] px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs"
                                  >
                                    <Phone className="h-3.5 w-3.5" />
                                    <span>Call</span>
                                  </a>
                                </div>

                                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-center justify-between">
                                  <div>
                                    <span className="text-[0.625rem] font-extrabold uppercase tracking-wider text-emerald-800 block">
                                      WhatsApp &amp; Service Desk
                                    </span>
                                    <a
                                      href={`tel:+91${SECONDARY_MOB}`}
                                      className="font-mono text-base font-black text-slate-900 hover:text-emerald-700 tabular-nums"
                                    >
                                      +91 {SECONDARY_MOB}
                                    </a>
                                  </div>
                                  <a
                                    href={whatsappDirectUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                    <span>Chat</span>
                                  </a>
                                </div>
                              </div>

                              {/* Authorized Dealership Strip */}
                              <div className="rounded-xl border border-amber-300/80 bg-amber-50/60 px-3.5 py-2.5">
                                <span className="text-[0.625rem] font-extrabold uppercase tracking-wider text-amber-900 block">
                                  Authorized Dealer &amp; Stockist
                                </span>
                                <p className="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">
                                  Jaguar Bath Solutions · Prayag Bath Fittings · Vessco Water · Ori-Plast Pipes · Supreme Pipes
                                </p>
                              </div>

                              {/* Showroom & Workshop Full Postal Address */}
                              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#08223F]">
                                    <MapPin className="h-4 w-4 text-[#D91B24] shrink-0" />
                                    <span>{resolvedWorkshopName}</span>
                                  </span>
                                  <span className="font-mono text-xs font-bold text-[#046A38] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                                    PIN: {workshopPin}
                                  </span>
                                </div>
                                <div className="rounded-lg bg-gradient-to-r from-[#044729] via-[#066A3E] to-[#044729] px-3 py-1.5 text-white flex flex-wrap items-center justify-center gap-1.5 text-[0.6875rem] sm:text-xs font-black tracking-[0.08em] uppercase">
                                  <MapPin className="h-3.5 w-3.5 text-white shrink-0" />
                                  <span>BAHARDALTITIA</span>
                                  <span className="text-amber-300">||</span>
                                  <span>KESHRAMBHA</span>
                                  <span className="text-amber-300">||</span>
                                  <span>DANTAN</span>
                                  <span className="text-amber-300">||</span>
                                  <span>PASCHIM MEDINIPUR</span>
                                </div>
                                <p className="text-xs sm:text-sm font-medium text-slate-700 leading-relaxed">
                                  {workshopAddress}
                                </p>
                                <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                                  <span className="inline-flex items-center gap-1 font-semibold">
                                    <Clock className="h-3.5 w-3.5 text-[#08223F]" />
                                    <span>{t.hoursLabel}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1 font-semibold">
                                    <Mail className="h-3.5 w-3.5 text-[#08223F]" />
                                    <span>{businessInfo.email}</span>
                                  </span>
                                  <a
                                    href={businessInfo.googleMapsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-bold text-[#00509E] hover:underline"
                                  >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    <span>Open in Google Maps</span>
                                  </a>
                                </div>
                              </div>
                            </div>

                            {/* Right Scannable QR Box */}
                            <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl border-2 border-[#08223F] bg-white p-4 shadow-md">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={qrImageUrl}
                                alt="Sohan Pipelines Scannable QR Code"
                                width={168}
                                height={168}
                                loading="lazy"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-40 w-40 rounded-lg object-contain"
                              />
                              <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#08223F]">
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                <span>
                                  {qrTarget === 'whatsapp'
                                    ? 'Scan for WhatsApp Desk'
                                    : 'Scan for Online Booking'}
                                </span>
                              </span>
                            </div>
                          </div>
                        </motion.div>
                      ) : (
                        /* ====================================================== */
                        /* 3. ORIGINAL UPLOADED SIGNBOARD PHOTOGRAPH VIEW         */
                        /* ====================================================== */
                        <motion.div
                          key="showroom-original"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden rounded-xl border-2 border-[#D4A238] bg-white p-2 shadow-xl space-y-2"
                        >
                          <Image
                            src={ORIGINAL_BOARD_IMG}
                            alt="Sohan Pipeline's Official Showroom Signboard & Visiting Card — BAHARDALTITIA || KESHRAMBHA || DANTAN || PASCHIM MEDINIPUR"
                            width={1280}
                            height={640}
                            sizes="(max-width: 896px) 95vw, 860px"
                            quality={90}
                            referrerPolicy="no-referrer"
                            className="w-full h-auto rounded-lg object-contain"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1 text-xs text-slate-700">
                            <span className="font-semibold">
                              Original Showroom Signboard Artwork — BAHARDALTITIA || KESHRAMBHA || DANTAN || PASCHIM MEDINIPUR
                            </span>
                            <a
                              href={ORIGINAL_BOARD_IMG}
                              download="Sohan-Pipelines-Showroom-Board.jpg"
                              className="inline-flex items-center gap-1.5 font-bold text-[#08223F] hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download Original Artwork (.jpg)</span>
                            </a>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* ========================================================== */}
                  {/* ACTION BAR: SAVE CONTACT (.VCF), HD PNG, PDF & SHARE       */}
                  {/* ========================================================== */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                    <Button
                      type="button"
                      onClick={handleSaveVcf}
                      className="h-10.5 rounded-xl font-bold text-xs justify-center bg-[#08223F] hover:bg-[#0D335E] text-white"
                    >
                      <Download className="mr-1.5 h-4 w-4 text-amber-300 shrink-0" />
                      <span className="truncate">{t.saveContactBtn}</span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      disabled={downloadingPng}
                      onClick={handleSavePng}
                      className="h-10.5 rounded-xl font-bold text-xs justify-center border-slate-300 bg-white hover:bg-slate-100 text-slate-900"
                    >
                      <ImageDown className="mr-1.5 h-4 w-4 text-[#D91B24] shrink-0" />
                      <span className="truncate">
                        {downloadingPng ? 'Rendering HD Card...' : t.saveImageBtn}
                      </span>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      disabled={downloadingPdf}
                      onClick={handleSavePdf}
                      className="h-10.5 rounded-xl font-bold text-xs justify-center border-slate-300 bg-white hover:bg-slate-100 text-slate-900"
                    >
                      <FileDown className="mr-1.5 h-4 w-4 text-[#046A38] shrink-0" />
                      <span className="truncate">
                        {downloadingPdf ? 'Building PDF...' : t.savePdfBtn}
                      </span>
                    </Button>
                  </div>

                  {/* Secondary Share / Flip / WhatsApp Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        setViewMode((prev) =>
                          prev === 'front' ? 'back' : 'front'
                        )
                      }
                      className="h-9.5 rounded-xl font-bold text-xs border-slate-300 bg-white hover:bg-slate-100 text-slate-800"
                    >
                      <RotateCw className="mr-1.5 h-3.5 w-3.5 text-[#08223F] shrink-0" />
                      <span>
                        {viewMode === 'front'
                          ? 'Flip to QR & Address (Back)'
                          : 'Back to Showroom Card (Front)'}
                      </span>
                    </Button>

                    <Button
                      asChild
                      variant="outline"
                      className="h-9.5 rounded-xl font-bold text-xs border-emerald-600/40 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                    >
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          shareText
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="mr-1.5 h-3.5 w-3.5 text-emerald-700 shrink-0" />
                        <span>{t.shareWhatsappBtn}</span>
                      </a>
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleShareOrCopy}
                      className="h-9.5 rounded-xl font-bold text-xs border-slate-300 bg-white hover:bg-slate-100 text-slate-800"
                    >
                      {copied ? (
                        <>
                          <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          <span>{t.copiedBtn}</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="mr-1.5 h-3.5 w-3.5 text-[#08223F] shrink-0" />
                          <span>{t.shareCopyBtn}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}
