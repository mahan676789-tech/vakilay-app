import type { ComponentType } from 'react';
import {
  Gavel, ScrollText, ShieldAlert, Briefcase, Landmark, BookOpen, Globe,
  Sparkles, Flame, Trophy, Star, Medal, Crown, Compass, Target, CheckCircle2,
  Zap, BookMarked, GraduationCap, Gem, Award, Brain, Clock,
} from 'lucide-react';
import { CivilProcedureIcon, CommercialIcon, CriminalIcon, CriminalProcedureIcon, ConstitutionIcon, InternationalIcon, UsulIcon } from '@/components/app/subject-art';
import { CivilFamilyIcon } from '@/components/app/requested-icons';
import { VakiloScaleIcon } from '@/components/app/vakilo-scale-icon';

/** نوع مشترک آیکون‌ها — هم‌سطح API لوسیید (className/size/strokeWidth) */
export type VakiloIcon = ComponentType<{
  className?: string;
  size?: number | string;
  strokeWidth?: number;
}>;

const ICON_MAP: Record<string, VakiloIcon> = {
  scale: VakiloScaleIcon,
  gavel: Gavel,
  'scroll-text': ScrollText,
  'shield-alert': ShieldAlert,
  briefcase: Briefcase,
  landmark: Landmark,
  'book-open': BookOpen,
  globe: Globe,
  sparkles: Sparkles,
  flame: Flame,
  trophy: Trophy,
  star: Star,
  medal: Medal,
  crown: Crown,
  compass: Compass,
  target: Target,
  'check-circle': CheckCircle2,
  zap: Zap,
  bookmark: BookMarked,
  'book-marked': BookMarked,
  'graduation-cap': GraduationCap,
  gem: Gem,
  award: Award,
  brain: Brain,
  clock: Clock,
  book: BookOpen,
};

export function getIcon(name?: string | null): VakiloIcon {
  if (!name) return Sparkles;
  return ICON_MAP[name] || Sparkles;
}

/** Preserve all existing icon mappings; only civil law gets the requested icon. */
export function getSubjectIcon(name?: string | null, slug?: string | null): VakiloIcon {
  const icons: Record<string, VakiloIcon> = { 'civil-law': CivilFamilyIcon, 'civil-procedure': CivilProcedureIcon, 'commercial-law': CommercialIcon, 'criminal-law': CriminalIcon, 'criminal-procedure': CriminalProcedureIcon, 'constitutional-law': ConstitutionIcon, 'private-international-law': InternationalIcon, 'usul-fiqh': UsulIcon };
  return (slug && icons[slug]) || getIcon(name);
}

/* ============================================================
   Single-accent discipline (v2 — الگوی Claude):
   طلایی تنها رنگ برند است؛ تنوع درسی فقط با سه تُنِ هم‌خانواده:
   gold (استاندارد) / bronze (برنز عمیق) / steel (سرمه‌ای مات برند)
   رنگ‌های معنایی (سبز/قرمز) فقط برای درستی/خطا باقی می‌مانند.
   ============================================================ */
const BRAND_GOLD = {
  bg: 'bg-[var(--gold)]',
  bgLight: 'bg-[var(--gold)]/15 dark:bg-[var(--gold)]/20',
  text: 'text-[var(--gold-dark)] dark:text-[var(--gold-light)]',
  border: 'border-[var(--gold)]/30',
  gradient: 'from-[var(--gold-light)] to-[var(--gold-dark)]',
  ring: 'ring-[var(--gold)]/30',
};

const BRAND_BRONZE = {
  bg: 'bg-[#C14E33]',
  bgLight: 'bg-[#C14E33]/15 dark:bg-[#C14E33]/25',
  text: 'text-[#C14E33] dark:text-[#E86747]',
  border: 'border-[#C14E33]/30',
  gradient: 'from-[#E86747] to-[#C14E33]',
  ring: 'ring-[#C14E33]/30',
};

const BRAND_STEEL = {
  bg: 'bg-[#52525B]',
  bgLight: 'bg-[#52525B]/15 dark:bg-[#52525B]/25',
  text: 'text-[#52525B] dark:text-[#A3A3AB]',
  border: 'border-[#52525B]/30',
  gradient: 'from-[#52525B] to-[#3F3F46]',
  ring: 'ring-[#52525B]/30',
};

const COLOR_MAP: Record<string, { bg: string; bgLight: string; text: string; border: string; gradient: string; ring: string }> = {
  emerald: BRAND_GOLD,
  rose: BRAND_BRONZE,
  amber: BRAND_GOLD,
  violet: BRAND_BRONZE,
  sky: BRAND_STEEL,
  teal: BRAND_GOLD,
  orange: BRAND_BRONZE,
  fuchsia: BRAND_STEEL,
  slate: BRAND_STEEL,
  gold: BRAND_GOLD,
};

export function getColor(name?: string | null) {
  if (!name) return COLOR_MAP.gold;
  return COLOR_MAP[name] || COLOR_MAP.gold;
}

export const DIFFICULTY_LABELS: Record<string, { label: string; class: string }> = {
  easy: { label: 'آسان', class: 'bg-[var(--gold)]/15 text-[var(--gold-dark)] dark:text-[var(--gold-light)]' },
  medium: { label: 'متوسط', class: 'bg-[var(--gold)]/20 text-[var(--gold-dark)] dark:text-[var(--gold-light)]' },
  hard: { label: 'دشوار', class: 'bg-[var(--gold-dark)]/25 text-[var(--gold-dark)] dark:text-[var(--gold-light)]' },
};

export const TIER_LABELS: Record<string, { label: string; class: string; gradient: string }> = {
  bronze: {
    label: 'برنزی',
    class: 'text-orange-700 bg-orange-100 dark:bg-orange-500/20 dark:text-orange-300',
    gradient: 'from-orange-400 via-amber-500 to-orange-600',
  },
  silver: {
    label: 'نقره‌ای',
    class: 'text-slate-700 bg-slate-200 dark:bg-slate-500/20 dark:text-slate-300',
    gradient: 'from-slate-300 via-slate-400 to-slate-500',
  },
  gold: {
    label: 'طلایی',
    class: 'text-amber-700 bg-amber-100 dark:bg-amber-500/20 dark:text-amber-300',
    gradient: 'from-amber-300 via-yellow-400 to-amber-600',
  },
  platinum: {
    label: 'پلاتینی',
    class: 'text-cyan-700 bg-cyan-100 dark:bg-cyan-500/20 dark:text-cyan-300',
    gradient: 'from-cyan-300 via-teal-400 to-emerald-500',
  },
};

export const ACTIVITY_ICONS: Record<string, VakiloIcon> = {
  quiz: Trophy,
  lesson: BookOpen,
  badge: Medal,
  streak: Flame,
  mission: Target,
  exam: Brain,
};

export function formatRelativeTime(date: Date | string): string {
  const d = new Date(date);
  const now = Date.now();
  const diff = now - d.getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'همین حالا';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} دقیقه پیش`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ساعت پیش`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day} روز پیش`;
  const week = Math.floor(day / 7);
  return `${week} هفته پیش`;
}

export function toFaDigits(n: number | string): string {
  const faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(n).replace(/\d/g, (d) => faDigits[parseInt(d, 10)]);
}
