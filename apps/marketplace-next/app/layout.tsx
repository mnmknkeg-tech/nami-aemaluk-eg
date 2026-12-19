import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import { QueryProvider } from '@/components/QueryProvider';
import { CartProvider } from '@/lib/cart';
// سلة موقع التاجر (SiteCartProvider) مبتتركبش هنا — ليها layout خاص
// app/site/[slug]/layout.tsx بالـ slug الصريح، عشان تنفصل تمامًا عن سلة
// الماركت وتشتغل صح على الدومينات الفرعية/المخصّصة.
import { WishlistProvider } from '@/lib/wishlist';
import { AppChrome } from '@/components/AppChrome';
import { AuthSessionKeeper } from '@/components/AuthSessionKeeper';
import { PageViewTracker } from '@/components/PageViewTracker';
import { PwaInstallPrompt } from '@/components/PwaInstallPrompt';
import { siteConfig } from '@/lib/config';
import ConsentBanner from '@ray-eg/shared/components/common/ConsentBanner';
import BreachNotice from '@ray-eg/shared/components/common/BreachNotice';
import { backendOrigin } from '@/lib/api';

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  // العنوان العربي أولًا — ده الاسم اللي جوجل والمشاركات المفروض يعرضوه
  title: {
    default: `${siteConfig.nameArabic} — المنصة الأولى للتجارة الذكية في مصر`,
    template: `%s | ${siteConfig.nameArabic}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  authors: [{ name: siteConfig.nameArabic }],
  creator: siteConfig.nameArabic,
  openGraph: {
    type: 'website',
    locale: 'ar_EG',
    url: siteConfig.url,
    siteName: siteConfig.nameArabic,
    title: `${siteConfig.nameArabic} — المنصة الأولى للتجارة الذكية في مصر`,
    description: siteConfig.description,
    images: [{ url: siteConfig.ogImage, width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${siteConfig.nameArabic} — المنصة الأولى للتجارة الذكية في مصر`,
    description: siteConfig.description,
    images: [siteConfig.ogImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: siteConfig.themeColor,
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <link rel="preload" href="/fonts/fonts.css" as="style" />
        <link rel="stylesheet" href="/fonts/fonts.css" />
        <link rel="dns-prefetch" href="https://tile.openstreetmap.org" />
        <link rel="dns-prefetch" href={backendOrigin()} />
        {/* PWA service worker — production only. In dev its caches keep serving
            stale pages/CSS and break hot reload. updateViaCache:'none' makes the
            browser re-fetch sw.js from the network on every navigation instead of
            trusting its HTTP cache (default up-to-24h window), so a newly deployed
            worker is detected immediately and its activate handler purges old caches
            right away instead of serving stale pages for up to a day. */}
        {process.env.NODE_ENV === 'production' && (
          <script
            dangerouslySetInnerHTML={{
              __html: `
                if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
                  window.addEventListener('load', function () {
                    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(function (err) {
                      console.warn('SW registration failed:', err);
                    });
                  });
                }
              `,
            }}
          />
        )}
      </head>
      <body suppressHydrationWarning>
        <QueryProvider>
          <AuthSessionKeeper />
          <AppProvider>
            <CartProvider>
              <WishlistProvider>
                <PageViewTracker />
                <BreachNotice />
                <AppChrome>{children}</AppChrome>
                <PwaInstallPrompt />
                <ConsentBanner />
              </WishlistProvider>
            </CartProvider>
          </AppProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
