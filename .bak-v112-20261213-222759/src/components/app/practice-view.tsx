'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { usePracticeStore } from '@/store/practice';
import { useFlashcardsUi } from '@/store/flashcards-ui';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  Dumbbell, Layers, ListChecks, Edit3, CheckCircle2,
  Target, ChevronLeft, ChevronDown, BookOpen,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';
import GooeyNav from '@/components/react-bits/GooeyNav';
import LatticeLoader from '@/components/react-bits/LatticeLoader';

/* v27 — تم فعلی اپ (برای GooeyNav) */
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

/* ================= انواع ================= */
type ModeKey = 'flashcard' | 'truefalse' | 'mcq' | 'blank';

interface ChapterMeta {
  name: string;
  desc: string | null;
  order: number;
  topics: number;
  questions: number;
}

interface SubjectMeta {
  id: string;
  slug: string;
  title: string;
  description: string;
  color: string;
  icon: string;
  topics: number;
  questions: number;
  flashcards: number;
  chapters: ChapterMeta[];
}

const MODE_META: Record<ModeKey, { title: string; desc: string; icon: React.ElementType }> = {
  flashcard: { title: 'فلش‌کارت', desc: 'مرور کارت‌های هر درس', icon: Layers },
  truefalse: { title: 'درست و غلط', desc: 'قضاوت سریع درباره گزاره‌ها', icon: CheckCircle2 },
  mcq: { title: 'چهارگزینه‌ای', desc: 'سوالات استاندارد تستی', icon: ListChecks },
  blank: { title: 'جا خالی', desc: 'پر کردن جای خالی جمله', icon: Edit3 },
};

const SESSION_LENGTH = 10;

export function PracticeView() {
  const setView = useNav((s) => s.setView);
  const view = useNav((s) => s.view);
  const appTheme = useAppTheme();
  const startPractice = usePracticeStore((s) => s.startSession);
  const [meta, setMeta] = useState<SubjectMeta[]>([]);
  const [loading, setLoading] = useState(true);
  /* تب حالت — همیشه یکی فعال است (عین مباحث درسی)؛ پنل دروس همیشه باز */
  const [openMode, setOpenMode] = useState<ModeKey>('mcq');
  const [selectedSubject, setSelectedSubject] = useState<SubjectMeta | null>(null);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    fetch('/api/practice/modes?meta=1')
      .then(r => r.json())
      .then(d => setMeta(d.subjects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  /* اجرای خودکار حالت‌های منو — تمرین نامحدود / تصادفی از ابزارهای یادگیری */
  useEffect(() => {
    const v = view as { name: string; mode?: string };
    if (v.name === 'practice' && (v.mode === 'unlimited' || v.mode === 'random')) {
      if (v.mode === 'unlimited') startUnlimitedPractice();
      else startRandomPractice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  /* انتخاب درس — فلش‌کارت: شروع مستقیم؛ بقیه: باز شدن فصل‌ها زیر همان کارت */
  const selectSubject = (s: SubjectMeta) => {
    if (openMode === 'flashcard') {
      startFlashcardSubject(s);
      return;
    }
    setSelectedSubject(prev => (prev?.id === s.id ? null : s));
  };

  const switchMode = (key: ModeKey) => {
    if (key === openMode) return;
    setOpenMode(key);
    setSelectedSubject(null);
  };

  /* ===== شروع جلسه‌ها ===== */
  const fetchModeQuestions = async (mode: 'mcq' | 'truefalse' | 'blank', subjectId?: string, chapter?: string) => {
    const p = new URLSearchParams({ mode, limit: String(SESSION_LENGTH) });
    if (subjectId) p.set('subjectId', subjectId);
    if (chapter) p.set('chapter', chapter);
    const r = await fetch(`/api/practice/modes?${p.toString()}`);
    const d = await r.json();
    return (d.questions || []) as any[];
  };

  const startChapterSession = async (mode: 'mcq' | 'truefalse' | 'blank', subject: SubjectMeta, chapter?: string) => {
    setStarting(true);
    try {
      const questions = await fetchModeQuestions(mode, subject.id, chapter);
      if (questions.length === 0) {
        toast.error('سوالی برای این انتخاب پیدا نشد');
        return;
      }
      const label = chapter
        ? `${MODE_META[mode].title} ${subject.title} — ${chapter}`
        : `${MODE_META[mode].title} ${subject.title}`;
      startPractice(
        questions,
        mode === 'mcq' ? 'chapter' : mode,
        label,
      );
    } catch {
      toast.error('خطا در شروع تمرین');
    } finally {
      setStarting(false);
    }
  };

  const startFlashcardSubject = (subject: SubjectMeta) => {
    useFlashcardsUi.getState().setInitialTab('review');
    useFlashcardsUi.getState().setSubjectFilter({ id: subject.id, title: subject.title });
    setView({ name: 'flashcards' });
  };

  const startUnlimitedPractice = async () => {
    try {
      const r = await fetch('/api/practice/search?limit=50');
      const d = await r.json();
      if (!d.questions || d.questions.length === 0) { toast.error('سوالی یافت نشد'); return; }
      const shuffled = [...d.questions].sort(() => Math.random() - 0.5);
      startPractice(shuffled, 'unlimited', 'تمرین نامحدود');
    } catch { toast.error('خطا'); }
  };

  const startRandomPractice = async () => {
    try {
      const r = await fetch('/api/practice/search?limit=50');
      const d = await r.json();
      if (!d.questions || d.questions.length === 0) { toast.error('سوالی یافت نشد'); return; }
      const shuffled = [...d.questions].sort(() => Math.random() - 0.5).slice(0, SESSION_LENGTH);
      startPractice(shuffled, 'random', 'تمرین تصادفی');
    } catch { toast.error('خطا'); }
  };

  const startMistakesPractice = async () => {
    try {
      const r = await fetch('/api/practice/mistakes');
      const d = await r.json();
      if (!d.questions || d.questions.length === 0) { toast.info('تبریک! هیچ اشتباهی برای مرور نداری'); return; }
      startPractice(d.questions, 'mistakes', 'اشتباهات من');
    } catch { toast.error('خطا'); }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: 'var(--shadow-gold)' }}>
            <Dumbbell className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-extrabold">تمرین و سوالات</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {toFaDigits(meta.length)} درس · {toFaDigits(SESSION_LENGTH)} سوال در هر جلسه
            </p>
          </div>
        </header>
      </ScrollReveal>

      {/* ==== اشتباهات من — v16: به بالای صفحه منتقل شد (درخواست کاربر) ==== */}
      <ScrollReveal type="up" delay={60}>
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={startMistakesPractice}
          className="w-full rounded-2xl p-3.5 flex items-center gap-3 text-right transition-all btn-press"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}>
            <Target className="w-5 h-5" strokeWidth={2.4} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm">اشتباهات من</p>
            <p className="text-[10px] text-muted-foreground">فقط سوالاتی که غلط زدی — با اولویت بیشترین اشتباه</p>
          </div>
          <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
        </motion.button>
      </ScrollReveal>

      {/* ==== ۴ حالت تمرین — v27: سوییچ چسبناک GooeyNav ری‌اکت‌بیتس (حباب بنفش + ذرات گوئی) ==== */}
      <ScrollReveal type="up" delay={80}>
        {/* v29 — هک zoom حذف شد: zoom مختصات کانواس گوئی را ~۱۴٪ فشرده می‌کرد و کپسول بنفش
            نسبت به متن دکمه‌ها جابجا می‌افتد (باگ «متن روی بخشش نیست»). سایز حالا با
            CSSvar خود GooeyNav تنظیم می‌شود که کانواس مستقیماً rect واقعی را اندازه می‌گیرد */}
        <div className="flex flex-col items-center gap-1.5 overflow-x-clip">
          <GooeyNav
            items={(Object.keys(MODE_META) as ModeKey[]).map((key) => {
              const ModeIcon = MODE_META[key].icon;
              return { label: MODE_META[key].title, icon: <ModeIcon className="hidden sm:inline-flex w-4 h-4" /> };
            })}
            activeIndex={(Object.keys(MODE_META) as ModeKey[]).indexOf(openMode)}
            onChange={(i) => switchMode((Object.keys(MODE_META) as ModeKey[])[i])}
            color="#6C56C9"
            activeTextColor="#ffffff"
            colors={['#B7A6F6', '#DACEFC', '#9C8BF0', '#8f79ec']}
            size="sm"
            frame={false}
            theme={appTheme}
            style={{ '--gn-font': '12px', '--gn-x': '8px', '--gn-y': '6px', '--gn-gap': '2px' } as React.CSSProperties}
          />
          <p className="text-[11px] text-muted-foreground text-center">{MODE_META[openMode].desc}</p>
        </div>
      </ScrollReveal>

      {/* ==== دروس — پنل همیشه باز، چینش عین مباحث درسی ==== */}
      <ScrollReveal type="up" delay={120}>
        <div className="space-y-2">
          <h2 className="text-sm font-bold px-1 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full" style={{ background: 'var(--grad-gold)' }} />
            دروس
          </h2>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-20 rounded-2xl" />
              <Skeleton className="h-20 rounded-2xl" />
            </div>
          ) : meta.length === 0 ? (
            <Card className="glass-card">
              <CardContent className="p-6 text-center text-sm text-muted-foreground">درسی یافت نشد</CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {meta.map((s, idx) => {
                const Icon = getIcon(s.icon);
                const isFlashcard = openMode === 'flashcard';
                const expanded = selectedSubject?.id === s.id;
                const ModeIcon = MODE_META[openMode].icon;
                return (
                  <div key={s.id}>
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.04 }}
                    >
                      <Card
                        className={`glass-card card-lift cursor-pointer hover:border-[var(--gold)]/30 overflow-hidden ${expanded ? 'border-[var(--gold)]/50' : ''}`}
                        onClick={() => selectSubject(s)}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                              style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}>
                              <Icon className="w-6 h-6" strokeWidth={2} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <h3 className="font-bold text-sm sm:text-base truncate">{s.title}</h3>
                                <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--gold)' }}>
                                  {isFlashcard
                                    ? `${toFaDigits(s.flashcards)} کارت`
                                    : `${toFaDigits(s.questions)} سوال`}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <BookOpen className="w-3 h-3" />
                                  {toFaDigits(s.topics)} مبحث
                                </span>
                                <span className="flex items-center gap-1">
                                  <Layers className="w-3 h-3" />
                                  {toFaDigits(s.chapters.length)} فصل
                                </span>
                                <span className="flex items-center gap-1">
                                  <ModeIcon className="w-3 h-3" />
                                  {MODE_META[openMode].title}
                                </span>
                              </div>
                            </div>
                            {isFlashcard ? (
                              <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0 rotate-180" />
                            ) : (
                              <ChevronDown
                                className={`w-5 h-5 shrink-0 transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`}
                                style={{ color: 'var(--gold)' }}
                              />
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>

                    {/* فصل‌های همان درس — آکاردئونی زیر کارت */}
                    <AnimatePresence initial={false}>
                      {expanded && !isFlashcard && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="mt-2 rounded-2xl p-3" style={{ background: 'var(--card)', border: '1px solid var(--border-gold)' }}>
                            <p className="text-[11px] font-bold mb-2">
                              فصل {s.title} را انتخاب کن — فقط {MODE_META[openMode].title}:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              <ChapterChip
                                label="همه فصل‌ها"
                                sub={`${toFaDigits(s.questions)} سوال`}
                                disabled={starting}
                                onClick={() => startChapterSession(openMode as 'mcq' | 'truefalse' | 'blank', s)}
                              />
                              {s.chapters.map((c) => (
                                <ChapterChip
                                  key={c.name}
                                  label={c.name}
                                  sub={c.questions > 0 ? `${toFaDigits(c.questions)} سوال` : 'بدون سوال'}
                                  disabled={starting || c.questions === 0}
                                  onClick={() => startChapterSession(openMode as 'mcq' | 'truefalse' | 'blank', s, c.name)}
                                />
                              ))}
                            </div>
                            {starting && (
                              <div className="mt-2">
                                {/* v27: لودر شبکه‌ای LatticeLoader ری‌اکت‌بیتس */}
                                <LatticeLoader
                                  label="در حال آماده‌سازی سوالات…"
                                  showTimer={false}
                                  pattern="orbit"
                                  grid={3}
                                  color="#B7A6F6"
                                  cellSize={5}
                                  gap={2}
                                  fontSize={12}
                                />
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ScrollReveal>

      {/* ==== یادآوری ابزارها در منو ==== */}
      <ScrollReveal type="up" delay={180}>
        <p className="text-[11px] text-muted-foreground text-center px-4 leading-5">
          تمرین نامحدود، تصادفی، سوالات نشان‌شده و جستجوی درس را از
          منوی همبرگری ← «ابزارهای یادگیری» می‌بینی
        </p>
      </ScrollReveal>
    </div>
  );
}

/* ================= چیپ فصل ================= */
function ChapterChip({ label, sub, disabled, onClick }: {
  label: string;
  sub?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-3 py-2 rounded-xl text-right transition-all btn-press spring-lift-sm disabled:opacity-40 disabled:pointer-events-none"
      style={{ background: 'var(--grad-gold-soft)', border: '1px solid var(--border-gold)', color: 'var(--gold)' }}
    >
      <span className="block text-xs font-extrabold">{label}</span>
      {sub && <span className="block text-[9px] opacity-75 mt-0.5">{sub}</span>}
    </button>
  );
}
