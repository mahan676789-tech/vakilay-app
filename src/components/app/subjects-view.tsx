'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  BookOpen, ChevronLeft, ChevronRight, ChevronDown, FileText,
  CheckCircle2, Zap, GraduationCap, Landmark, BookText,
  Copy, Check, Bookmark,
} from 'lucide-react';
import { getIcon, getSubjectIcon, getColor, toFaDigits } from '@/lib/icons';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { StudyLaws } from './study-laws';
import { ScrollReveal } from './scroll-reveal';
import GooeyNav from '@/components/react-bits/GooeyNav';
import BlurText from '@/components/react-bits/BlurText';

/* v29 — تم فعلی اپ (برای GooeyNav) — همان الگوی practice-view */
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

interface SubjectItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  totalTopics: number;
  readTopics: number;
  totalQuestions: number;
  progress: number;
}

type Tab = 'deep' | 'quick' | 'laws';

/* v29 — متادیتای تب‌ها برای سوییچر گوئی */
const TAB_META: Record<Tab, { title: string; desc: string; icon: React.ElementType }> = {
  deep: { title: 'مطالعه عمیق', desc: 'درس‌نامه کامل هر مبحث', icon: GraduationCap },
  quick: { title: 'مرور سریع', desc: 'خلاصه‌های کوتاه نزدیک آزمون', icon: Zap },
  laws: { title: 'قوانین', desc: 'مواد قانونی هر درس، فصل به فصل', icon: Landmark },
};
const TAB_KEYS = Object.keys(TAB_META) as Tab[];

export function SubjectsView() {
  const setView = useNav((s) => s.setView);
  const [tab, setTab] = useState<Tab>('deep');
  const [legacyLaws, setLegacyLaws] = useState(false);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const appTheme = useAppTheme();

  useEffect(() => {
    fetch('/api/subjects')
      .then(r => r.json())
      .then(d => setSubjects(d.subjects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6 sm:space-y-7">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: 'var(--shadow-gold)' }}>
            <BookOpen className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="flex-1">
            {/* v30 — تیتر با BlurText ری‌اکت‌بیتس (بلور-به-واضح واژه‌به‌واژه، سازگار با اتصال حروف فارسی) */}
            <BlurText
              as="h1"
              text="مباحث درسی"
              className="font-display text-2xl sm:text-3xl font-bold"
              blur={8}
              distance={30}
              delay={170}
            />
          </div>
        </header>
      </ScrollReveal>

      {/* ==== سه شکل: مطالعه عمیق / مرور سریع / قوانین — v29: سوییچر چسبناک GooeyNav
          (همان انیمیشن محبوب تمرین؛ حباب بنفش + ذرات گوئی به‌جای گرید استاتیک) ==== */}
      <ScrollReveal type="up" delay={60}>
        <div className="flex flex-col items-center gap-1.5 overflow-x-clip">
          <GooeyNav
            items={TAB_KEYS.map((key) => {
              const TabIcon = TAB_META[key].icon;
              return { label: TAB_META[key].title, icon: <TabIcon className="hidden sm:inline-flex w-4 h-4" /> };
            })}
            activeIndex={TAB_KEYS.indexOf(tab)}
            onChange={(i) => setTab(TAB_KEYS[i])}
            color="#C14E33"
            activeTextColor="#ffffff"
            colors={['#E86747', '#F68656', '#E86747']}
            size="sm"
            frame={false}
            theme={appTheme}
          />
          <p className="text-[11px] text-muted-foreground text-center">{TAB_META[tab].desc}</p>
        </div>
      </ScrollReveal>

      <AnimatePresence mode="wait">
        {tab === 'deep' ? (
          <motion.div
            key="deep"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <DeepStudyTab
              loading={loading}
              subjects={subjects}
              setView={setView}
            />
          </motion.div>
        ) : tab === 'laws' ? (
          <motion.div
            key="laws"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            {legacyLaws ? <><button type="button" className="vk-push text-sm text-muted-foreground mb-3" onClick={() => setLegacyLaws(false)}>بازگشت به قوانین درسی</button><LawsTab /></> : <StudyLaws subjects={subjects} loadingSubjects={loading} onLegacy={() => setLegacyLaws(true)} />}
          </motion.div>
        ) : (
          <motion.div
            key="quick"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <QuickReviewTab />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ================= مطالعه عمیق (deep study) — بدون جستجوی درس ================= */
function DeepStudyTab({ loading, subjects, setView }: {
  loading: boolean;
  subjects: SubjectItem[];
  setView: (v: any) => void;
}) {
  return (
    <>
      {/* Subject cards */}
      <ScrollReveal type="up" delay={200}>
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
          ) : subjects.length === 0 ? (
            <Card className="glass-card">
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                درسی یافت نشد
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {subjects.map((subject, idx) => {
                const Icon = getSubjectIcon(subject.icon, subject.slug);
                const color = getColor(subject.color);
                return (
                  <motion.div
                    key={subject.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                  >
                    <Card
                      className="glass-card card-lift cursor-pointer overflow-hidden"
                      role="button" tabIndex={0} aria-label={`ورود به ${subject.title}`}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setView({ name: 'subject', slug: subject.slug }); } }}
                      onClick={() => setView({ name: 'subject', slug: subject.slug })}
                    >
                      <CardContent className="p-4 relative">
                        <div className="flex items-center gap-3 relative">
                          <div className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                            style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}>
                            <Icon className="w-6 h-6" strokeWidth={2} />
                          </div>
                          <div className="flex-1 min-w-0">
                            {/* v21: درصد متنی حذف شد — از نوار طلایی پایین کارت معلوم است */}
                            <h3 className="font-bold text-sm sm:text-base truncate mb-2">{subject.title}</h3>
                            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <BookOpen className="w-3 h-3" />
                                {toFaDigits(subject.totalTopics)} مبحث
                              </span>
                              <span className="flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                {toFaDigits(subject.totalQuestions)} سوال
                              </span>
                              <span className="flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" />
                                {toFaDigits(subject.readTopics)} خوانده
                              </span>
                            </div>
                          </div>
                          <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0 rotate-180" />
                        </div>
                        {subject.progress > 0 && (
                          <Progress value={subject.progress} className="h-1.5 mt-3" />
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </ScrollReveal>
    </>
  );
}

/* ================= مرور سریع (quick review) =================
   فعلاً خلاصه‌ای منتشر نشده — حالت خالی تمیز بدون آمار و شلوغی */
function QuickReviewTab() {
  return (
    <ScrollReveal type="up" delay={60}>
      <Card className="glass-card overflow-hidden" style={{ border: '1px solid var(--border)' }}>
        <CardContent className="p-8 sm:p-10 text-center">
          <div
            className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center mb-4"
            style={{
              background: 'var(--grad-gold-soft)',
              color: 'var(--gold)',
              border: '1px solid var(--border-gold)',
            }}
          >
            <Zap className="w-7 h-7" strokeWidth={2.2} />
          </div>
          <p className="font-extrabold text-sm mb-1.5">هنوز خلاصه‌ای منتشر نشده است</p>
          <p className="text-[11px] sm:text-xs text-muted-foreground leading-6 max-w-sm mx-auto">
            خلاصه‌های کوتاه مباحث برای مرور نزدیک آزمون به‌زودی همین‌جا نمایش داده
            می‌شوند. فعلاً برای مطالعه کامل هر مبحث از بخش «مطالعه عمیق» استفاده کنید.
          </p>
        </CardContent>
      </Card>
    </ScrollReveal>
  );
}

/* ================= قوانین — به تفکیک درس و فصل‌بندی؛ همه‌چیز داخل همین تب، بدون خروج به بانک قوانین ================= */

interface LawBrief { lawSlug: string; lawTitle: string; total: number }
interface SubjectLawsItem { slug: string; title: string; icon: string; color: string; laws: LawBrief[] }

function LawsTab() {
  const [subjects, setSubjects] = useState<SubjectLawsItem[]>([]);
  const [loading, setLoading] = useState(true);

  /* سطح ۲ — قانونِ انتخاب‌شده از دل یک درس */
  const [activeSubject, setActiveSubject] = useState<SubjectLawsItem | null>(null);
  const [activeLaw, setActiveLaw] = useState<LawBrief | null>(null);
  const [chapters, setChapters] = useState<{ name: string; count: number; isMisc: boolean }[]>([]);
  const [lawTotal, setLawTotal] = useState(0);
  const [chaptersLoading, setChaptersLoading] = useState(false);

  /* سطح ۳ — مواد */
  const [articlesRequested, setArticlesRequested] = useState(false);
  const [activeChapter, setActiveChapter] = useState<string | null>(null);
  const [articles, setArticles] = useState<any[]>([]);
  const [articlesTotal, setArticlesTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [articlesLoading, setArticlesLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState('');
  const [bookmarks, setBookmarks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch('/api/subjects/laws')
      .then(r => r.json())
      .then(d => setSubjects(d.subjects || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const loadChapters = (law: LawBrief) => {
    setActiveLaw(law);
    setChapters([]);
    setChaptersLoading(true);
    setArticlesRequested(false);
    setArticles([]);
    setActiveChapter(null);
    fetch(`/api/subjects/laws?law=${law.lawSlug}`)
      .then(r => r.json())
      .then(d => {
        const list = d.chapters || [];
        setChapters(list);
        setLawTotal(d.law?.total || 0);
        /* قانون کوچک بدون فصل‌بندی → مستقیم نمایش همه مواد */
        if (list.length === 0) loadArticles(law.lawSlug, null);
      })
      .catch(() => {})
      .finally(() => setChaptersLoading(false));
  };

  const openSubject = (s: SubjectLawsItem) => {
    setActiveSubject(s);
    if (s.laws.length > 0) loadChapters(s.laws[0]);
  };

  const backToSubjects = () => {
    setActiveSubject(null);
    setActiveLaw(null);
    setChapters([]);
    setArticles([]);
    setArticlesRequested(false);
    setActiveChapter(null);
  };

  const backToChapters = () => {
    setArticlesRequested(false);
    setArticles([]);
    setExpandedId(null);
  };

  const loadArticles = (lawSlug: string, chapter: string | null) => {
    setActiveChapter(chapter);
    setArticlesRequested(true);
    setArticlesLoading(true);
    setExpandedId(null);
    const p = new URLSearchParams({ law: lawSlug, limit: '40', offset: '0' });
    if (chapter) p.set('category', chapter); else p.set('all', '1');
    fetch(`/api/subjects/laws?${p.toString()}`)
      .then(r => r.json())
      .then(d => {
        setArticles(d.articles || []);
        setArticlesTotal(d.total || 0);
        setHasMore(!!d.hasMore);
      })
      .catch(() => {})
      .finally(() => setArticlesLoading(false));
  };

  const loadMore = () => {
    if (loadingMore || !activeLaw || !hasMore) return;
    setLoadingMore(true);
    const p = new URLSearchParams({ law: activeLaw.lawSlug, limit: '40', offset: String(articles.length) });
    if (activeChapter) p.set('category', activeChapter); else p.set('all', '1');
    fetch(`/api/subjects/laws?${p.toString()}`)
      .then(r => r.json())
      .then(d => {
        setArticles(prev => [...prev, ...(d.articles || [])]);
        setHasMore(!!d.hasMore);
      })
      .catch(() => {})
      .finally(() => setLoadingMore(false));
  };

  const copyArticle = (a: any) => {
    navigator.clipboard.writeText(`ماده ${a.articleNumber} ${activeLaw?.lawTitle || ''}\n${a.content}`);
    setCopiedId(a.id);
    toast.success('کپی شد');
    setTimeout(() => setCopiedId(''), 2000);
  };

  const toggleBookmark = async (a: any) => {
    try {
      const r = await fetch('/api/legal-library/article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId: a.id }),
      });
      if (r.ok) {
        const d = await r.json();
        setBookmarks(prev => ({ ...prev, [a.id]: d.bookmarked }));
        toast.success(d.bookmarked ? 'نشان شد' : 'حذف از نشان‌شده‌ها');
      }
    } catch { toast.error('خطا'); }
  };

  /* ===== سطح ۱ — کارت دروس (چینش شبیه دروس) ===== */
  const renderSubjectCards = () => (
    <div className="space-y-2">
      {subjects.map((s, idx) => {
        const Icon = getSubjectIcon(s.icon, s.slug);
        const totalArticles = s.laws.reduce((sum, l) => sum + l.total, 0);
        const hasLaw = s.laws.length > 0;
        return (
          <motion.div
            key={s.slug}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.04 }}
          >
            <Card
              className={`glass-card overflow-hidden ${hasLaw ? 'card-lift cursor-pointer' : 'opacity-55'}`}
              onClick={hasLaw ? () => openSubject(s) : undefined}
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
                      {hasLaw && (
                        <span className="text-xs font-bold tabular-nums shrink-0" style={{ color: 'var(--gold)' }}>
                          {toFaDigits(totalArticles)} ماده
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 mb-2">
                      {hasLaw ? s.laws.map(l => l.lawTitle).join(' + ') : 'هنوز قانونی برای این درس ثبت نشده'}
                    </p>
                    {hasLaw && (
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <BookText className="w-3 h-3" />
                          {toFaDigits(s.laws.length)} قانون
                        </span>
                        <span className="flex items-center gap-1">
                          <VakiloScaleIcon className="w-3 h-3" />
                          فصل‌بندی‌شده
                        </span>
                      </div>
                    )}
                  </div>
                  {hasLaw && <ChevronLeft className="w-5 h-5 text-muted-foreground shrink-0 rotate-180" />}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </div>
  );

  /* ===== سطح ۲ — فصل‌بندی قانون ===== */
  const renderChapters = () => (
    <Card className="overflow-hidden" style={{ border: '1px solid var(--border-gold)' }}>
      <CardContent className="p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}>
            <BookText className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-sm truncate">{activeLaw!.lawTitle}</p>
            <p className="text-[10px] text-muted-foreground tabular-nums">{toFaDigits(lawTotal)} ماده قانونی</p>
          </div>
          <Badge variant="outline" className="text-[10px] shrink-0">{activeSubject!.title}</Badge>
        </div>

        {/* چند قانون برای یک درس */}
        {activeSubject!.laws.length > 1 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {activeSubject!.laws.map(l => (
              <button
                key={l.lawSlug}
                onClick={() => loadChapters(l)}
                className="px-3 py-1.5 rounded-full text-[11px] font-bold transition-all btn-press"
                style={l.lawSlug === activeLaw!.lawSlug
                  ? { background: 'var(--grad-gold)', color: 'var(--navy)' }
                  : { background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--gold)' }}
              >
                {l.lawTitle} <span className="tabular-nums opacity-75">({toFaDigits(l.total)})</span>
              </button>
            ))}
          </div>
        )}

        <p className="text-xs font-bold mb-2 flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}>۱</span>
          فصل‌بندی قانون را انتخاب کن
        </p>

        {chaptersLoading ? (
          <div className="flex flex-wrap gap-1.5">
            {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-10 w-24 rounded-xl" />)}
          </div>
        ) : chapters.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">این قانون فصل‌بندی ندارد — همه مواد مستقیم نمایش داده می‌شوند</p>
        ) : (
          <div data-lenis-prevent className="flex flex-wrap gap-1.5 max-h-[340px] overflow-y-auto pl-1">
            <LawChip
              label="همه مواد"
              sub={`${toFaDigits(lawTotal)} ماده`}
              onClick={() => loadArticles(activeLaw!.lawSlug, null)}
            />
            {chapters.map(c => (
              <LawChip
                key={c.name}
                label={c.name}
                sub={`${toFaDigits(c.count)} ماده`}
                onClick={() => loadArticles(activeLaw!.lawSlug, c.isMisc ? null : c.name)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );

  /* ===== سطح ۳ — مواد (accordion داخلی) ===== */
  const renderArticles = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs font-bold flex items-center gap-1.5">
          <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}>۲</span>
          {activeChapter ? activeChapter : 'همه مواد'}
        </p>
        <span className="text-[10px] text-muted-foreground tabular-nums">
          {toFaDigits(articles.length)} از {toFaDigits(articlesTotal)} ماده
        </span>
      </div>

      {articlesLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
        </div>
      ) : articles.length === 0 ? (
        <Card className="glass-card"><CardContent className="p-6 text-center text-sm text-muted-foreground">ماده‌ای یافت نشد</CardContent></Card>
      ) : (
        <>
          {articles.map(a => {
            const expanded = expandedId === a.id;
            const isRepealed = (a.tags || '').includes('حذف‌شده');
            return (
              <Card key={a.id} className="glass-card overflow-hidden">
                <CardContent className="p-0">
                  <button
                    onClick={() => setExpandedId(expanded ? null : a.id)}
                    className="w-full text-right p-3.5 transition-colors hover:bg-muted/30"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge variant="outline" className="text-[10px] shrink-0">ماده {toFaDigits(a.articleNumber)}</Badge>
                        {isRepealed && (
                          <Badge className="bg-amber-500/15 text-amber-600 border border-amber-500/30 text-[9px]">حذف‌شده از قانون</Badge>
                        )}
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 transition-transform duration-300 ${expanded ? 'rotate-180' : ''}`}
                        style={{ color: 'var(--gold)' }}
                      />
                    </div>
                    {a.title && <p className="text-xs font-medium mb-1">{a.title}</p>}
                    <p className={`serif-legal text-xs text-muted-foreground leading-6 whitespace-pre-line ${expanded ? '' : 'line-clamp-2'}`}>
                      {a.content}
                    </p>
                  </button>
                  {expanded && (
                    <div className="flex items-center gap-2 px-3.5 pb-3">
                      <button
                        onClick={(e) => { e.stopPropagation(); copyArticle(a); }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold btn-press spring-lift-sm"
                        style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
                      >
                        {copiedId === a.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === a.id ? 'کپی شد' : 'کپی'}
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); toggleBookmark(a); }}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold btn-press spring-lift-sm transition-colors ${bookmarks[a.id] ? 'text-[var(--gold)]' : ''}`}
                        style={{ background: 'var(--grad-gold-soft)', border: '1px solid var(--border-gold)' }}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${bookmarks[a.id] ? 'fill-current' : ''}`} />
                        {bookmarks[a.id] ? 'نشان‌شده' : 'نشان'}
                      </button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}

          {hasMore && (
            <button
              onClick={loadMore}
              disabled={loadingMore}
              className="w-full py-2.5 rounded-2xl text-xs font-bold transition-all btn-press disabled:opacity-50"
              style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
            >
              {loadingMore ? 'در حال بارگذاری…' : 'نمایش مواد بیشتر'}
            </button>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {/* نان‌بُر / تیتر بخش */}
      {activeSubject ? (
        <button
          onClick={articlesRequested && chapters.length > 0 ? backToChapters : backToSubjects}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
          {articlesRequested && chapters.length > 0 ? 'بازگشت به فصل‌بندی' : 'بازگشت به دروس'}
        </button>
      ) : (
        <h2 className="text-sm font-bold px-1 flex items-center gap-2">
          <span className="w-1 h-4 rounded-full" style={{ background: 'var(--grad-gold)' }} />
          قوانین به تفکیک دروس
        </h2>
      )}

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-20 rounded-2xl" />
        </div>
      ) : !activeSubject ? (
        renderSubjectCards()
      ) : (
        <div className="space-y-3">
          {!articlesRequested && activeLaw && renderChapters()}
          {articlesRequested && activeLaw && renderArticles()}
        </div>
      )}
    </div>
  );
}

/* ================= چیپ فصل قانون ================= */
function LawChip({ label, sub, onClick }: {
  label: string;
  sub?: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="px-3 py-2 rounded-xl text-right transition-all btn-press spring-lift-sm"
      style={{ background: 'var(--grad-gold-soft)', border: '1px solid var(--border-gold)', color: 'var(--gold)' }}
    >
      <span className="block text-xs font-extrabold">{label}</span>
      {sub && <span className="block text-[9px] opacity-75 mt-0.5 tabular-nums">{sub}</span>}
    </button>
  );
}
