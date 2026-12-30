import './globals.css';
import { Suspense } from 'react';
import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { ThemeProvider } from '@/components/theme-provider';
import { Toaster } from '@/components/ui/sonner';
import { MobileQuickBar } from '@/components/mobile-quick-bar';
import { SeoStructuredData } from '@/components/seo-structured-data';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { NavigationProgressBar } from '@/components/navigation-progress-bar';
import { CartProvider } from '@/lib/cart-context';
import { LanguageProvider } from '@/lib/language-context';
import { CartDrawer } from '@/components/cart-drawer';
import { AiAssistantWidget } from '@/components/ai-assistant-widget';
import { FirstVisitWaterIntro } from '@/components/first-visit-water-intro';
import { AquaticClickRipple } from '@/components/aquatic-click-ripple';
import { GoogleAnalytics } from '@/components/google-analytics';
import { MotionProvider } from '@/components/motion-provider';
import { SITE_LOGO_URL } from '@/lib/site-logo';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#090d16' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

const APP_BASE_URL =
  process.env.APP_URL || 'https://sohan-pipelines.netlify.app';

export const metadata: Metadata = {
  metadataBase: new URL(APP_BASE_URL),
  title: {
    default: "Sohan Pipeline's & Plumbing — Total Plumbing Solutions",
    template: "%s · Sohan Pipeline's & Plumbing",
  },
  description:
    'Total Plumbing Solutions in Midnapore, Dantan, and surrounding areas. Reliable pipe fitting, leak detection, bathroom fixtures, and emergency plumbing.',
  applicationName: "Sohan Pipeline's & Plumbing",
  keywords: [
    'plumber Midnapore',
    'plumber Dantan',
    'plumber Keshrambha',
    'plumbing services Kharagpur',
    'pipe fitting West Bengal',
    'drainage cleaning Midnapore',
    'bathroom sanitary fitting',
    'water tank booster pump installation',
    'concealed leak detection',
    'emergency plumber South Bengal',
    'Sohan Pipelines',
    'Sohan Plumbing Works',
    'plumbing spare parts Dantan',
    'UPVC CPVC pipe fitting Midnapore',
    'plumber Contai',
    'plumber Tamluk',
    'plumber Belda',
    'plumber Narayangarh',
    'plumber Egra',
    'plumber Jhargram',
    'plumber Ghatal',
    'Paschim Medinipur plumber',
    'Purba Medinipur plumber',
    'plumber Bahardaltitia',
    'Jaguar bath fittings dealer Dantan',
    'Prayag bath fittings dealer Midnapore',
    'Vessco Water tank dealer Paschim Medinipur',
    'Ori-Plast pipes dealer Dantan',
    'Supreme pipes authorized dealer Midnapore',
  ],
  authors: [{ name: "Sohan Pipeline's Engineering Team", url: APP_BASE_URL }],
  creator: "Sohan Pipeline's & Plumbing",
  publisher: "Sohan Pipeline's & Plumbing",
  category: 'Home & Commercial Plumbing Services',
  formatDetection: {
    telephone: true,
    email: true,
    address: true,
  },
  alternates: {
    canonical: '/',
    languages: {
      'en-IN': '/',
      'bn-IN': '/',
    },
  },
  openGraph: {
    title: "Sohan Pipeline's & Plumbing — Total Plumbing Solutions",
    description:
      'Total Plumbing Solutions in Bahardaltitia, Keshrambha, Dantan, and Paschim Medinipur. Authorized Dealer for Jaguar, Prayag, Vessco Water, Ori-Plast & Supreme.',
    url: APP_BASE_URL,
    siteName: "Sohan Pipeline's & Plumbing",
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: SITE_LOGO_URL,
        width: 1200,
        height: 630,
        alt: "Sohan Pipeline's & Plumbing Logo & Brand Mark",
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: "Sohan Pipeline's & Plumbing — Total Plumbing Solutions",
    description:
      'Total Plumbing Solutions in Bahardaltitia, Keshrambha, Dantan, and Paschim Medinipur. Authorized Dealer for Jaguar, Prayag, Vessco Water, Ori-Plast & Supreme.',
    images: [SITE_LOGO_URL],
  },
  other: {
    'geo.region': 'IN-WB',
    'geo.placename': 'Bahardaltitia, Keshrambha, Dantan, Paschim Medinipur, West Bengal',
    'geo.position': '21.9547;87.2718',
    ICBM: '21.9547, 87.2718',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: "Sohan Pipeline's",
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [
      { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  manifest: '/manifest.json',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className={jakarta.variable}>
      <head>
        <link
          rel="preconnect"
          href="https://jlfqodfdqkbunqfgffut.supabase.co"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://jlfqodfdqkbunqfgffut.supabase.co"
        />
      </head>
      <body className="font-sans antialiased min-h-[100dvh] w-full max-w-full overflow-x-clip pb-16 md:pb-0 flex flex-col bg-background text-foreground">
        <GoogleAnalytics />
        <FirstVisitWaterIntro />
        <AquaticClickRipple />
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        <SeoStructuredData />
        <ThemeProvider>
          <LanguageProvider>
            <CartProvider>
              <MotionProvider>
                <SiteHeader />
                <div className="flex-1 flex flex-col w-full min-w-0 max-w-full overflow-x-clip">
                  {children}
                </div>
                <SiteFooter />
                <MobileQuickBar />
                <CartDrawer />
                <AiAssistantWidget />
              </MotionProvider>
            </CartProvider>
          </LanguageProvider>
        </ThemeProvider>
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
