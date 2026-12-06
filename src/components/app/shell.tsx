'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import {
  Map, Dumbbell, FileText, CalendarDays, BarChart3,
  Menu, X, Search, ChevronRight, Trophy, BookOpen,
  Smartphone, LogOut, Swords, Layers, RefreshCw, Bookmark, Users,
  Landmark, User, Award, ScrollText, Hammer, Info, Home, Megaphone, Sun, Moon,
  Infinity as InfinityIcon, Shuffle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { PwaInstallPrompt } from './pwa-install-prompt';
import { WelcomeBanner } from './welcome-banner';
import { OfflineIndicator } from './offline-indicator';
import { GlobalSearch } from './global-search';
import { ScaleMascot } from './scale-mascot';
import { getEquipped, normalizeEquipped, type EquippedScale } from '@/lib/scale-unlocks';
import { SplashPlayer } from './splash-player';
import { AuthPrompt } from './auth-prompt';
import { AnimationEffectsProvider, showFloatingNumber, fireConfettiFromElement, showRipple } from './animation-effects';
import { useSearchStore } from '@/store/search';
import Dock from '@/components/react-bits/Dock';
import FlowingMenu from '@/components/react-bits/FlowingMenu';

// Vakilo brand scale-of-justice icon (replaces owl)
function VakiloLogo({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center justify-center', className)}>
      <svg viewBox="0 0 40 40" className="w-full h-full" fill="none">
        <defs>
          <linearGradient id="scaleGoldMini" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#DACEFC" />
            <stop offset="100%" stopColor="#5541AE" />
          </linearGradient>
        </defs>
        {/* Base */}
        <rect x="15" y="33" width="10" height="3" rx="1" fill="url(#scaleGoldMini)" />
        <rect x="12" y="31" width="16" height="3" rx="1" fill="url(#scaleGoldMini)" />
        {/* Column */}
        <rect x="18.5" y="8" width="3" height="24" rx="1" fill="url(#scaleGoldMini)" />
        {/* Top circle */}
        <circle cx="20" cy="7" r="2.5" fill="url(#scaleGoldMini)" />
        {/* Beam */}
        <rect x="7" y="9" width="26" height="2" rx="1" fill="url(#scaleGoldMini)" />
        {/* سرِ دو انتهای بازو */}
        <circle cx="7" cy="10" r="1.7" fill="url(#scaleGoldMini)" />
        <circle cx="33" cy="10" r="1.7" fill="url(#scaleGoldMini)" />
        {/* v20: کاسه‌های جدید — دو نخ V شکل + کاسهٔ توپر (هم‌طرح با VakiloScaleIcon) */}
        {/* Left pan */}
        <line x1="7" y1="11.5" x2="3" y2="21.5" stroke="url(#scaleGoldMini)" strokeWidth="1" strokeLinecap="round" />
        <line x1="7" y1="11.5" x2="11" y2="21.5" stroke="url(#scaleGoldMini)" strokeWidth="1" strokeLinecap="round" />
        <path d="M 2.8 21.5 Q 7 29.5 11.2 21.5 Z" fill="url(#scaleGoldMini)" />
        {/* Right pan */}
        <line x1="33" y1="11.5" x2="29" y2="21.5" stroke="url(#scaleGoldMini)" strokeWidth="1" strokeLinecap="round" />
        <line x1="33" y1="11.5" x2="37" y2="21.5" stroke="url(#scaleGoldMini)" strokeWidth="1" strokeLinecap="round" />
        <path d="M 28.8 21.5 Q 33 29.5 37.2 21.5 Z" fill="url(#scaleGoldMini)" />
      </svg>
    </div>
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
  { id: 'study-plan', label: 'برنامه و تحلیل', icon: BarChart3, primary: true, section: 'study', desc: 'برنامه‌ریزی هوشمند و آمار تو' },
  // Secondary (drawer only) — ابزارهای یادگیری
  { id: 'announcements', label: 'اطلاع‌رسانی آزمون‌ها', icon: Megaphone, section: 'main', desc: 'زمان آزمون، سرفصل‌ها و اطلاعیه‌ها' },
  // ابزارهای منتقل‌شده از بخش تمرین و مباحث درسی
  { id: 'tool-practice-search', label: 'جستجوی درس', icon: Search, section: 'study', desc: 'جستجو در درس‌نامه‌ها و سوالات' },
  { id: 'tool-practice-unlimited', label: 'تمرین نامحدود', icon: InfinityIcon, section: 'study', desc: 'سوال بی‌پایان از همه درس‌ها' },
  { id: 'tool-practice-random', label: 'تمرین تصادفی', icon: Shuffle, section: 'study', desc: '۱۰ سوال از همه درس‌ها' },
  { id: 'flashcards', label: 'فلش‌کارت‌های من', icon: Layers, section: 'study', desc: 'ساخت و مرور فلش‌کارت‌های خودت' },
  { id: 'review', label: 'مرور فاصله‌دار', icon: RefreshCw, section: 'study', desc: 'مرور هوشمند سوالات اشتباه' },
  { id: 'bookmarks', label: 'سوالات نشان‌شده', icon: Bookmark, section: 'study', desc: 'سوالاتی که برای بعد ذخیره کردی' },
  { id: 'legal-library', label: 'قوانین', icon: Landmark, section: 'study', desc: 'متن کامل مواد قانونی' },
  { id: 'user-lessons', label: 'درس‌نامه‌های کاربران', icon: Users, section: 'study', desc: 'جزوه‌های ساخته‌شده توسط بقیه' },
  // Secondary — مسابقه و پیشرفت
  { id: 'battle', label: 'رقابت زنده', icon: Swords, section: 'compete', desc: 'نبرد سوالی هم‌زمان با دوستان' },
  { id: 'league', label: 'لیگ هفتگی', icon: Trophy, section: 'compete', desc: 'رقابت هفتگی بر اساس XP' },
  { id: 'leaderboard', label: 'رتبه‌بندی', icon: Award, section: 'compete', desc: 'جایگاه تو بین همه کاربران' },
  { id: 'achievements', label: 'دستاوردها', icon: Trophy, section: 'compete', desc: 'نشان‌ها و جوایز کسب‌شده' },
  { id: 'activities', label: 'فعالیت‌ها', icon: ScrollText, section: 'compete', desc: 'تاریخچه کارهای اخیرت' },
  // Secondary — حساب کاربری
  { id: 'profile', label: 'پروفایل', icon: User, section: 'profile', desc: 'اطلاعات حساب و تنظیمات' },
  { id: 'builder', label: 'حالت سازنده', icon: Hammer, section: 'profile', desc: 'ساخت سوال و درس‌نامه جدید' },
  { id: 'about', label: 'درباره ما', icon: Info, section: 'profile', desc: 'درباره وکیلو و تماس با ما' },
];

const SECTION_LABELS: Record<string, string> = {
  main: 'اصلی',
  study: 'ابزارهای یادگیری',
  compete: 'مسابقه و پیشرفت',
  profile: 'حساب کاربری',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const view = useNav((s) => s.view);
  const setView = useNav((s) => s.setView);
  const goBack = useNav((s) => s.goBack);
  const history = useNav((s) => s.history);
  const setSearchOpen = useSearchStore((s) => s.setOpen);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [splashDismissed, setSplashDismissed] = useState(false);
  const [eq, setEq] = useState<EquippedScale | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  // Stable callback so SplashPlayer's useEffect doesn't re-run on every render.
  const handleSplashSkip = useCallback(() => setSplashDismissed(true), []);

  // Lightweight gamification state → only for the header profile mascot (equipped scale)
  const loadXp = () => {
    fetch('/api/gamification/state')
      .then(r => r.json())
      .then(d => {
        if (d && !d.error && d.user) {
          const xp = d.user.xp || 0;
          setEq(normalizeEquipped(getEquipped(), xp));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadXp();
  }, [view]);

  // Listen for refresh events from gamification (xp change → mascot tier)
  useEffect(() => {
    const handler = () => loadXp();
    window.addEventListener('vakilo:refresh-hud', handler);
    return () => window.removeEventListener('vakilo:refresh-hud', handler);
  }, []);

  // Theme state for the drawer toggle (moved from header)
  // ALSO applies the saved class on boot — بدون این، بعد از رفرش تم روشن به تاریک برمی‌گشت
  useEffect(() => {
    const saved = (typeof window !== 'undefined' && localStorage.getItem('vakilo-theme')) as 'dark' | 'light' | null;
    const next = saved || 'dark';
    setTheme(next);
    const html = document.documentElement;
    if (next === 'light') {
      html.classList.add('light');
      html.classList.remove('dark');
    } else {
      html.classList.add('dark');
      html.classList.remove('light');
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    const html = document.documentElement;
    if (next === 'light') {
      html.classList.add('light');
      html.classList.remove('dark');
    } else {
      html.classList.add('dark');
      html.classList.remove('light');
    }
    try { localStorage.setItem('vakilo-theme', next); } catch {}
  };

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
  const showBack = view.name !== 'dashboard' && (
    view.name === 'subject' || view.name === 'lesson' || view.name === 'quiz-result'
  );

  const sections = ['main', 'study', 'compete', 'profile'] as const;
  const grouped = sections.map((section) => ({
    section,
    items: NAV_ITEMS.filter((i) => i.section === section),
  }));

  return (
    <div className="min-h-screen flex flex-col bg-background bg-depth">
      {/* Top header — refined luxury */}
      <header className="sticky top-0 z-40 backdrop-blur-xl border-b border-border header-3d overflow-hidden" style={{ background: 'rgba(9, 9, 11, 0.85)' }}>
        <div className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            {showBack && history.length > 0 ? (
              <button
                onClick={goBack}
                className="p-1.5 sm:p-2 rounded-xl hover:bg-white/5 transition-colors text-foreground/70 hover:text-foreground shrink-0"
                aria-label="بازگشت"
              >
                <ChevronRight className="w-5 h-5 rotate-180" />
              </button>
            ) : null}
            <button
              onClick={() => setView({ name: 'profile' })}
              className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0 group spring-lift-sm rounded-xl"
              style={{ transformStyle: 'preserve-3d' }}
              title="پروفایل کاربر"
            >
              <div className="transition-transform group-hover:scale-110">
                <ScaleMascot
                  size={38}
                  tier={(eq?.tier as never) ?? 'wood'}
                  shape={eq?.shape}
                  effect={eq?.effect}
                  addons={eq?.addons}
                  animate={false}
                />
              </div>
              <div className="hidden sm:flex flex-col items-start leading-tight min-w-0">
                <span className="text-sm sm:text-base font-extrabold gold-shine font-logo">وکیلو</span>
                <span className="text-[10px] sm:text-[11px] text-foreground-muted truncate tracking-wide">آموزش آزمون وکالت</span>
              </div>
            </button>
          </div>

          {/* Desktop nav - primary tabs only (no overflow) */}
          <nav className="hidden lg:flex items-center gap-1 shrink-0">
            {NAV_ITEMS.filter((i) => i.primary).map((item) => {
              const isActive = activeView === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setView({ name: item.id } as never)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all btn-press shrink-0',
                    isActive
                      ? 'text-[var(--navy)] shadow-md'
                      : 'text-foreground-muted hover:text-foreground hover:bg-white/5',
                  )}
                  style={isActive ? {
                    background: 'var(--grad-gold)',
                    boxShadow: '0 4px 12px -2px rgba(183, 166, 246, 0.40), inset 0 1px 0 rgba(255,255,255,0.20)',
                  } : undefined}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Mobile: search + menu — theme toggle lives in the drawer now */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              className="p-1.5 sm:p-2 rounded-xl hover:bg-white/5 transition-colors text-foreground hover:text-[var(--gold)] shrink-0"
              aria-label="جستجو"
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-1.5 sm:p-2 rounded-xl hover:bg-white/5 transition-colors text-foreground hover:text-[var(--gold)] shrink-0"
              aria-label="منو"
            >
              <Menu className="w-5 h-5" />
            </button>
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
              <div className="flex items-center justify-between p-4 border-b border-border bg-[var(--navy-lighter)]">
                <div className="flex items-center gap-2">
                  <VakiloLogo className="w-9 h-9" />
                  <div>
                    <p className="font-logo font-bold text-sm text-[var(--gold)]">وکیلو</p>
                    <p className="text-[11px] text-muted-foreground">آموزش آزمون وکالت</p>
                  </div>
                </div>
                <button
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-muted"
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
                          // ابزارهای منتقل‌شده از تمرین — اکشن خاص به‌جای ناوبری مستقیم
                          if (item.id === 'tool-practice-search') { setSearchOpen(true); return; }
                          if (item.id === 'tool-practice-unlimited') { setView({ name: 'practice', mode: 'unlimited' } as never); return; }
                          if (item.id === 'tool-practice-random') { setView({ name: 'practice', mode: 'random' } as never); return; }
                          setView({ name: item.id } as never);
                        }}
                        textColor="var(--foreground)"
                        bgColor="transparent"
                        borderColor="var(--border)"
                        marqueeBgColor="#6C56C9"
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
              <div className="p-3 border-t border-border space-y-1.5">
                <button
                  onClick={toggleTheme}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-foreground hover:bg-muted transition-all"
                >
                  {theme === 'dark' ? <Sun className="w-5 h-5 shrink-0" /> : <Moon className="w-5 h-5 shrink-0" />}
                  <span className="flex-1 text-right">{theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}</span>
                </button>
                <button
                  onClick={() => { setDrawerOpen(false); window.location.href = '/download'; }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-all btn-press"
                  style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
                >
                  <Smartphone className="w-5 h-5 shrink-0" />
                  <span className="flex-1 text-right">نصب اپلیکیشن</span>
                </button>
                <button
                  onClick={async () => {
                    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch {}
                    setDrawerOpen(false);
                    window.location.reload();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-foreground/70 hover:bg-muted transition-all"
                >
                  <LogOut className="w-5 h-5 shrink-0" />
                  <span className="flex-1 text-right">خروج از حساب</span>
                </button>
                <p className="text-[10px] text-muted-foreground text-center pt-1">وکیلو · پلتفرم آموزش آزمون وکالت</p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-4 sm:py-6 pb-24 lg:pb-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* PWA + offline + search */}
      <PwaInstallPrompt />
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
            theme={theme}
            items={NAV_ITEMS.filter((i) => i.primary).map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return {
                icon: <Icon className="w-[24px] h-[24px]" style={{ color: isActive ? 'var(--gold)' : undefined }} />,
                label: item.label,
                active: isActive,
                onClick: () => setView({ name: item.id } as never),
              };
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
            accentColor="#B7A6F6"
            spring={{ mass: 0.1, stiffness: 170, damping: 13 }}
          />
        </div>
      </div>

      <footer className="hidden lg:block border-t border-border bg-background/50 py-4">
        <div className="max-w-7xl mx-auto px-6 text-center text-xs text-foreground-muted">
          وکیلو · پلتفرم آموزشی گیمیفیکیشن‌شده آزمون وکالت ایران · وکیلو
        </div>
      </footer>
    </div>
  );
}
