import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import "./vakilo-design-v2.css";
import "./vakilo-light-mode.css";
import "./vakilo-motion-v112.css";
import "./vakilo-visual-override.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { ClientEffectsWrapper } from "@/components/app/client-effects-wrapper";
import { SmoothScroll } from "@/components/app/smooth-scroll";
import { GlobalSoundManager } from "@/components/app/global-sound-manager";
import { CopyProtection } from "@/components/app/copy-protection";
import "@/components/app/_runner/runner.css";

// فونت مودم — هویت تایپوگرافیک کامل وکیلو (انتخاب کاربر):
// خانواده ۵ وزنی با پوشش کامل فارسی + لاتین؛ بدنه، رابط و تیترها همگی مودم.
// مقیاس حرفه‌ای وزن‌ها: بدنه ۴۰۰ / تأکید ۵۰۰-۶۰۰ / تیتر ۷۰۰-۸۰۰.
// v11: فرمت WOFF2 ساب‌ست‌شده (۶۷٪ سبک‌تر از TTF) + حذف وزن black (بی‌استفاده)
// → مجموع فونت اولیه از ~۳۲۵KB به ~۸۹KB رسید؛ LCP سریع‌تر و پرش فونت کمتر.
const modam = localFont({
  src: [
    { path: "../fonts/modam-regular.woff2", weight: "400", style: "normal" },
    { path: "../fonts/modam-medium.woff2", weight: "500", style: "normal" },
    { path: "../fonts/modam-semibold.woff2", weight: "600", style: "normal" },
    { path: "../fonts/modam-bold.woff2", weight: "700", style: "normal" },
    { path: "../fonts/modam-extrabold.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-modam",
  display: "swap",
});

export const metadata: Metadata = {
  title: "وکیلو | پلتفرم آموزش آزمون وکالت",
  description:
    "وکیلو - پلتفرم آموزشی گیمیفیکیشن‌شده برای آمادگی در آزمون وکالت ایران. بانک سوال، فلش‌کارت، شبیه‌ساز آزمون و برنامه‌ریز هوشمند.",
  keywords: [
    "وکیلو", "Vakilo", "آزمون وکالت", "حقوق", "آموزش حقوق",
    "بانک تست", "فلش‌کارت", "درس‌نامه", "آزمون وکالت ایران",
  ],
  authors: [{ name: "Vakilo" }],
  manifest: "/manifest.json",
  applicationName: "وکیلو",
  appleWebApp: {
    capable: true,
    title: "وکیلو",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  openGraph: {
    title: "وکیلو | پلتفرم آموزش آزمون وکالت",
    description: "آموزش گیمیفیکیشن‌شده برای آزمون وکالت ایران",
    type: "website",
    locale: "fa_IR",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090B",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

const swInit = `
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      // خودترمیم پس از بازیابی بکاپ: هر کش vakilo قدیمی (v13 یا vakilo-v3 بازسازی)
      // پاک و سرویس‌ورکر قدیمی unregister می‌شود؛ سپس یک ریلود خودکار
      var EXPECT = 'v31-vakilo-lenis-smooth';
      var FLAG = 'vakilo-sw-purged-v31';
      try {
        if ('caches' in window && !sessionStorage.getItem(FLAG)) {
          caches.keys().then(function (keys) {
            var stale = keys.filter(function (k) {
              return k.indexOf('vakilo') !== -1 && k.indexOf(EXPECT) === -1;
            });
            if (!stale.length) return null;
            sessionStorage.setItem(FLAG, '1');
            return Promise.all(stale.map(function (k) { return caches.delete(k); }))
              .then(function () { return navigator.serviceWorker.getRegistrations(); })
              .then(function (regs) { return Promise.all(regs.map(function (r) { return r.unregister(); })); })
              .then(function () { window.location.reload(); });
          }).catch(function () {});
        }
      } catch (e) { /* noop */ }
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then((reg) => console.log('[Vakilo PWA] SW registered:', reg.scope))
        .catch((err) => console.warn('[Vakilo PWA] SW failed:', err));
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    });
  }
`;

const themeInit = `
  (function() {
    try {
      var saved = localStorage.getItem('vakilo-theme');
      var theme = saved || 'dark';
      var html = document.documentElement;
      html.classList.remove('dark', 'light');
      html.classList.add(theme);
    } catch(e) {
      document.documentElement.classList.add('dark');
    }
  })();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: swInit }} />
      </head>
      <body
        className={`${modam.variable} font-sans antialiased bg-background text-foreground`}
      >
        <SmoothScroll>
          <ClientEffectsWrapper>
            {children}
          </ClientEffectsWrapper>
        </SmoothScroll>
        <GlobalSoundManager />
        <CopyProtection />
        {/* v28 — نویز از layout حذف شد: گِرِین حالا با CSS روی لایهٔ پس‌زمینهٔ خود صفحه (.bg-depth) است؛
            چسبیده به پس‌زمینه، با اسکرول بالا/پایین میرود و روی محتوا/کارت‌ها اورلی نیست */}
        <Toaster />
        <SonnerToaster position="top-center" richColors />
              <Script src="/vk-motion-v6.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
