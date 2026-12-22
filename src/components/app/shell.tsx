'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Dumbbell, FileText, BarChart3, Menu, X, Search, ChevronRight, BookOpen, Trophy, LogOut, Layers, RefreshCw, Bookmark, Users, Landmark, User, ScrollText, Hammer, Info, Home, Megaphone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GridBackdrop } from './grid-backdrop';
import { WelcomeBanner } from './welcome-banner';
import { OfflineIndicator } from './offline-indicator';
import { GlobalSearch } from './global-search';
import { SplashPlayer } from './splash-player';
import { AuthPrompt } from './auth-prompt';

import { useSearchStore } from '@/store/search';
import Dock from '@/components/react-bits/Dock';
import FlowingMenu from '@/components/react-bits/FlowingMenu';

// S34 — نشان «وکیلای»: الماسِ نارنجی + قلم‌پر (فایل خود مالک — pen-logo-compact)
function VakilayMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 640 640" className={cn('shrink-0', className)} aria-hidden>
      <path fill="#ff823f" d="M297 30q29-23 58 0l259 259q26 30 0 60L356 607q-30 25-60 0L39 350q-26-29 0-60Z" />
      <path d="M320 130q7-5 15 1l251 246-197 197-14-151-10-33-5-80-40-160Zm-49 293h9l-17 151-8-8Z" />
      <g fill="#ff823f" stroke="#000" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9">
        <path d="M326 132q-24 82-89 176 31 34 39 85h100q9-47 42-84-64-79-92-177" />
        <path
          fill="none"
          d="M326 136v138m-88 35q18 18 31 10 12-7 4-22m143 12q-21 16-32 7-10-8-2-20m-4 40q-11 19-15 42m2 59 12 132"
        />
        <circle cx="326" cy="294" r="20" />
        <rect width="132" height="30" x="260" y="393" rx="15" />
      </g>
    </svg>
  );
}

type NavItem = {
  id: string;
  label: string;
  desc?: string;
  icon: React.ElementType;
  primary?: boolean;
  section: 'main' | 'study' | 'compete' | 'profile';
};

// Vakilo 5-tab bottom nav
const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'خانه', icon: Home, primary: true, section: 'main', desc: 'صفحه اصلی و خلاصه پیشرفت' },
  { id: 'subjects', label: 'مباحث درسی', icon: BookOpen, primary: true, section: 'study', desc: 'درس‌ها و جزوه‌های آزمون وکالت' },
  { id: 'practice', label: 'تمرین', icon: Dumbbell, primary: true, section: 'study', desc: 'فلش‌کارت، درست‌وغلط، چهارگزینه‌ای و جا خالی' },
  { id: 'exam-config', label: 'آزمون', icon: FileText, primary: true, section: 'study', desc: 'آزمون جامع و سال‌های قبل' },
  { id: 'study-plan', label: 'تحلیل', icon: BarChart3, primary: true, section: 'study', desc: 'برنامه‌ریزی هوشمند و آمار تو' },
  // Secondary (drawer only) — ابزارهای یادگیری
  { id: 'announcements', label: 'اطلاع‌رسانی آزمون‌ها', icon: Megaphone, section: 'main', desc: 'زمان آزمون، سرفصل‌ها و اطلاعیه‌ها' },
  // ابزارهای منتقل‌شده از بخش تمرین و مباحث درسی
  { id: 'flashcards', label: 'فلش‌کارت‌های من', icon: Layers, section: 'study', desc: 'ساخت و مرور فلش‌کارت‌های خودت' },
  { id: 'review', label: 'مرور فاصله‌دار', icon: RefreshCw, section: 'study', desc: 'مرور هوشمند سوالات اشتباه' },
  { id: 'bookmarks', label: 'سوالات نشان‌شده', icon: Bookmark, section: 'study', desc: 'سوالاتی که برای بعد ذخیره کردی' },
  { id: 'legal-library', label: 'قوانین', icon: Landmark, section: 'study', desc: 'متن کامل مواد قانونی' },
  // Secondary — پیشرفت
  // Secondary — حساب کاربری
  { id: 'profile', label: 'پروفایل', icon: User, section: 'profile', desc: 'اطلاعات حساب و تنظیمات' },
  { id: 'builder', label: 'حالت سازنده', icon: Hammer, section: 'profile', desc: 'ساخت سوال و درس‌نامه جدید' },
  { id: 'about', label: 'درباره ما', icon: Info, section: 'profile', desc: 'درباره وکیلای و تماس با ما' },
];

const SECTION_LABELS: Record<string, string> = {
  main: 'اصلی',
  study: 'ابزارهای یادگیری',
  compete: 'پیشرفت',   /* S34 — مسابقه/لیگ/رتبه‌بندی حذف شدند؛ فقط دستاورد و فعالیت ماند */
  profile: 'حساب کاربری' };

export function AppShell({ children }: { children: React.ReactNode }) {
  const view = useNav((s) => s.view);
  const setView = useNav((s) => s.setView);
  const goBack = useNav((s) => s.goBack);
  const history = useNav((s) => s.history);
  const setSearchOpen = useSearchStore((s) => s.setOpen);
  const reduceMotion = useReducedMotion();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [splashDismissed, setSplashDismissed] = useState(false);

  // Stable callback so SplashPlayer's useEffect doesn't re-run on every render.
  const handleSplashSkip = useCallback(() => setSplashDismissed(true), []);

  /* S34 — مَسکاتِ ترازو از هدر حذف شد؛ در نتیجه واکشیِ XP هم لازم نیست.
     اگر بعداً خواستی نشان/امتیاز را برگردانی، از history گیت اینجا را ببین. */

  // Dark-only: override a previously saved light preference.
  useEffect(() => {
    document.documentElement.classList.remove('light');
    document.documentElement.classList.add('dark');
    try { localStorage.setItem('vakilo-theme', 'dark'); } catch {}
  }, []);

  // v28 — قفل اسکرول پس‌زمینه هنگام باز بودن دراور + بستن با ESC
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    // v31 — توقف کامل Lenis هنگام باز بودن دراور: scrollTo داخلی Lenis از قفل
    // overflow:hidden عبور می‌کرد و چرخ روی بک‌دراپ پس‌زمینه را جابه‌جا می‌کرد
    (window as Window & { __lenis?: { stop: () => void } | null }).__lenis?.stop();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawerOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => {
      html.style.overflow = prev;
      (window as Window & { __lenis?: { start: () => void } | null }).__lenis?.start();
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const activeView = view.name;
  const transitionKey = view.name === 'lesson' ? `${view.name}:${view.topicId}` : view.name === 'subject' ? `${view.name}:${view.slug}` : view.name === 'profile' ? `profile:${view.section || 'overview'}` : view.name;
  const showBack = view.name !== 'dashboard' && (
    view.name === 'subject' || view.name === 'lesson' || view.name === 'quiz-result' || (view.name === 'profile' && !!view.section && view.section !== 'overview')
  );

  const sections = ['main', 'study', 'profile'] as const;
  const grouped = sections.map((section) => ({
    section,
    items: NAV_ITEMS.filter((i) => i.section === section && !i.primary) }));

  return (
    <div className="min-h-screen flex flex-col bg-transparent relative">
      <GridBackdrop />
      {/* ============================================================
          S34 — نوار بالا طبق عکس مالک:
            چپ : ☰ و 🔍
            وسط : پیلِ شیشه‌ای با ۵ تب (خانه / مباحث درسی / تمرین / آزمون / تحلیل)
            راست: نشان «وکیلای» + کلمهٔ «وکیلای» (بدون زیرنویس)
          هاور: فقط کمی سفیدتر — هیچ نارنجی‌ای در هاور نیست.
          ============================================================ */}
      <header className="app-shell-header sticky top-0 z-40 px-3 sm:px-4 lg:px-6 pt-3 pb-2">
        <div className="max-w-[1400px] mx-auto">
          <div
            className="relative flex items-center justify-between gap-2 h-14 sm:h-16 px-2 sm:px-3 rounded-full border"
            style={{
              background: 'rgba(20, 20, 22, 0.82)',
              borderColor: 'rgba(255, 255, 255, 0.06)',
              backdropFilter: 'blur(18px) saturate(140%)',
              WebkitBackdropFilter: 'blur(18px) saturate(140%)',
              boxShadow: '0 8px 32px -12px rgba(0,0,0,0.8)' }}
          >
            {/* ---------- راستِ تصویری: نشان + نام برند (اولین عنصر DOM) ---------- */}
            <button
              onClick={() => setView({ name: 'profile' })}
              className="flex items-center gap-2 sm:gap-2.5 shrink-0 rounded-full pl-1 pr-2 py-1 transition-colors hover:bg-white/[0.05]"
              title="حساب کاربری"
            >
              <VakilayMark className="w-8 h-8 sm:w-9 sm:h-9" />
              <span
                className="font-logo text-lg sm:text-xl font-bold text-[#F68656] leading-none"
                style={{ textShadow: '0 0 22px rgba(232,103,71,0.35)' }}
              >
                وکیلای
              </span>
            </button>
            {/* ---------- وسط: نوار pill (دسکتاپ) ---------- */}
            <nav
              className="hidden md:flex items-center gap-0.5 p-1 rounded-full shrink-0"
              style={{ background: 'rgba(26, 26, 28, 0.9)' }}
              aria-label="ناوبری اصلی"
            >
              {NAV_ITEMS.filter((i) => i.primary).map((item) => {
                const isActive = activeView === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => setView({ name: item.id } as never)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'relative isolate flex items-center gap-1.5 px-3 lg:px-4 h-9 rounded-full text-[11px] lg:text-xs font-semibold',
                      'transition-colors duration-150 shrink-0 whitespace-nowrap',
                      isActive ? 'text-white' : 'text-white/55 hover:text-white hover:bg-white/[0.07]',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="main-nav-active-pill"
                        initial={false}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full pointer-events-none"
                        style={{ background: 'var(--accent-strong, #E86747)', boxShadow: '0 4px 14px -4px rgba(232, 103, 71, 0.45)' }}
                        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 30, mass: 0.8 }}
                      />
                    )}
                    <Icon className="relative w-4 h-4" strokeWidth={2} />
                    <span className="relative">{item.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* ---------- چپِ تصویری: منوی همبرگری (آخرین عنصر DOM) + جستجو ---------- */}
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <button
                onClick={() => setDrawerOpen(true)}
                className={cn(
                  'p-2 rounded-full transition-colors shrink-0 text-white/70',
                  'hover:text-white hover:bg-white/[0.07]',
                )}
                aria-label="منو"
              >
                <Menu className="w-5 h-5" />
              </button>
              <button
                onClick={() => setSearchOpen(true)}
                className={cn(
                  'p-2 rounded-full transition-colors shrink-0 text-white/70',
                  'hover:text-white hover:bg-white/[0.07]',
                )}
                aria-label="جستجو"
              >
                <Search className="w-5 h-5" />
              </button>
              {showBack && history.length > 0 ? (
                <button
                  onClick={goBack}
                  className="p-2 rounded-full transition-colors shrink-0 text-white/70 hover:text-white hover:bg-white/[0.07]"
                  aria-label="بازگشت"
                >
                  <ChevronRight className="w-5 h-5 rotate-180" />
                </button>
              ) : null}
            </div>

          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
              data-lenis-prevent
              onClick={() => setDrawerOpen(false)}
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-[85%] max-w-xs sm:max-w-sm bg-card shadow-2xl flex flex-col z-50"
            >
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-[#151416] shrink-0">
                <div className="flex items-center gap-2">
                  <VakilayMark className="w-7 h-7" />
                  <p className="font-logo font-bold text-base text-[#F68656]">وکیلای</p>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-2 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
                  aria-label="بستن"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* v27 — آیتم‌های دراور با موج بنفش FlowingMenu ری‌اکت‌بیتس */}
              {/* v28 — اسکرول دراور بدون نشت به پس‌زمینه (overscroll-contain) */}
              {/* v31 — data-lenis-prevent: چرخ موس داخل دراور native می‌ماند و پس‌زمینه را با Lenis جابه‌جا نمی‌کند */}
              <nav data-lenis-prevent className="flex-1 overflow-y-auto overscroll-contain pb-2">
                {grouped.map((group) => {
                  const activeIdx = group.items.findIndex((i) => i.id === activeView);
                  return (
                    <div key={group.section}>
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider px-4 pt-3 pb-1">
                        {SECTION_LABELS[group.section]}
                      </p>
                      <FlowingMenu
                        items={group.items.map((item) => ({ text: item.label }))}
                        activeIndex={activeIdx >= 0 ? activeIdx : undefined}
                        onItemClick={(_item, index) => {
                          const item = group.items[index];
                          if (!item) return;
                          setDrawerOpen(false);
                          setView({ name: item.id } as never);
                        }}
                        textColor="var(--foreground)"
                        bgColor="transparent"
                        borderColor="var(--border)"
                        marqueeBgColor="#C14E33"
                        marqueeTextColor="#ffffff"
                        showIndex={false}
                        showArrow
                        dividers
                        align="center"
                        intro={false}
                        speed={70}
                        followCursor={0.5}
                        ariaLabel={`منو — ${SECTION_LABELS[group.section]}`}
                      />
                    </div>
                  );
                })}
              </nav>

              {/* Footer actions: theme + install app + logout */}
              <div className="px-3 py-1 border-t border-white/10 shrink-0">
                <button
                  onClick={async () => {
                    setLogoutError(null);
                    try {
                      const response = await fetch('/api/auth/logout', { method: 'POST' });
                      if (!response.ok) {
                        const payload = await response.json().catch(() => null) as { error?: string } | null;
                        setLogoutError(payload?.error ?? 'خروج از سرور تأیید نشد؛ ممکن است نشست روی دستگاه‌های دیگر فعال بماند.');
                        return;
                      }
                      setDrawerOpen(false);
                      window.location.reload();
                    } catch {
                      setLogoutError('ارتباط با سرور برقرار نشد؛ خروج از نشست سمت سرور تأیید نشده است. دوباره تلاش کن.');
                    }
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-foreground/70 hover:bg-muted transition-all"
                >
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span className="flex-1 text-right">خروج از حساب</span>
                </button>
                {logoutError && (
                  <p role="alert" className="px-3 py-2 text-xs leading-5 text-destructive">
                    {logoutError}
                  </p>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 pb-24 lg:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={transitionKey}
            className="min-h-[calc(100svh-12rem)]"
            initial={reduceMotion || activeView === 'dashboard' ? false : { opacity: 0 }}
            animate={activeView === 'dashboard' ? {} : { opacity: 1 }}
            exit={reduceMotion || activeView === 'dashboard' ? {} : { opacity: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.18, ease: 'easeOut' }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* PWA + offline + search */}
      <OfflineIndicator />
      <WelcomeBanner />
      <GlobalSearch />

      {/* Splash player (shows once per day on first visit) */}
      {!splashDismissed && (
        <SplashPlayer onSkip={handleSplashSkip} />
      )}

      {/* Username prompt replaced by full auth prompt (login / register / guest) */}
      <AuthPrompt />

      {/* Mobile bottom nav — v27: Dock ری‌اکت‌بیتس با بزرگ‌نمایی آیکون‌ها (شبیه مک) */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none"
        style={{ height: 96, paddingBottom: 'max(0px, env(safe-area-inset-bottom))' }}
      >
        <div className="pointer-events-auto h-full">
          <Dock
            position="bottom"
            theme="dark"
            items={NAV_ITEMS.filter((i) => i.primary).map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return {
                icon: <Icon className="w-[24px] h-[24px]" style={{ color: isActive ? 'var(--gold)' : undefined }} />,
                label: item.label,
                active: isActive,
                onClick: () => setView({ name: item.id } as never) };
            })}
            baseItemSize={30}
            magnification={62}
            distance={110}
            panelHeight={50}
            gap={6}
            roundness={1}
            tiles={false}
            showLabels={false}
            showIndicators
            accentColor="#E86747"
            spring={{ mass: 0.1, stiffness: 170, damping: 13 }}
          />
        </div>
      </div>

    </div>
  );
}
