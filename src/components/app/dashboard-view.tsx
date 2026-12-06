'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useNav } from '@/store/nav';
import { useFlashcardsUi } from '@/store/flashcards-ui';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Flame, Award, ChevronLeft, Brain,
  BookOpen, Target, ArrowLeft, Sparkles, Clock,
  RefreshCw, FileText, Layers, Megaphone,
  Star, BookmarkCheck, CalendarPlus, CheckCircle2,
} from 'lucide-react';
import { getIcon, getColor, ACTIVITY_ICONS, formatRelativeTime, toFaDigits } from '@/lib/icons';
import { Confetti } from './confetti';
import { ScrollReveal } from './scroll-reveal';
import CountUp from '@/components/react-bits/CountUp';
import TextType from '@/components/react-bits/TextType';
import GradualBlur from '@/components/react-bits/GradualBlur';
import Magnet from '@/components/react-bits/Magnet';
import WarmTooltip from '@/components/react-bits/WarmTooltip';
/* v30 — پکیج سوم ری‌اکت‌بیتس (انتخاب پرفورمنس‌محور): BlurText برای تیترها + SpotlightCard دسکتاپ */
import BlurText from '@/components/react-bits/BlurText';
import SpotlightCard from '@/components/react-bits/SpotlightCard';

/* v30 — تم فعلی اپ (برای SpotlightCard) — همان الگوی subjects/practice */
function useAppTheme(): 'dark' | 'light' {
  const [t, setT] = useState<'dark' | 'light'>('dark');
  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setT(el.classList.contains('light') ? 'light' : 'dark');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(el, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return t;
}

/* v30 — گیت دسکتاپ: SpotlightCard فقط روی lg+ مانت می‌شود تا موبایل هیچ لیسنر اضافه‌ای نداشته باشد */
function useIsDesktop(minWidth = 1024): boolean {
  const [is, setIs] = useState(false);
  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${minWidth}px)`);
    const onChange = () => setIs(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [minWidth]);
  return is;
}
/* v11: لود تنبل صحنهٔ سه‌بعدی جاده — three.js از بستهٔ اولیهٔ داشبورد حذف شد و
   فقط وقتی جاده به دید برسد بارگذاری می‌شود (اسکلتون جایگزین برای ضد CLS) */
const ProgressRoad3D = dynamic(
  () => import('./progress-road-3d').then((m) => m.ProgressRoad3D),
  { ssr: false, loading: () => <Skeleton className="h-60 w-full rounded-2xl" /> }
);

interface DashboardData {
  user: {
    id: string;
    name: string;
    avatar?: string | null;
    xp: number;
    level: number;
    streak: number;
    coins: number;
    accuracy: number;
    totalQuizzes: number;
    totalCorrect: number;
    totalQuestions: number;
    totalLessons: number;
  };
  progress: {
    currentLevelXp: number;
    nextLevelXp: number;
    levelProgress: number;
  };
  stats: {
    totalSubjects: number;
    totalTopics: number;
    readTopics: number;
    totalQuestionsAvailable: number;
    overallProgress: number;
    weeklyXpTotal: number;
    weeklyQuizzesTotal: number;
  };
  dailyChallenge: {
    id: string;
    title: string;
    description: string;
    xpReward: number;
    coinReward: number;
  } | null;
  recentActivities: Array<{
    id: string;
    type: string;
    title: string;
    detail?: string | null;
    xp: number;
    createdAt: string;
  }>;
  subjects: Array<{
    id: string;
    slug: string;
    title: string;
    description: string;
    icon: string;
    color: string;
    totalTopics: number;
    readTopics: number;
    totalQuestions: number;
    progress: number;
    nextTopic: { id: string; title: string } | null;
  }>;
  missions: Array<{
    id: string;
    slug: string;
    title: string;
    description: string;
    icon: string;
    color: string;
    target: number;
    xpReward: number;
    coinReward: number;
    progress: number;
    completed: boolean;
    claimedAt: string | null;
  }>;
  badges: {
    earned: any[];
    available: any[];
    totalEarned: number;
    totalBadges: number;
  };
  planToday?: {
    hasPlan: boolean;
    goalInfo?: {
      goalDate: string | null;
      daysLeft: number | null;
      dailyMinutes: number | null;
    } | null;
    todayItems: Array<{
      id: string;
      hour: number;
      activityType: string;
      isCompleted: boolean;
      subject: { id: string; title: string; slug: string; color: string; icon: string } | null;
      title?: string | null;
      detail?: string | null;
      xpReward?: number;
      targetCount?: number;
      doneCount?: number;
      priority?: number;
    }>;
  };
  mistakes?: {
    total: number;
    topSubject: { title: string; slug: string; count: number } | null;
  };
  flashcardsDue?: number;
}

export function DashboardView() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [claimingMission, setClaimingMission] = useState<string | null>(null);

  const loadData = () => {
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    fetch('/api/dashboard')
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const claimMission = async (missionId: string) => {
    setClaimingMission(missionId);
    try {
      const r = await fetch('/api/missions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ missionId }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');
      setConfettiTrigger((c) => c + 1);
      loadData();
    } catch (e: any) {
    } finally {
      setClaimingMission(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-20 rounded-2xl" />
      </div>
    );
  }

  const u = data.user;
  const completedMissions = data.missions.filter((m) => m.completed && !m.claimedAt).length;

  // ============================================================
  // موتور اولویت — اولویت اول از برنامه امروز، بقیه پیشنهادی
  // ============================================================
  const planItems = (data.planToday?.todayItems || []).filter((i) => !i.isCompleted);
  const heroPlanItem = planItems[0] || null; // اولویت اول = اولین آیتم ناتمام برنامه امروز
  const heroSubject = heroPlanItem?.subject
    ? (data.subjects.find((s) => s.id === heroPlanItem!.subject!.id) || null)
    : (data.subjects.find((s) => s.progress < 100) || data.subjects[0] || null);
  const heroActivity: string = heroPlanItem?.activityType || 'lesson';
  const nextTopic = heroSubject?.nextTopic || null;

  // v20 — نوار پیشرفت طلایی داخل خود دکمه ادغام شد (درخواست کاربر): هرچه درصد بیشتر، دکمه طلایی‌تر

  const goHero = () => {
    if (!heroSubject) return;
    switch (heroActivity) {
      case 'quiz':
        setView({ name: 'subject', slug: heroSubject.slug });
        break;
      case 'flashcard':
        useFlashcardsUi.getState().setInitialTab('review');
        setView({ name: 'flashcards' });
        break;
      case 'review':
        setView({ name: 'review' });
        break;
      case 'exam':
        setView({ name: 'exam-config' });
        break;
      default:
        // پرش مستقیم به همون مبحث طبق برنامه — نه صفحه درس، خود درس‌نامه
        if (nextTopic) setView({ name: 'lesson', topicId: nextTopic.id });
        else setView({ name: 'subject', slug: heroSubject.slug });
    }
  };

  // ماموریت‌های امروز — شروع مستقیم هر فعالیت برنامه
  const ACTIVITY_META: Record<string, { icon: React.ElementType; label: string }> = {
    lesson: { icon: BookOpen, label: 'مبحث جدید' },
    quiz: { icon: Target, label: 'تست زنی' },
    flashcard: { icon: Layers, label: 'فلش‌کارت' },
    review: { icon: RefreshCw, label: 'مرور' },
    exam: { icon: Brain, label: 'آزمون' },
  };
  const MISSION_ORD = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم'];

  const goPlanItem = (item: { activityType: string; subject: { id: string; slug?: string } | null }) => {
    const subj = item.subject ? data.subjects.find((s) => s.id === item.subject!.id) : null;
    switch (item.activityType) {
      case 'quiz':
        if (subj) setView({ name: 'subject', slug: subj.slug });
        else setView({ name: 'subjects' });
        break;
      case 'flashcard':
        useFlashcardsUi.getState().setInitialTab('review');
        if (subj) useFlashcardsUi.getState().setSubjectFilter({ id: subj.id, title: subj.title });
        setView({ name: 'flashcards' });
        break;
      case 'review':
        setView({ name: 'review' });
        break;
      case 'exam':
        setView({ name: 'exam-config' });
        break;
      default:
        if (subj?.nextTopic) setView({ name: 'lesson', topicId: subj.nextTopic.id });
        else if (subj) setView({ name: 'subject', slug: subj.slug });
        else setView({ name: 'subjects' });
    }
  };

  const heroMeta = (() => {
    const t = heroSubject?.totalQuestions ?? 0;
    switch (heroActivity) {
      case 'quiz':
        return { icon: FileText, badge: 'اولویت اول امروز', cta: 'شروع تست', line: `${toFaDigits(t)} سوال آماده تمرین` };
      case 'flashcard':
        return { icon: Layers, badge: 'اولویت اول امروز', cta: 'مرور کارت‌ها', line: 'فلش‌کارت‌های این درس' };
      case 'review':
        return { icon: RefreshCw, badge: 'اولویت اول امروز', cta: 'شروع مرور', line: null as string | null };
      case 'exam':
        return { icon: Brain, badge: 'اولویت اول امروز', cta: 'شروع آزمون', line: null as string | null };
      default:
        return {
          icon: BookOpen,
          badge: 'ادامه یادگیری',
          cta: 'ادامه بده',
          line: nextTopic ? `مبحث بعدی: ${nextTopic.title}` : null as string | null,
        };
    }
  })();

  // ============================================================
  // مطالعه پیشنهادی — اولویت‌های دوم و سوم برنامه + پیشنهادهای هوشمند
  // ============================================================
  interface Suggestion {
    key: string;
    icon: React.ElementType;
    title: string;
    desc: string;
    badge: string;
    onClick: () => void;
  }
  const ORD = ['دوم', 'سوم', 'چهارم'];
  const suggestions: Suggestion[] = [];
  const restPlanItems = planItems.filter((i) => i.id !== heroPlanItem?.id).slice(0, 3);
  restPlanItems.forEach((item, idx) => {
    const s = item.subject;
    const badge = `اولویت ${ORD[idx] || 'بعدی'}`;
    switch (item.activityType) {
      case 'lesson': {
        if (!s) return;
        const subj = data.subjects.find((x) => x.id === s.id);
        suggestions.push({
          key: item.id, icon: BookOpen, badge,
          title: `درس‌نامه ${s.title}`,
          desc: subj?.nextTopic ? `مبحث بعدی: ${subj.nextTopic.title}` : 'ادامه مسیر مطالعه',
          onClick: () => {
            if (subj?.nextTopic) setView({ name: 'lesson', topicId: subj.nextTopic.id });
            else setView({ name: 'subject', slug: s.slug });
          },
        });
        break;
      }
      case 'quiz': {
        if (!s) return;
        const subj = data.subjects.find((x) => x.id === s.id);
        suggestions.push({
          key: item.id, icon: FileText, badge,
          title: `تست زنی ${s.title}`,
          desc: subj ? `${toFaDigits(subj.totalQuestions)} سوال آماده تمرین` : 'تمرین سوالات این درس',
          onClick: () => setView({ name: 'subject', slug: s.slug }),
        });
        break;
      }
      case 'flashcard': {
        suggestions.push({
          key: item.id, icon: Layers, badge,
          title: s ? `مرور فلش‌کارت ${s.title}` : 'مرور فلش‌کارت‌ها',
          desc: 'کارت‌های آماده مرور',
          onClick: () => { useFlashcardsUi.getState().setInitialTab('review'); setView({ name: 'flashcards' }); },
        });
        break;
      }
      case 'review':
        suggestions.push({
          key: item.id, icon: RefreshCw, badge,
          title: 'مرور فاصله‌دار',
          desc: 'سوالاتی که باید دوباره ببینی',
          onClick: () => setView({ name: 'review' }),
        });
        break;
      case 'exam':
        suggestions.push({
          key: item.id, icon: Brain, badge,
          title: 'آزمون شبیه‌ساز',
          desc: 'آزمون جامع واقعی',
          onClick: () => setView({ name: 'exam-config' }),
        });
        break;
    }
  });

  // پرکننده‌های هوشمند (وقتی برنامه کم است) — بر اساس سابقه و اطلاعات کاربر
  const hasReviewInPlan = restPlanItems.some((i) => i.activityType === 'review');
  const hasFlashInPlan = restPlanItems.some((i) => i.activityType === 'flashcard');
  if (suggestions.length < 2) {
    if (!hasReviewInPlan && data.mistakes && data.mistakes.total > 0) {
      suggestions.push({
        key: 'fb-mistakes', icon: RefreshCw,
        badge: `اولویت ${ORD[suggestions.length] || 'بعدی'}`,
        title: 'مرور اشتباهات',
        desc: `${toFaDigits(data.mistakes.total)} سوال اشتباه${data.mistakes.topSubject ? ` — عمدتاً ${data.mistakes.topSubject.title}` : ''}`,
        onClick: () => setView({ name: 'review' }),
      });
    }
    if (!hasFlashInPlan && data.flashcardsDue && data.flashcardsDue > 0) {
      suggestions.push({
        key: 'fb-flash', icon: Layers,
        badge: `اولویت ${ORD[suggestions.length] || 'بعدی'}`,
        title: 'مرور فلش‌کارت‌ها',
        desc: `${toFaDigits(data.flashcardsDue)} کارت آماده مرور`,
        onClick: () => { useFlashcardsUi.getState().setInitialTab('review'); setView({ name: 'flashcards' }); },
      });
    }
  }
  if (suggestions.length < 2) {
    const quizSubj =
      [...data.subjects].filter((s) => s.progress < 100).sort((a, b) => b.totalQuestions - a.totalQuestions)[0] ||
      [...data.subjects].sort((a, b) => b.totalQuestions - a.totalQuestions)[0];
    if (quizSubj) {
      suggestions.push({
        key: 'fb-quiz', icon: Target,
        badge: `اولویت ${ORD[suggestions.length] || 'بعدی'}`,
        title: `تست زنی ${quizSubj.title}`,
        desc: `${toFaDigits(quizSubj.totalQuestions)} سوال از ${toFaDigits(quizSubj.totalTopics)} مبحث`,
        onClick: () => setView({ name: 'subject', slug: quizSubj.slug }),
      });
    }
  }
  const finalSuggestions = suggestions.slice(0, 3);

  return (
    <div className="space-y-6 sm:space-y-7">
      <Confetti trigger={confettiTrigger} />

      {/* === بخش ۱: سلام + اطلاع‌رسانی آزمون‌ها رو‌به‌روی سلام (سمت چپ) === */}
      <ScrollReveal type="fade">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight min-w-0">
          سلام، {u.name}
        </h1>
        <MiniNewsStrip />
      </div>
      </ScrollReveal>

      {/* === بخش ۲: ادامه یادگیری — اولویت اول برنامه؛ پرش مستقیم به مبحث؛ طلایی‌تر با پیشرفت بیشتر === */}
      <ScrollReveal type="up" delay={80}>
      <Card
        className="subject-hero relative overflow-hidden border-0"
        /* v16: سایهٔ خنثی — بدون ته‌رنگ طلایی/گلو (درخواست کاربر) */
        style={{ boxShadow: '0 2px 6px rgba(0, 0, 0, 0.25)' }}
      >
        {/* v17: پس‌زمینهٔ کوه شبیه تصویر مرجع — عکس کوه + پردهٔ سرمه‌ای برای خوانایی متن */}
        <div className="absolute inset-0" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/hero-mountains.jpg"
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: 'center 58%', filter: 'sepia(0.5) hue-rotate(200deg) saturate(1.25) brightness(0.82)' }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(15,18,36,0.92) 0%, rgba(16, 16, 19,0.68) 48%, rgba(15,18,36,0.40) 100%)',
            }}
          />
          {/* پردهٔ بنفش هماهنگ با پالت v24 — طلاییِ عکس را خنثی می‌کند */}
          <div
            className="absolute inset-0"
            style={{ background: 'linear-gradient(180deg, rgba(108,86,201,0.16) 0%, rgba(78,60,158,0.10) 100%)' }}
          />
        </div>
        <div className="absolute inset-0 opacity-20 bg-pattern" />
        <CardContent className="relative z-10 p-5 sm:p-6">
          {heroSubject ? (
            <>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold mb-3"
                style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
              >
                <heroMeta.icon className="w-3.5 h-3.5" />
                {heroMeta.badge}
              </span>
              {/* v30 — تیتر در ادامهٔ یادگیری با BlurText (بلور-به-واضح واژه‌به‌واژه، یک‌بار در ورود به دید) */}
              <BlurText
                as="h2"
                text={heroSubject.title}
                className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-snug mb-1"
                blur={7}
                distance={28}
                delay={130}
              />
              {heroMeta.line ? (
                <p className="flex items-center gap-1.5 text-[var(--gold-light)] text-xs font-bold mb-4">
                  <BookmarkCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{heroMeta.line}</span>
                </p>
              ) : (
                <p className="text-white/70 text-sm mb-4 tabular-nums">
                  {toFaDigits(heroSubject.readTopics)} مبحث از {toFaDigits(heroSubject.totalTopics)} مبحث
                </p>
              )}
              {/* v20: نوار درصد حذف و داخل دکمه ادغام شد — پرشدن طلایی متناسب با درصد */}
              {/* v27 — Magnet ری‌اکت‌بیتس: دکمهٔ اصلی به سمت موس کشیده می‌شود (فقط دسکتاپ؛ روی لمس بی‌اثر) */}
              <Magnet magnetStrength={5} padding={70} style={{ display: 'block', width: '100%' }}>
              <Button
                onClick={goHero}
                className="relative w-full h-12 rounded-full transition-all btn-press text-base font-extrabold overflow-hidden"
                style={{
                  background: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  border: '1px solid #46705B',
                }}
                aria-label={`${heroMeta.cta} — پیشرفت ${toFaDigits(heroSubject.progress)}٪`}
              >
                {/* لایهٔ پرشدن طلایی (راست → چپ، هم‌جهت با نوار قبلی) */}
                <span
                  aria-hidden
                  className="absolute inset-y-0 right-0 transition-all duration-1000"
                  style={{ width: `${Math.max(3, heroSubject.progress)}%`, background: 'var(--grad-xp)' }}
                />
                {/* پردهٔ خوانایی متن روی هر دو ناحیهٔ طلایی/خنثی */}
                <span
                  aria-hidden
                  className="absolute inset-0"
                  style={{ background: 'linear-gradient(180deg, rgba(9, 9, 11,0.20) 0%, rgba(9, 9, 11,0.36) 100%)' }}
                />
                <span
                  className="relative z-10 flex items-center justify-center gap-1.5"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,0.55)' }}
                >
                  {heroMeta.cta}
                  <ArrowLeft className="w-4 h-4" />
                </span>
                <span
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 text-sm font-extrabold tabular-nums"
                  style={{ textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}
                >
                  {toFaDigits(heroSubject.progress)}٪
                </span>
              </Button>
              </Magnet>
            </>
          ) : (
            <>
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold mb-3"
                style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
              >
                <Award className="w-3.5 h-3.5" />
                تبریک!
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-snug mb-4">
                همه مباحث را خواندی
              </h2>
              <Button
                onClick={() => setView({ name: 'subjects' })}
                className="w-full h-12 rounded-full transition-all btn-press text-base font-extrabold"
                style={{ background: 'var(--grad-gold)', color: 'var(--navy)', border: '1px solid var(--gold-dark)' }}
              >
                مرور مباحث
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      </ScrollReveal>

      {/* === بخش ۳: فقط سه بخش کارنامه — روز پیاپی / دقت / امتیاز (بازگشت به حالت قبل) === */}
      <ScrollReveal type="up" delay={100}>
        <div className="grid grid-cols-3 gap-2">
          <StatTile icon={Flame} label="روز پیاپی" value={u.streak} tip="روزهای متوالی مطالعه — اگر حتی یک روز مطالعه نکنی می‌شکند!" />
          <StatTile icon={Target} label="میزان دقت" value={u.accuracy} suffix="٪" tip="درصد پاسخ‌های درست تو در تمرین‌ها و آزمون‌ها" />
          <StatTile icon={Star} label="امتیاز" value={u.xp} tip="XP — از تمرین، درس‌نامه، فلش‌کارت و آزمون کسب می‌شود" />
        </div>
      </ScrollReveal>

      {/* === بخش ۳.۶: نکتهٔ روز — v27: افکت تایپ‌شدن TextType ری‌اکت‌بیتس === */}
      <ScrollReveal type="up" delay={130}>
        <DailyTipCard />
      </ScrollReveal>

      {/* === بخش ۳.۵: جاده سه‌بعدی پیشرفت — v16: بدون دکمه/آیکون دستاوردها و بدون چیپ امتیاز (درخواست کاربر) === */}
      <ScrollReveal type="up" delay={150}>
        <ProgressRoad3D
          user={{
            xp: u.xp,
            level: u.level,
            streak: u.streak,
            totalQuizzes: u.totalQuizzes,
          }}
        />
      </ScrollReveal>

      {/* === بخش ۵: ماموریت‌های آماده دریافت === */}
      {completedMissions > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold px-1 flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            آماده دریافت
            <Badge className="bg-[var(--gold)] text-[var(--navy)] text-[10px]">{toFaDigits(completedMissions)}</Badge>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {data.missions.filter((m) => m.completed && !m.claimedAt).map((m) => {
              const Icon = getIcon(m.icon);
              const color = getColor(m.color);
              return (
                <Card key={m.id} className="overflow-hidden border-[var(--gold)] pulse-ring">
                  <CardContent className="p-3 flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate">{m.title}</p>
                      <p className="text-[10px] text-muted-foreground">+{toFaDigits(m.xpReward)} امتیاز</p>
                    </div>
                    <Button size="sm" className="h-7 text-xs font-bold text-[var(--navy)] hover:opacity-90 hover:text-[var(--navy)] shrink-0"
                      style={{ background: 'var(--grad-gold)' }}
                      onClick={() => claimMission(m.id)} disabled={claimingMission === m.id}>
                      دریافت
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* === بخش ۶: مطالعه پیشنهادی — اولویت‌های دوم/سوم برنامه + پیشنهاد هوشمند (جای دسترسی سریع و دروس) === */}
      <ScrollReveal type="up" delay={300}>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--gold)]" />
            مطالعه پیشنهادی
          </h2>
          <span className="text-[10px] text-muted-foreground">بر اساس برنامه و سابقه مطالعه تو</span>
        </div>
        {finalSuggestions.length > 0 ? (
          <>
            {/* v28 — موبایل: کاروسل افقی snap + محو لبه‌ها با GradualBlur */}
            <div className="lg:hidden relative">
              <div className="flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                {finalSuggestions.map((s) => (
                  <div key={s.key} className="min-w-[272px] max-w-[272px] snap-start shrink-0">
                    <SuggestionCard
                      icon={s.icon}
                      title={s.title}
                      desc={s.desc}
                      badge={s.badge}
                      onClick={s.onClick}
                    />
                  </div>
                ))}
              </div>
              <GradualBlur position="right" target="parent" width={48} strength={1.3} layers={4} curve="bezier" zIndex={5} />
              <GradualBlur position="left" target="parent" width={48} strength={1.3} layers={4} curve="bezier" zIndex={5} />
            </div>
            {/* v28 — دسکتاپ: گرید عرض‌کامل به‌جای کاروسل موبایلی (ستون‌ها بر اساس تعداد آیتم) */}
            <div className={`hidden lg:grid grid-cols-2 gap-2.5 ${finalSuggestions.length >= 3 ? 'xl:grid-cols-3' : ''}`}>
              {finalSuggestions.map((s) => (
                <SuggestionCard
                  key={s.key}
                  icon={s.icon}
                  title={s.title}
                  desc={s.desc}
                  badge={s.badge}
                  onClick={s.onClick}
                />
              ))}
            </div>
          </>
        ) : (
          <button onClick={() => setView({ name: 'study-plan' })} className="text-right w-full block">
            <Card
              className="card-lift hover:border-[var(--border-gold)] overflow-hidden cursor-pointer"
              style={{ border: '1px solid var(--border)' }}
            >
              <CardContent className="p-4 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--navy)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
                >
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">برنامه مطالعاتی هفته را بچین</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">تا اولویت‌های هر روزت همین‌جا چیده شود</p>
                </div>
                <ChevronLeft className="w-4 h-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </button>
        )}
      </div>
      </ScrollReveal>

      {/* === بخش ۸: ماموریت‌های امروز — از برنامه هوشمند مطالعه === */}
      <ScrollReveal type="up" delay={500}>
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            ماموریت‌های امروز
          </h2>
          {(data.planToday?.todayItems?.length || 0) > 0 && (
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {toFaDigits(data.planToday!.todayItems.filter((i) => i.isCompleted).length)} / {toFaDigits(data.planToday!.todayItems.length)}
            </span>
          )}
        </div>
        {(data.planToday?.todayItems?.length || 0) > 0 ? (
          <div className="space-y-2">
            {data.planToday!.todayItems.slice(0, 5).map((item, idx) => {
              const meta = ACTIVITY_META[item.activityType] || ACTIVITY_META.lesson;
              const Icon = meta.icon;
              const subj = item.subject ? data.subjects.find((s) => s.id === item.subject!.id) : null;
              return (
                <button key={item.id} onClick={() => goPlanItem(item)} className="text-right w-full block">
                  <Card className={`overflow-hidden transition-all ${item.isCompleted ? 'opacity-55' : 'card-lift cursor-pointer hover:border-[var(--border-gold)]'}`}>
                    <CardContent className="p-3 flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={item.isCompleted
                          ? { background: 'var(--grad-gold)', color: 'var(--navy)' }
                          : { background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
                      >
                        {item.isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs font-bold truncate ${item.isCompleted ? 'line-through' : ''}`}>
                          {item.title || `${meta.label}${subj ? ` ${subj.title}` : ''}`}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {item.detail || `ماموریت ${MISSION_ORD[idx] || 'بعدی'} برنامه`}{item.hour != null ? ` · ${toFaDigits(item.hour)}:۰۰` : ''}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold text-[var(--gold)] shrink-0 tabular-nums">
                        +{toFaDigits(item.xpReward || 15)}
                      </span>
                    </CardContent>
                  </Card>
                </button>
              );
            })}
          </div>
        ) : (
          <button onClick={() => setView({ name: 'study-plan' })} className="text-right w-full block">
            <Card className="card-lift hover:border-[var(--border-gold)] overflow-hidden cursor-pointer" style={{ border: '1px solid var(--border)' }}>
              <CardContent className="p-4 flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: 'var(--navy)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
                >
                  <CalendarPlus className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm">برنامه هوشمند مطالعه‌ات را بساز</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">هدف و زمان مطالعه روزانه‌ات را بگو تا ماموریت‌های هر روز چیده شود</p>
                </div>
                <ChevronLeft className="w-4 h-4 text-muted-foreground" />
              </CardContent>
            </Card>
          </button>
        )}
      </div>
      </ScrollReveal>

      {/* === بخش ۱۰: فعالیت‌های اخیر === */}
      <ScrollReveal type="up" delay={600}>
      {data.recentActivities.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold px-1 flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              فعالیت‌های اخیر
            </h2>
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setView({ name: 'activities' })}>
              همه
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
          </div>
          <Card>
            <CardContent className="p-2">
              {data.recentActivities.slice(0, 3).map((a) => {
                const Icon = ACTIVITY_ICONS[a.type] || Sparkles;
                return (
                  <div key={a.id} className="flex items-center gap-2 sm:gap-3 px-2 py-2 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{a.title}</p>
                      <p className="text-[10px] text-muted-foreground">{formatRelativeTime(a.createdAt)}</p>
                    </div>
                    {a.xp > 0 && (
                      <span className="text-[10px] sm:text-xs font-bold text-[var(--gold)] shrink-0">
                        +{toFaDigits(a.xp)}
                      </span>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      )}
      </ScrollReveal>
    </div>
  );
}

/**
 * StatTile — یکی از سه بخش کارنامه امتیازی
 * روزهای پیاپی (شعله) / میزان دقت / امتیاز
 * v16 — ساده و مینیمال: کارت تخت با حاشیهٔ ظریف، بدون گرادیان/سایه/گلو (درخواست کاربر)
 */
/* v26: آمار با CountUp ری‌اکت‌بیتس شمرده می‌شود (رقم فارسی + جداکنندهٔ هزارگان) */
/* v27: تولتیپ فنری WarmTooltip ری‌اکت‌بیتس برای راهنمای هر آمار */
function StatTile({ icon: Icon, label, value, suffix, tip }: {
  icon: React.ElementType;
  label: string;
  value: number;
  suffix?: string;
  tip?: string;
}) {
  const tile = (
    <div
      className="rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 text-center w-full"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <Icon className="w-5 h-5" strokeWidth={2.2} style={{ color: 'var(--gold)' }} />
      <span className="font-display text-lg sm:text-xl font-extrabold tabular-nums leading-none">
        <CountUp to={value} fa separator="٬" duration={1.6} />
        {suffix && <span className="text-xs font-bold">{suffix}</span>}
      </span>
      <span className="text-[10px] font-bold text-muted-foreground leading-tight">{label}</span>
    </div>
  );
  if (!tip) return tile;
  return (
    <WarmTooltip content={tip} side="top">
      {tile}
    </WarmTooltip>
  );
}

/* v27 — نکتهٔ روز با تایپ‌شدن زندهٔ TextType ری‌اکت‌بیتس (سه نکته چرخشی، امن برای هیدریشن) */
const DAILY_TIPS = [
  'برای مرور مؤثر، هر مبحث را ۲۴ ساعت و ۷ روز بعد دوباره بخوان.',
  'تست‌زدن فعال ده‌ها برابر مؤثرتر از خواندن منفعل است.',
  'فلش‌کارت‌ها را قبل از خواب مرور کن؛ حافظه در خواب تثبیت می‌شود.',
  'هر اشتباه را ریشه‌یابی کن: بی‌دقتی، نقص دانسته یا کمبود زمان؟',
  'استریک را نشکن! حتی ۱۵ دقیقه مطالعهٔ روزانه ارزشمند است.',
  'قوانین را با مثال‌های عددی تمرین کن، نه فقط حفظ کردن.',
  'پومودورو بزن: ۲۵ دقیقه تمرکز کامل، ۵ دقیقه استراحت.',
  'سوال‌های نشان‌شده را هفته‌ای یک‌بار کامل مرور کن.',
];
function DailyTipCard() {
  const [tips, setTips] = useState<string[]>([]);
  useEffect(() => {
    const dayIdx = Math.floor(Date.now() / 86400000);
    setTips([0, 1, 2].map((i) => DAILY_TIPS[(dayIdx + i) % DAILY_TIPS.length]));
  }, []);
  if (tips.length === 0) return null;
  return (
    <div
      className="rounded-2xl p-3.5 flex items-start gap-2.5"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <span
        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
        style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
      >
        <Sparkles className="w-4 h-4" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-bold text-muted-foreground mb-0.5">نکتهٔ روز</p>
        <TextType
          text={tips}
          as="p"
          className="text-xs sm:text-[13px] font-medium leading-6 text-foreground"
          typingSpeed={26}
          deletingSpeed={14}
          pauseDuration={5200}
          showCursor
          cursorStyle="bar"
          cursorColor="var(--gold)"
          startOnVisible
        />
      </div>
    </div>
  );
}

/**
 * SuggestionCard — کارت مطالعه پیشنهادی (اولویت دوم/سوم)
 * v30 — دسکتاپ: SpotlightCard (نورافکن بنفش دنبال‌کنندهٔ موس، rAF خواب‌گرا) — موبایل: همان کارت ساده (بدون لیسنر اضافه)
 */
function SuggestionCard({ icon: Icon, title, desc, badge, onClick }: {
  icon: React.ElementType;
  title: string;
  desc: string;
  badge: string;
  onClick: () => void;
}) {
  const appTheme = useAppTheme();
  const isDesktop = useIsDesktop();

  const content = (
    <CardContent className="p-3 flex items-center gap-3">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--navy)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <span
          className="inline-block px-2 py-0.5 rounded-full text-[9px] font-extrabold mb-1"
          style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
        >
          {badge}
        </span>
        <p className="font-bold text-xs sm:text-sm truncate">{title}</p>
        <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate mt-0.5">{desc}</p>
      </div>
      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
    </CardContent>
  );

  if (!isDesktop) {
    return (
      <button onClick={onClick} className="text-right w-full block">
        <Card
          className="card-lift hover:border-[var(--border-gold)] overflow-hidden cursor-pointer"
          style={{ border: '1px solid var(--border)' }}
        >
          {content}
        </Card>
      </button>
    );
  }

  return (
    <button onClick={onClick} className="text-right w-full block text-start">
      <SpotlightCard
        theme={appTheme}
        spotlightColor={appTheme === 'dark' ? '#B7A6F6' : '#6C56C9'}
        spotlightSize={230}
        /* تم روشن ضریب fill=0.28 دارد — برای وضوح یکسان، شدت تم‌آگاه تنظیم می‌شود */
        intensity={appTheme === 'dark' ? 0.2 : 0.55}
        proximity={70}
        grain={0}
        onClick={onClick}
        className="card-lift rounded-2xl cursor-pointer"
        style={
          {
            '--spotlight-card-surface': 'var(--card)',
            '--spotlight-card-border': 'var(--border)',
            '--spotlight-card-shadow': '0 2px 6px rgba(0, 0, 0, 0.25)',
          } as React.CSSProperties
        }
      >
        {content}
      </SpotlightCard>
    </button>
  );
}

/**
 * MiniNewsStrip — نوار کوچک اطلاع‌رسانی آزمون‌ها
 * رو‌به‌روی «سلام» در سمت چپ صفحه؛ کلیک → نمای کامل اطلاع‌رسانی.
 */
function MiniNewsStrip() {
  const setView = useNav((s) => s.setView);
  const [latest, setLatest] = useState<{ title: string; category: string } | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const list: Array<{ title: string; category: string }> = d.announcements || [];
        setLatest(list[0] || null);
        setTotal(list.length);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  if (!latest) return null;

  return (
    <button
      onClick={() => setView({ name: 'announcements' })}
      className="shrink-0 max-w-[215px] sm:max-w-xs flex items-center gap-2 px-3 py-2 rounded-full bg-card border border-border hover:border-[var(--border-gold)] transition-all spring-lift-sm"
      title="اطلاع‌رسانی آزمون‌ها"
    >
      <span
        className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 relative"
        style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
      >
        <Megaphone className="w-3.5 h-3.5" />
        <span
          className="absolute -top-0.5 -left-0.5 w-2 h-2 rounded-full"
          style={{ background: 'var(--gold)', boxShadow: '0 0 0 2px var(--card)' }}
        />
      </span>
      <span className="flex-1 min-w-0 text-right">
        <span className="block text-[11px] font-extrabold leading-tight">اطلاع‌رسانی آزمون‌ها</span>
        <span className="hidden sm:block text-[10px] text-muted-foreground truncate leading-tight">{latest.title}</span>
      </span>
      {total > 1 && (
        <span
          className="shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold tabular-nums"
          style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
        >
          {toFaDigits(total)}
        </span>
      )}
    </button>
  );
}
