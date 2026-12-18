'use client';

import { useEffect, useState, useRef, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useNav, useQuizStore } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';
import {
  BookOpen, Clock, CheckCircle2, ArrowLeft, Zap, ChevronRight,
  Maximize, Minimize, Pause, Play, RotateCcw, Layers, BookText,
  X, ChevronLeft, Sparkles, GraduationCap, HelpCircle,
} from 'lucide-react';
import { getIcon, toFaDigits } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';
import StarBorder from '@/components/react-bits/StarBorder';
import PulseHeart from '@/components/react-bits/PulseHeart';
import LatticeLoader from '@/components/react-bits/LatticeLoader';
import { RichLessonView } from './rich-lesson-view';

interface LegalArticleModalProps {
  articleId: string;
  onClose: () => void;
}

interface LessonData {
  topic: {
    id: string;
    title: string;
    description: string;
    order: number;
    subjectId: string;
    subject: { id: string; title: string; slug: string; color: string; icon: string };
  };
  lesson: {
    id: string;
    content: string;
    duration: number;
    updatedAt: string;
    richHtml?: string | null;
    richCss?: string | null;
  };
  isRead: boolean;
  legalRefs: Array<{ id: string; lawTitle: string; articleNumber: string; title: string | null }>;
  relatedQuestions: Array<{ id: string; stem: string; difficulty: string }>;
  relatedQuestionCount: number;
  nextLesson: { topicId: string; title: string } | null;
}

// Allow custom schemes (gloss:/legal-article:) through react-markdown v10 URL sanitizer
const vakiloUrlTransform = (url: string) =>
  url?.startsWith('gloss:') || url?.startsWith('legal-article:') ? url : defaultUrlTransform(url);

// ===== جزوه glossary (اصطلاحات) helpers =====
interface GlossTerm { term: string; desc: string; }

function parseGlossary(content: string): { body: string; terms: GlossTerm[] } {
  const m = content.match(/%%GLOSSARY%%\n([\s\S]*?)\n%%END%%/);
  if (!m) return { body: content, terms: [] };
  const terms: GlossTerm[] = [];
  for (const line of m[1].split('\n')) {
    const idx = line.indexOf(':::');
    if (idx > 0) {
      const term = line.slice(0, idx).trim();
      const desc = line.slice(idx + 3).trim();
      if (term && desc) terms.push({ term, desc });
    }
  }
  return { body: content.replace(m[0], '').trim(), terms };
}

// Gold-underline gloss: first occurrence of each term on plain text lines
function applyGloss(markdown: string, terms: GlossTerm[]): string {
  if (!terms.length) return markdown;
  const sorted = [...terms].sort((a, b) => b.term.length - a.term.length);
  return markdown.split('\n').map((line) => {
    const t = line.trim();
    if (!t) return line;
    if (/^(#|>|\||-|\*|\d+\.)/.test(t)) return line;
    if (t.includes('](') || t.includes('`')) return line;
    let out = line;
    for (const { term } of sorted) {
      if (term.length < 3) continue;
      const pos = out.indexOf(term);
      if (pos === -1) continue;
      out = out.slice(0, pos) + `[${term}](gloss:${encodeURIComponent(term)})` + out.slice(pos + term.length);
    }
    return out;
  }).join('\n');
}

// Term gloss modal — shows term + توضیح, with save-to-flashcards action
function TermGlossModal({ item, subjectId, onClose }: { item: GlossTerm; subjectId: string; onClose: () => void }) {
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/flashcards/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ front: item.term, back: item.desc, subjectId }),
      });
      if (!r.ok) throw new Error('خطا');
      toast.success(`«${item.term}» به کارت‌های من اضافه شد`);
      onClose();
    } catch { toast.error('خطا در ساخت کارت'); }
    finally { setSaving(false); }
  };
  return (
    <div data-lenis-prevent className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <motion.div
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-card border border-[var(--gold)]/30 rounded-2xl p-5 max-w-md w-full shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--grad-gold)' }}>
              <Sparkles className="w-4.5 h-4.5 text-[var(--navy)]" />
            </div>
            <h3 className="font-bold text-base text-[var(--gold)]">{item.term}</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted shrink-0"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-sm leading-7 mb-4">{item.desc}</p>
        <Button onClick={save} disabled={saving} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
          <Layers className="w-4 h-4 ml-1" />
          {saving ? '...' : 'افزودن به فلش‌کارت‌های من'}
        </Button>
      </motion.div>
    </div>
  );
}

// Legal article modal component
function LegalArticleModal({ articleId, onClose }: LegalArticleModalProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/legal-library/article?id=${articleId}`)
      .then(r => r.json())
      .then(d => setData(d))
      .finally(() => setLoading(false));
  }, [articleId]);

  if (loading) return (
    <div data-lenis-prevent className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60">
      {/* v27: لودر شبکه‌ای LatticeLoader ری‌اکت‌بیتس */}
      <LatticeLoader
        label="در حال بارگذاری درس…"
        showTimer={false}
        pattern="sweep"
        grid={4}
        color="#E86747"
        glow
        cellSize={7}
        fontSize={13}
      />
    </div>
  );

  if (!data?.article) return null;
  const a = data.article;

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl p-5 max-w-lg w-full shadow-2xl max-h-[80vh] overflow-y-auto"
        data-lenis-prevent
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BookText className="w-5 h-5 text-[var(--gold)]" />
            <span className="text-sm font-bold">ماده {a.articleNumber}</span>
            <span className="text-xs text-muted-foreground">{a.lawTitle}</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        {a.title && <p className="text-sm font-semibold mb-2">{a.title}</p>}
        <p className="serif-legal text-sm leading-8 mb-4 whitespace-pre-line">{a.content}</p>

        {/* Related questions */}
        {data.relatedQuestions?.length > 0 && (
          <div className="mb-3">
            <p className="text-xs font-bold text-muted-foreground mb-2">سوالات مرتبط:</p>
            <div className="space-y-1">
              {data.relatedQuestions.slice(0, 3).map((q: any) => (
                <div key={q.id} className="text-xs p-2 rounded-lg bg-muted/50 truncate">
                  {q.stem.slice(0, 60)}...
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Related lessons */}
        {data.relatedLessons?.length > 0 && (
          <div className="mb-3">
            <p className="text-xs font-bold text-muted-foreground mb-2">درس‌نامه‌های مرتبط:</p>
            <div className="space-y-1">
              {data.relatedLessons.map((l: any) => (
                <div key={l.lessonId} className="text-xs p-2 rounded-lg bg-muted/50">
                  {l.subject.title} - {l.topicTitle}
                </div>
              ))}
            </div>
          </div>
        )}

        <Button
          onClick={() => {
            onClose();
            // Navigate to full article page
            window.dispatchEvent(new CustomEvent('open-legal-article', { detail: articleId }));
          }}
          className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]"
        >
          <BookText className="w-4 h-4 ml-1" />
          صفحه کامل ماده
        </Button>
      </motion.div>
    </div>
  );
}

export function LessonView({ topicId, focusMode: initialFocus = false }: { topicId: string; focusMode?: boolean }) {
  const setView = useNav((s) => s.setView);
  const goBack = useNav((s) => s.goBack);
  const startQuiz = useQuizStore((s) => s.startQuiz);
  const [data, setData] = useState<LessonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const [showNextCard, setShowNextCard] = useState(false);
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [focusMode, setFocusMode] = useState(initialFocus);
  const [readingTime, setReadingTime] = useState(0);
  /* v27 — PulseHeart: قلب تپندهٔ ذخیرهٔ درس (localStorage، بدون API) */
  const [hearted, setHearted] = useState(false);
  useEffect(() => {
    try {
      const list: string[] = JSON.parse(localStorage.getItem('vakilo-lesson-hearts') || '[]');
      const topicId = data?.topic?.id;
      setHearted(topicId ? list.includes(topicId) : false);
    } catch {}
  }, [data?.topic?.id]);
  const toggleHeart = (liked: boolean) => {
    const topicId = data?.topic?.id;
    if (!topicId) return;
    try {
      const list: string[] = JSON.parse(localStorage.getItem('vakilo-lesson-hearts') || '[]');
      const next = liked ? Array.from(new Set([...list, topicId])) : list.filter((id) => id !== topicId);
      localStorage.setItem('vakilo-lesson-hearts', JSON.stringify(next));
    } catch {}
    setHearted(liked);
  };
  const [isTimerRunning, setIsTimerRunning] = useState(true);
  const [legalModalArticle, setLegalModalArticle] = useState<string | null>(null);
  const [showFlashcardCreate, setShowFlashcardCreate] = useState(false);
  const [termModal, setTermModal] = useState<GlossTerm | null>(null);
  const [cpState, setCpState] = useState<{ total: number; done: number }>({ total: 0, done: 0 });
  const scrollRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number>(Date.now());

  /* وضعیت نقطه‌های کنترلی درسنامه — دکمهٔ «این درس را خواندم» تا تکمیل همه قفل است */
  useEffect(() => {
    const onCpState = (e: Event) => {
      const d = (e as CustomEvent).detail || {};
      if (d.topicId !== topicId) return;
      setCpState({ total: d.total || 0, done: d.done || 0 });
    };
    window.addEventListener('vakilo:cp-state', onCpState);
    return () => window.removeEventListener('vakilo:cp-state', onCpState);
  }, [topicId]);

  const cpBlocking = cpState.total > 0 && cpState.done < cpState.total;

  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    fetch(`/api/lesson/${topicId}`)
      .then((r) => {
        if (!active) return null;
        if (!r.ok) { setNotFound(true); return null; }
        return r.json();
      })
      .then((d) => {
        if (!active || d === null) return;
        if (!d?.topic || !d?.lesson) {
          setNotFound(true);
          setData(null);
        } else {
          setData(d);
          // A per-user, per-browser hint; the home API validates it against the database.
          if (!d.isRead && d.viewerId && d.topic?.id) {
            try { localStorage.setItem('vakilay-last-open:' + d.viewerId, d.topic.id); } catch { /* storage may be disabled */ }
          }
          // درس قبلاً خوانده شده → کارت قدم بعدی بلافاصله نمایش داده شود
          if (d.isRead) setShowNextCard(true);
        }
      })
      .catch(() => active && setNotFound(true))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [topicId]);

  // Reading timer
  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => { setReadingTime((t) => t + 1); }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  // Log time when leaving
  useEffect(() => {
    return () => {
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      if (elapsed > 5 && data) {
        fetch('/api/time-log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topicId: data.topic.id, subjectId: data.topic.subjectId, activityType: 'lesson', durationSec: elapsed }),
        }).catch(() => {});
      }
    };
  }, [data]);

  // Focus mode ESC
  useEffect(() => {
    if (!focusMode) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setFocusMode(false); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [focusMode]);

  // Listen for legal article open events from content clicks
  useEffect(() => {
    const handler = (e: any) => setLegalModalArticle(e.detail);
    window.addEventListener('open-legal-article', handler);
    return () => window.removeEventListener('open-legal-article', handler);
  }, []);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toFaDigits(m)}:${toFaDigits(s.toString().padStart(2, '0'))}`;
  };

  const markComplete = async () => {
    if (!data || completing || justCompleted || data.isRead) return;
    setCompleting(true);
    try {
      const r = await fetch('/api/lesson/' + topicId, { method: 'POST' });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      if (result.earnedXp > 0) {
        setJustCompleted(true);
        setShowNextCard(true);
        toast.success(`درس تکمیل شد! +${toFaDigits(result.earnedXp)} امتیاز`, {
          description: result.leveledUp ? `تبریک! به سطح ${toFaDigits(result.newLevel)} رسیدید` : undefined,
        });
        // Stay on the lesson — the next-step card below suggests what to do next
      } else {
        // قبلاً خوانده شده — کارت قدم بعدی (درس بعدی / بازگشت به سرفصل) نشان داده می‌شود
        setShowNextCard(true);
        toast.info('این درس قبلاً خوانده شده — قدم بعدی پایین صفحه');
      }
    } catch (e: any) { toast.error(e.message); }
    finally { setCompleting(false); }
  };

  const startTopicQuiz = async () => {
    if (!data || startingQuiz || data.relatedQuestionCount === 0) return;
    setStartingQuiz(true);
    try {
      const r = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicId: data.topic.id, mode: 'topic', questionCount: data.relatedQuestionCount }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');
      startQuiz({
        attemptId: result.attemptId,
        questions: result.questions,
        mode: 'topic',
        title: `آزمون: ${data.topic.title}`,
      });
      setView({ name: 'dashboard' });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStartingQuiz(false);
    }
  };

  if (loading || !data) {
    if (notFound) {
      return (
        <Card className="glass-card">
          <CardContent className="p-8 text-center space-y-3">
            <BookOpen className="w-10 h-10 mx-auto text-muted-foreground" />
            <p className="font-bold">درس برای این مبحث هنوز منتشر نشده است</p>
            <p className="text-xs text-muted-foreground">به‌زودی درس‌نامه این بخش اضافه می‌شود. می‌توانید از آزمون مبحث استفاده کنید.</p>
            <Button variant="outline" size="sm" onClick={goBack}>
              بازگشت
            </Button>
          </CardContent>
        </Card>
      );
    }
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  const t = data.topic;
  const SubjectIcon = getIcon(t.subject.icon);

  // Process content to make article references clickable
  const processContent = (content: string) => {
    // Highlight "ماده XXX" patterns and make them clickable
    return content.replace(/ماده\s*(\d+)/g, (match, num) => {
      return `[ماده ${num}](legal-article:${num})`;
    });
  };

  // جزوه glossary: parse اصطلاحات block, inject gold-underline gloss links
  const { body: lessonBody, terms: glossaryTerms } = parseGlossary(data.lesson.content);
  const glossedContent = processContent(applyGloss(lessonBody, glossaryTerms));

  const mdComponents = {
    a: ({ href, children }: { href?: string; children?: ReactNode }) => {
      if (href?.startsWith('gloss:')) {
        const term = decodeURIComponent(href.replace('gloss:', ''));
        const gt = glossaryTerms.find((g) => g.term === term);
        return (
          <button
            onClick={() => gt && setTermModal(gt)}
            className="inline border-b-2 border-[var(--gold)] text-foreground hover:text-[var(--gold)] transition-colors"
            title="نمایش توضیح اصطلاح"
          >
            {children}
          </button>
        );
      }
      if (href?.startsWith('legal-article:')) {
        const articleNum = href.replace('legal-article:', '');
        return (
          <button
            onClick={() => {
              fetch(`/api/legal-library/search?q=ماده ${articleNum}`)
                .then(r => r.json())
                .then(d => {
                  if (d.articles?.[0]) setLegalModalArticle(d.articles[0].id);
                });
            }}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--gold)]/10 text-[var(--gold)] hover:bg-[var(--gold)]/20 transition-colors text-sm font-medium"
          >
            <BookText className="w-3 h-3" />
            {children}
          </button>
        );
      }
      return <a href={href}>{children}</a>;
    },
  };

  return (
    <div className="space-y-4 pb-4" ref={scrollRef}>
      {/* Legal article modal */}
      {legalModalArticle && (
        <LegalArticleModal articleId={legalModalArticle} onClose={() => setLegalModalArticle(null)} />
      )}

      {/* Term gloss modal */}
      {termModal && (
        <TermGlossModal item={termModal} subjectId={t.subjectId} onClose={() => setTermModal(null)} />
      )}

      {/* Breadcrumb / header — brand navy hero: readable in BOTH light and dark modes */}
      <Card className="subject-hero relative border-0 text-white overflow-hidden">
        <CardContent className="relative p-5">
          <button onClick={() => setView({ name: 'subject', slug: t.subject.slug })} className="flex items-center gap-1.5 text-xs text-white/80 hover:text-white mb-2">
            <ChevronRight className="w-3.5 h-3.5" />
            {t.subject.title}
          </button>
          <div className="flex items-start gap-3">
            <div className="subject-hero-icon w-12 h-12 rounded-xl flex items-center justify-center shrink-0">
              <SubjectIcon className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold mb-1">{t.title}</h1>
              <p className="text-sm text-white/80 line-clamp-2">{t.description}</p>
              <div className="flex items-center gap-3 mt-2 text-xs flex-wrap">
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{toFaDigits(data.lesson.duration)} دقیقه</span>
                <span className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full font-mono tabular-nums"><Clock className="w-3 h-3" />{formatTime(readingTime)}</span>
                {data.isRead && <span className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3 h-3" />خوانده شده</span>}
                <button onClick={() => setFocusMode(true)} className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full hover:bg-white/30 transition-colors">
                  <Maximize className="w-3 h-3" />حالت تمرکز
                </button>
                {/* v27 — قلب تپندهٔ ذخیرهٔ درس (PulseHeart ری‌اکت‌بیتس) */}
                <PulseHeart
                  icon="heart"
                  liked={hearted}
                  showCount={false}
                  size={26}
                  corner={999}
                  likedColor="#c9baf9"
                  idleColor="rgba(255,255,255,0.85)"
                  pillColor="rgba(255,255,255,0.18)"
                  textColor="#ffffff"
                  label="ذخیرهٔ درس"
                  onChange={(liked) => toggleHeart(liked)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Lesson content — درسنامه تعاملی (rich) یا مارک‌داون معمولی */}
      {data.lesson.richHtml && data.lesson.richCss ? (
        <div className="space-y-4">
          <RichLessonView
            html={data.lesson.richHtml}
            css={data.lesson.richCss}
            topicId={data.topic.id}
            subjectId={data.topic.subjectId}
            topicTitle={data.topic.title}
            questionCount={data.relatedQuestionCount || 0}
          />
        </div>
      ) : (
        <ScrollReveal type="up">
        <Card className="glass-card">
          <CardContent className="p-6 sm:p-8">
            <div className="lesson-content max-w-[46rem] mx-auto">
              <ReactMarkdown components={mdComponents} urlTransform={vakiloUrlTransform}>
                {glossedContent}
              </ReactMarkdown>
            </div>
          </CardContent>
        </Card>
        </ScrollReveal>
      )}

      {/* پایان مبحث — دکمه‌ی تکمیل فقط اینجاست (بدون نوار شناور — v9) */}
      <ScrollReveal type="up" delay={60}>
      <Card className="glass-card border-[var(--gold)]/30">
        <CardContent className="p-4">
          <div className="flex items-center justify-center gap-2 mb-3">
            <span className="h-px w-8" style={{ background: 'var(--grad-gold)' }} />
            <p className="text-[11px] font-bold text-muted-foreground tracking-wide">پایان این مبحث</p>
            <span className="h-px w-8" style={{ background: 'var(--grad-gold)' }} />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            {/* v26: CTA اصلی درس با StarBorder ری‌اکت‌بیتس (ستارهٔ چرخان بنفش) */}
            <StarBorder
              as="button"
              onClick={markComplete}
              disabled={completing || justCompleted || data.isRead || cpBlocking}
              color="#e6ddff"
              trailColor="#8f79ec"
              backgroundColor="var(--gold)"
              textColor="var(--navy)"
              borderColor="rgba(255,255,255,0.26)"
              duration={4.5}
              thickness={1.3}
              radius={12}
              glow={0.75}
              className="flex-1 h-12 rounded-xl text-sm font-bold !px-4 btn-press"
            >
              {cpBlocking
                ? `اول نقطه‌های کنترلی (${toFaDigits(cpState.done)}/${toFaDigits(cpState.total)})`
                : completing ? 'در حال ذخیره...' : (justCompleted || data.isRead) ? 'تکمیل شد' : 'این درس را خواندم'}
              {(completing || justCompleted || data.isRead) && <CheckCircle2 className="w-4 h-4 mr-1" />}
            </StarBorder>
            <Button
              onClick={() => setShowFlashcardCreate(true)}
              variant="outline"
              className="h-12 px-5 rounded-xl bg-card border-[var(--gold)]/30 hover:border-[var(--gold)] btn-press"
            >
              <Layers className="w-4 h-4 ml-1" />
              فلش‌کارت
            </Button>
          </div>
        </CardContent>
      </Card>
      </ScrollReveal>

      {/* اصطلاحات این مبحث — glossary chips (click → term modal) */}
      {glossaryTerms.length > 0 && (
        <Card className="glass-card border-[var(--gold)]/25" id="glossary-section">
          <CardContent className="p-4">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-[var(--gold)]" />
              اصطلاحات این مبحث
              <Badge variant="outline" className="text-[10px]">{toFaDigits(glossaryTerms.length)} اصطلاح</Badge>
            </h3>
            <div className="flex flex-wrap gap-2">
              {glossaryTerms.map((gt) => (
                <button
                  key={gt.term}
                  onClick={() => setTermModal(gt)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium border border-[var(--gold)]/30 bg-[var(--gold)]/5 hover:bg-[var(--gold)]/15 hover:border-[var(--gold)]/60 transition-colors"
                >
                  {gt.term}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* مواد قانونی این مبحث — متصل به بخش قوانین (کلیک = نمایش شناور متن ماده) */}
      {data.legalRefs?.length > 0 && (
        <Card className="glass-card border-[var(--gold)]/25">
          <CardContent className="p-4">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-1">
              <BookText className="w-4 h-4 text-[var(--gold)]" />
              مواد قانونی این مبحث
              <Badge variant="outline" className="text-[10px]">{toFaDigits(data.legalRefs.length)} ماده</Badge>
            </h3>
            <p className="text-[10px] text-muted-foreground mb-3">برای مشاهده متن کامل هر ماده روی آن بزنید (متصل به کتابخانه قوانین)</p>
            <div className="flex flex-wrap gap-2">
              {data.legalRefs.map((ref) => (
                <button
                  key={ref.id}
                  onClick={() => setLegalModalArticle(ref.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border border-[var(--gold)]/30 bg-[var(--gold)]/5 hover:bg-[var(--gold)]/15 hover:border-[var(--gold)]/60 transition-colors"
                  title={`ماده ${toFaDigits(ref.articleNumber)} ${ref.lawTitle}`}
                >
                  <BookText className="w-3 h-3 text-[var(--gold)]" />
                  ماده {toFaDigits(ref.articleNumber)}
                  <span className="text-[10px] font-medium text-muted-foreground">{ref.lawTitle}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* سوالات این مبحث — اگر سوالی وجود داشته باشد دیده می‌شود */}
      {data.relatedQuestionCount > 0 && (
        <Card className="glass-card">
          <CardContent className="p-4">
            <h3 className="text-sm font-bold flex items-center gap-2 mb-1">
              <HelpCircle className="w-4 h-4 text-primary" />
              سوالات این مبحث
              <Badge variant="outline" className="text-[10px]">{toFaDigits(data.relatedQuestionCount)} سوال</Badge>
            </h3>
            <div className="space-y-1.5 mt-3 mb-3">
              {data.relatedQuestions.map((q) => (
                <div key={q.id} className="flex items-start gap-2 p-2.5 rounded-xl bg-muted/40 text-xs leading-6">
                  <span className="w-1.5 h-1.5 rounded-full mt-2.5 shrink-0" style={{ background: 'var(--gold)' }} />
                  <span className="line-clamp-2 text-muted-foreground">{q.stem}</span>
                </div>
              ))}
            </div>
            <Button
              onClick={startTopicQuiz}
              disabled={startingQuiz}
              size="sm"
              className="w-full h-10 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold"
            >
              {startingQuiz ? 'در حال آماده‌سازی...' : (
                <>
                  <GraduationCap className="w-4 h-4 ml-1" />
                  آزمون این مبحث ({toFaDigits(data.relatedQuestionCount)} سوال)
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* نوار شناور حذف شد — دکمه‌ی «این درس را خواندم» فقط در پایان مبحث است (v9) */}

      {/* Next-step card: next مبحث + back to سرفصل — نمایش هم پس از تکمیل و هم برای دروس خوانده‌شده */}
      {showNextCard && (
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <Card className="glass-card border-[var(--gold)]/30">
            <CardContent className="p-4 space-y-3">
              {data.nextLesson ? (
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[var(--gold)] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground">پیشنهاد قدم بعدی — مبحث بعدی:</p>
                    <p className="text-sm font-bold truncate">{data.nextLesson.title}</p>
                  </div>
                  <Button size="sm" onClick={() => setView({ name: 'lesson', topicId: data.nextLesson!.topicId })} className="bg-[var(--gold)] text-[var(--navy)] shrink-0">
                    شروع درس بعدی
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--gold)]">
                  <CheckCircle2 className="w-5 h-5" />
                  {justCompleted ? 'این مبحث را کامل خواندی؛ می‌توانی اصطلاحات را مرور کنی یا به سرفصل برگردی.' : 'این درس قبلاً خوانده شده است.'}
                </div>
              )}
              <div className="flex gap-2">
                {glossaryTerms.length > 0 && (
                  <Button size="sm" variant="outline" className="flex-1 border-[var(--gold)]/30" onClick={() => {
                    document.getElementById('glossary-section')?.scrollIntoView({ behavior: 'smooth' });
                  }}>
                    <Sparkles className="w-3.5 h-3.5 ml-1" />
                    مرور اصطلاحات
                  </Button>
                )}
                <Button size="sm" variant="outline" className="flex-1" onClick={() => setView({ name: 'subject', slug: t.subject.slug })}>
                  بازگشت به سرفصل
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Focus Mode Overlay */}
      {focusMode && (
        <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto fade-in">
          <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-xl border-b border-border">
            <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <button onClick={() => setIsTimerRunning(!isTimerRunning)} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
                  {isTimerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </button>
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--gold)]/10 text-[var(--gold)] font-mono tabular-nums text-sm font-bold">
                  <Clock className="w-3.5 h-3.5" />{formatTime(readingTime)}
                </div>
                <span className="text-xs text-muted-foreground hidden sm:inline">/ {toFaDigits(data.lesson.duration)} دقیقه پیشنهادی</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button onClick={() => { setReadingTime(0); startTimeRef.current = Date.now(); }} className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground" title="ریست">
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button onClick={() => setFocusMode(false)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--gold)] text-[var(--navy)] text-xs font-medium hover:bg-[var(--gold-dark)]">
                  <Minimize className="w-3.5 h-3.5" />خروج
                </button>
              </div>
            </div>
          </div>
          <div className="max-w-[46rem] mx-auto px-4 sm:px-6 py-8 sm:py-12">
            <div className="mb-6">
              <p className="text-xs text-muted-foreground mb-1">{t.subject.title}</p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">{t.title}</h1>
            </div>
            <div className="lesson-content">
              <ReactMarkdown components={mdComponents} urlTransform={vakiloUrlTransform}>{glossedContent}</ReactMarkdown>
            </div>
            <div className="mt-8 pt-6 border-t border-border">
              <Button onClick={markComplete} disabled={completing || justCompleted || data.isRead} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
                {completing ? 'در حال ذخیره...' : (justCompleted || data.isRead) ? 'تکمیل شد' : 'تکمیل مبحث'}
                {!(completing || justCompleted || data.isRead) && <CheckCircle2 className="w-4 h-4 mr-1" />}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Flashcard create modal (reuse from flashcards module) */}
      {showFlashcardCreate && (
        <FlashcardInlineCreate
          subjectId={t.subjectId}
          topicId={t.id}
          onClose={() => setShowFlashcardCreate(false)}
        />
      )}
    </div>
  );
}

// Inline flashcard creator (simplified version for lesson page)
function FlashcardInlineCreate({ subjectId, topicId, onClose }: { subjectId: string; topicId: string; onClose: () => void }) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (front.length < 2 || back.length < 2) { toast.error('محتوای کارت خیلی کوتاه است'); return; }
    setSaving(true);
    try {
      const r = await fetch('/api/flashcards/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ front, back, subjectId }),
      });
      if (r.ok) { toast.success('کارت ساخته شد'); onClose(); }
    } catch { toast.error('خطا'); }
    finally { setSaving(false); }
  };

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl p-5 max-w-md w-full shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-sm">ساخت فلش‌کارت از این درس</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-[10px] text-muted-foreground">روبرو</label>
            <input value={front} onChange={(e) => setFront(e.target.value)} placeholder="مثال: اهلیت تمتع"
              className="w-full mt-1 p-2.5 rounded-lg bg-muted/50 border border-border text-sm outline-none focus:border-[var(--gold)]" />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground">پشت</label>
            <textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder="مثال: قابلیت شخص برای دارا شدن حق..."
              rows={3}
              className="w-full mt-1 p-2.5 rounded-lg bg-muted/50 border border-border text-sm outline-none focus:border-[var(--gold)]" />
          </div>
          <Button onClick={handleCreate} disabled={saving} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
            {saving ? 'در حال ساخت...' : 'ساخت کارت'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
