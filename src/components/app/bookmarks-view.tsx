'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { usePracticeStore } from '@/store/practice';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  Bookmark, Trash2, BookOpen, ChevronLeft, Brain, Inbox,
  Search, X, Filter, FileText, Layers, StickyNote,
  Play, Download, Clock, ChevronLeft as ArrowLeft,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS, getColor, getIcon, toFaDigits, formatRelativeTime,

} from '@/lib/icons';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { ScrollReveal } from './scroll-reveal';

type Tab = 'questions' | 'flashcards' | 'legal';

interface QuestionBookmark {
  id: string;
  questionId: string;
  note: string | null;
  createdAt: string;
  question: {
    id: string;
    stem: string;
    choices: string[];
    correctChoice: number;
    explanation: string;
    difficulty: string;
    year?: string | null;
    topic: {
      id: string;
      title: string;
      subject: { id: string; title: string; slug: string; color: string; icon: string };
    };
  };
}

interface FlashcardBookmark {
  bookmarkId: string;
  cardId: string;
  front: string;
  back: string;
  subjectId: string | null;
  subject: { id: string; title: string; slug: string; color: string; icon: string } | null;
  ease: number;
  interval: number;
  repetitions: number;
  status: string;
  isGlobal: boolean;
  note: string | null;
  bookmarkedAt: string;
}

interface LegalBookmark {
  bookmarkId: string;
  articleId: string;
  lawSlug: string;
  lawTitle: string;
  articleNumber: string;
  title: string | null;
  content: string;
  category: string | null;
  tags: string | null;
  note: string | null;
  bookmarkedAt: string;
}

interface Subject {
  id: string;
  slug: string;
  title: string;
  color: string;
  icon: string;
}

export function BookmarksView() {
  const setView = useNav((s) => s.setView);
  const startPractice = usePracticeStore((s) => s.startSession);
  const [tab, setTab] = useState<Tab>('questions');
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  const [questions, setQuestions] = useState<QuestionBookmark[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardBookmark[]>([]);
  const [legal, setLegal] = useState<LegalBookmark[]>([]);

  const [loading, setLoading] = useState(true);

  const loadSubjects = useCallback(() => {
    fetch('/api/subjects')
      .then(r => r.json())
      .then(d => setSubjects(d.subjects || []))
      .catch(() => {});
  }, []);

  const loadQuestions = useCallback(() => {
    const params = new URLSearchParams();
    if (subjectFilter) params.set('subject', subjectFilter);
    if (search.trim()) params.set('q', search.trim());
    return fetch(`/api/bookmarks?${params.toString()}`)
      .then(r => r.json())
      .then(d => setQuestions(d.bookmarks || []))
      .catch(() => setQuestions([]));
  }, [subjectFilter, search]);

  const loadFlashcards = useCallback(() => {
    const params = new URLSearchParams();
    if (subjectFilter) params.set('subject', subjectFilter);
    if (search.trim()) params.set('q', search.trim());
    return fetch(`/api/vakilo-bookmarks/flashcards?${params.toString()}`)
      .then(r => r.json())
      .then(d => setFlashcards(d.cards || []))
      .catch(() => setFlashcards([]));
  }, [subjectFilter, search]);

  const loadLegal = useCallback(() => {
    const params = new URLSearchParams();
    if (subjectFilter) params.set('law', subjectFilter);
    if (search.trim()) params.set('q', search.trim());
    return fetch(`/api/vakilo-bookmarks/legal?${params.toString()}`)
      .then(r => r.json())
      .then(d => setLegal(d.articles || []))
      .catch(() => setLegal([]));
  }, [subjectFilter, search]);

  // Initial load
  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  // Load when tab/filters change
  useEffect(() => {
    setLoading(true);
    const loadFn = tab === 'questions' ? loadQuestions : tab === 'flashcards' ? loadFlashcards : loadLegal;
    loadFn().finally(() => setLoading(false));
  }, [tab, loadQuestions, loadFlashcards, loadLegal]);

  // ===== Actions =====

  const removeQuestionBookmark = async (questionId: string) => {
    try {
      await fetch('/api/bookmarks', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, action: 'remove' }),
      });
      setQuestions((prev) => prev.filter((b) => b.questionId !== questionId));
      toast.success('از نشان‌شده‌ها حذف شد');
    } catch {
      toast.error('خطا در حذف');
    }
  };

  const removeFlashcardBookmark = async (cardId: string) => {
    try {
      await fetch('/api/vakilo-bookmarks/flashcards', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId, action: 'remove' }),
      });
      setFlashcards((prev) => prev.filter((b) => b.cardId !== cardId));
      toast.success('فلش‌کارت حذف شد');
    } catch {
      toast.error('خطا در حذف');
    }
  };

  const removeLegalBookmark = async (articleId: string) => {
    try {
      await fetch('/api/vakilo-bookmarks/legal', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ articleId, action: 'remove' }),
      });
      setLegal((prev) => prev.filter((b) => b.articleId !== articleId));
      toast.success('ماده از نشان‌شده‌ها حذف شد');
    } catch {
      toast.error('خطا در حذف');
    }
  };

  const saveQuestionNote = async (questionId: string, note: string) => {
    const r = await fetch('/api/bookmarks', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, note }),
    });
    if (r.ok) {
      setQuestions((prev) => prev.map(b => b.questionId === questionId ? { ...b, note } : b));
      toast.success('یادداشت ذخیره شد');
    } else {
      toast.error('خطا در ذخیره یادداشت');
    }
  };

  const saveFlashcardNote = async (cardId: string, note: string) => {
    const r = await fetch('/api/vakilo-bookmarks/flashcards', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cardId, note }),
    });
    if (r.ok) {
      setFlashcards((prev) => prev.map(b => b.cardId === cardId ? { ...b, note } : b));
      toast.success('یادداشت ذخیره شد');
    } else {
      toast.error('خطا در ذخیره یادداشت');
    }
  };

  const saveLegalNote = async (articleId: string, note: string) => {
    const r = await fetch('/api/vakilo-bookmarks/legal', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, note }),
    });
    if (r.ok) {
      setLegal((prev) => prev.map(b => b.articleId === articleId ? { ...b, note } : b));
      toast.success('یادداشت ذخیره شد');
    } else {
      toast.error('خطا در ذخیره یادداشت');
    }
  };

  const startBookmarkedPractice = async () => {
    if (questions.length === 0) {
      toast.info('هنوز سوال نشان‌شده‌ای ندارید');
      return;
    }
    // Take up to 20 most recent bookmarks' questions
    const limited = questions.slice(0, 20).map(b => ({
      id: b.question.id,
      stem: b.question.stem,
      choices: b.question.choices,
      correctChoice: b.question.correctChoice,
      explanation: b.question.explanation,
      hint: null,
      difficulty: b.question.difficulty,
      year: b.question.year,
      tags: null,
      topic: {
        id: b.question.topic.id,
        title: b.question.topic.title,
        subject: {
          id: b.question.topic.subject.id,
          title: b.question.topic.subject.title,
          slug: b.question.topic.subject.slug,
          color: b.question.topic.subject.color,
          icon: b.question.topic.subject.icon,
        },
      },
    }));
    startPractice(limited, 'subject', 'مرور نشان‌شده‌ها');
    toast.success('مرور نشان‌شده‌ها آغاز شد', { description: `${toFaDigits(limited.length)} سوال` });
  };

  const exportExcel = () => {
    // Direct download via window redirect
    window.location.href = '/api/vakilo-bookmarks/export';
    toast.success('خروجی اکسل در حال دانلود است...');
  };

  const openLegalArticle = (articleId: string) => {
    // Navigate to legal library and auto-open the article
    setView({ name: 'legal-library' });
    // Pass articleId via sessionStorage for auto-open
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('vakilo:openArticleId', articleId);
    }
  };

  // ===== Loading skeleton =====
  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-12 rounded-2xl" />
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      </div>
    );
  }

  // ===== Empty states =====
  const totalCount = tab === 'questions' ? questions.length : tab === 'flashcards' ? flashcards.length : legal.length;

  return (
    <div className="space-y-4">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
              <Bookmark className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">نشان‌شده‌ها</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                {toFaDigits(totalCount)} مورد ذخیره شده
              </p>
            </div>
          </div>
          {tab === 'questions' && questions.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={exportExcel} className="shrink-0 btn-press">
                <Download className="w-3.5 h-3.5 ml-1" />اکسل
              </Button>
              <Button
                size="sm"
                onClick={startBookmarkedPractice}
                className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold shrink-0 btn-press"
              >
                <Play className="w-3.5 h-3.5 ml-1" />مرور
              </Button>
            </div>
          )}
        </header>
      </ScrollReveal>

      {/* Three sub-tabs */}
      <ScrollReveal type="up" delay={50}>
        <div className="flex gap-1 p-1 rounded-xl bg-muted/40 border border-border">
          <TabButton active={tab === 'questions'} onClick={() => setTab('questions')} icon={Brain} label="سوالات" count={questions.length} />
          <TabButton active={tab === 'flashcards'} onClick={() => setTab('flashcards')} icon={Layers} label="فلش‌کارت‌ها" count={flashcards.length} />
          <TabButton active={tab === 'legal'} onClick={() => setTab('legal')} icon={VakiloScaleIcon} label="مواد قانون" count={legal.length} />
        </div>
      </ScrollReveal>

      {/* Search + filter */}
      <ScrollReveal type="up" delay={100}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder={tab === 'legal' ? 'جستجوی ماده، عنوان، یا متن قانون...' : 'جستجوی متن سوال یا یادداشت...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-10 pl-3 py-2 text-sm rounded-xl bg-card border border-border focus:border-[var(--gold)] focus:outline-none transition-colors"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`p-2.5 rounded-xl border transition-colors shrink-0 spring-lift ${showFilters ? 'bg-[var(--gold)] text-[var(--navy)] border-[var(--gold)]' : 'bg-card border-border'}`}
            title="فیلتر"
          >
            <Filter className="w-4 h-4" />
          </button>
        </div>

        {/* Subject filter chips */}
        <AnimatePresence>
          {showFilters && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden mt-2"
            >
              <div className="flex flex-wrap gap-1.5 p-3 rounded-xl bg-card border border-border">
                <FilterChip
                  active={!subjectFilter}
                  onClick={() => setSubjectFilter('')}
                  label="همه"
                />
                {subjects.map((s) => {
                  const color = getColor(s.color);
                  return (
                    <FilterChip
                      key={s.id}
                      active={subjectFilter === s.slug}
                      onClick={() => setSubjectFilter(s.slug)}
                      label={s.title}
                      colorClass={color.text}
                    />
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ScrollReveal>

      {/* ===== Content per tab ===== */}
      {totalCount === 0 ? (
        <EmptyState tab={tab} onStart={() => setView({ name: tab === 'legal' ? 'legal-library' : 'subjects' })} />
      ) : tab === 'questions' ? (
        <div className="space-y-3">
          {questions.map((b, idx) => (
            <QuestionBookmarkCard
              key={b.id}
              bookmark={b}
              index={idx}
              onRemove={() => removeQuestionBookmark(b.questionId)}
              onSaveNote={(note) => saveQuestionNote(b.questionId, note)}
            />
          ))}
        </div>
      ) : tab === 'flashcards' ? (
        <div className="space-y-3">
          {flashcards.map((b, idx) => (
            <FlashcardBookmarkCard
              key={b.bookmarkId}
              bookmark={b}
              index={idx}
              onRemove={() => removeFlashcardBookmark(b.cardId)}
              onSaveNote={(note) => saveFlashcardNote(b.cardId, note)}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {legal.map((b, idx) => (
            <LegalBookmarkCard
              key={b.bookmarkId}
              bookmark={b}
              index={idx}
              onRemove={() => removeLegalBookmark(b.articleId)}
              onSaveNote={(note) => saveLegalNote(b.articleId, note)}
              onOpen={() => openLegalArticle(b.articleId)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ====== Tab Button ======
function TabButton({
  active, onClick, icon: Icon, label, count,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ElementType;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all btn-press ${
        active ? 'bg-[var(--gold)] text-[var(--navy)] font-bold' : 'text-muted-foreground hover:text-foreground'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      {label}
      {count > 0 && (
        <span className={`text-[10px] px-1.5 rounded-full ${active ? 'bg-[var(--navy)] text-[var(--gold)]' : 'bg-muted'}`}>
          {toFaDigits(count)}
        </span>
      )}
    </button>
  );
}

// ====== Filter Chip ======
function FilterChip({
  active, onClick, label, colorClass,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  colorClass?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all btn-press ${
        active
          ? 'bg-[var(--gold)] text-[var(--navy)] font-bold'
          : `bg-muted/40 hover:bg-muted ${colorClass || 'text-muted-foreground'}`
      }`}
    >
      {label}
    </button>
  );
}

// ====== Empty State ======
function EmptyState({ tab, onStart }: { tab: Tab; onStart: () => void }) {
  const labels: Record<Tab, { title: string; desc: string; action: string; icon: any }> = {
    questions: {
      title: 'هنوز سوال نشان‌شده‌ای ندارید',
      desc: 'در حین تمرین یا آزمون، با کلیک روی آیکن Bookmark کنار سوال، آن را برای مرور بعدی ذخیره کنید.',
      action: 'شروع تمرین',
      icon: Brain,
    },
    flashcards: {
      title: 'هنوز فلش‌کارت نشان‌شده‌ای ندارید',
      desc: 'در صفحه فلش‌کارت‌ها، روی آیکن Bookmark بزنید تا کارت‌های مهم اینجا جمع شوند.',
      action: 'رفتن به فلش‌کارت‌ها',
      icon: Layers,
    },
    legal: {
      title: 'هنوز ماده قانون نشان‌شده‌ای ندارید',
      desc: 'در کتابخانه حقوقی، روی هر ماده آیکن Bookmark را بزنید تا اینجا ذخیره شود.',
      action: 'رفتن به کتابخانه حقوقی',
      icon: VakiloScaleIcon,
    },
  };
  const l = labels[tab];
  return (
    <Card className="glass-card">
      <CardContent className="py-10 text-center">
        <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center mx-auto mb-4">
          <l.icon className="w-8 h-8 text-muted-foreground" />
        </div>
        <h3 className="font-bold text-base mb-2">{l.title}</h3>
        <p className="text-xs text-muted-foreground mb-4 leading-7 max-w-md mx-auto">{l.desc}</p>
        <Button onClick={onStart} size="sm" className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press">
          <BookOpen className="w-3.5 h-3.5 ml-1.5" />{l.action}
        </Button>
      </CardContent>
    </Card>
  );
}

// ====== Question Bookmark Card ======
function QuestionBookmarkCard({
  bookmark, index, onRemove, onSaveNote,
}: {
  bookmark: QuestionBookmark;
  index: number;
  onRemove: () => void;
  onSaveNote: (note: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteDraft, setNoteDraft] = useState(bookmark.note || '');

  const color = getColor(bookmark.question.topic.subject.color);
  const Icon = getIcon(bookmark.question.topic.subject.icon);

  const handleSaveNote = () => {
    onSaveNote(noteDraft.trim());
    setShowNoteEditor(false);
  };

  return (
    <Card className="glass-card overflow-hidden card-lift">
      <CardContent className="p-3 sm:p-4 relative">
        {/* Sticky note indicator if note exists */}
        {bookmark.note && !showNoteEditor && (
          <button
            onClick={() => { setNoteDraft(bookmark.note || ''); setShowNoteEditor(true); }}
            className="absolute top-2 left-2 z-10 w-8 h-8 rounded-md bg-amber-300 text-amber-900 shadow-md spring-lift-sm flex items-center justify-center"
            title="یادداشت"
          >
            <StickyNote className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Subject tags + actions */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="outline" className={`text-[10px] ${color.text} border-current/30`}>
              <Icon className="w-3 h-3 ml-1" />{bookmark.question.topic.subject.title}
            </Badge>
            <Badge variant="outline" className="text-[10px]">{bookmark.question.topic.title}</Badge>
            <Badge variant="secondary" className={`text-[10px] ${DIFFICULTY_LABELS[bookmark.question.difficulty]?.class || ''}`}>
              {DIFFICULTY_LABELS[bookmark.question.difficulty]?.label || bookmark.question.difficulty}
            </Badge>
            {bookmark.question.year && (
              <Badge variant="outline" className="text-[10px]">آزمون {toFaDigits(bookmark.question.year)}</Badge>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => { setNoteDraft(bookmark.note || ''); setShowNoteEditor(!showNoteEditor); }}
              className={`p-1.5 rounded-lg transition-colors ${showNoteEditor ? 'bg-amber-500/20 text-amber-400' : 'hover:bg-muted text-muted-foreground hover:text-amber-400'}`}
              title="یادداشت"
            >
              <StickyNote className="w-4 h-4" />
            </button>
            <button
              onClick={onRemove}
              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-400 transition-colors"
              title="حذف از نشان‌شده‌ها"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Question stem */}
        <p className="text-sm sm:text-base font-medium leading-7 mb-3">{bookmark.question.stem}</p>

        {/* Choices (expandable) */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="space-y-1.5 mb-3">
                {bookmark.question.choices.map((choice, idx) => {
                  const isCorrect = idx + 1 === bookmark.question.correctChoice;
                  return (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg text-sm flex items-center gap-2 ${
                        isCorrect
                          ? 'bg-emerald-500/15 text-emerald-300 border border-[var(--gold)]/30'
                          : 'bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        isCorrect ? 'bg-emerald-500 text-white' : 'bg-muted-foreground/30'
                      }`}>
                        {(['۱', '۲', '۳', '۴'])[idx]}
                      </div>
                      <span className="flex-1">{choice}</span>
                      {isCorrect && <Brain className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </div>
                  );
                })}
                {/* Explanation */}
                <div className="bg-[var(--gold)]/5 border-r-4 border-[var(--gold)] rounded-lg p-3 mt-2">
                  <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />تشریح پاسخ
                  </p>
                  <p className="text-sm leading-7">{bookmark.question.explanation}</p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Note editor */}
        <AnimatePresence>
          {showNoteEditor && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-amber-100/10 border border-amber-500/30 rounded-xl p-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5" />یادداشت شخصی
                  </span>
                  <span className="text-[10px] text-muted-foreground">{toFaDigits(noteDraft.length)} نویسه</span>
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="یادداشت خود را بنویسید... (مثلاً: این سوال در آزمون ۱۴۰۲ هم آمده)"
                  rows={3}
                  className="w-full bg-background/60 rounded-lg p-2 text-xs resize-none border border-border focus:border-[var(--gold)] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-1.5 mt-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowNoteEditor(false)}>
                    انصراف
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSaveNote}
                    className="h-7 text-xs bg-amber-500 hover:bg-amber-600 text-white"
                  >
                    ذخیره یادداشت
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Show note as sticky if exists and editor closed */}
        {bookmark.note && !showNoteEditor && (
          <div className="bg-amber-100/10 border border-amber-500/20 rounded-lg p-2.5 mb-3 relative">
            <div className="absolute -top-1 -left-1 w-2 h-2 bg-amber-400 rounded-full" />
            <p className="text-xs text-amber-200/90 leading-6 whitespace-pre-wrap">{bookmark.note}</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">
            {formatRelativeTime(bookmark.createdAt)}
          </span>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-xs"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'بستن پاسخ' : 'نمایش پاسخ'}
            <ChevronLeft className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-90' : ''}`} />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ====== Flashcard Bookmark Card ======
function FlashcardBookmarkCard({
  bookmark, index, onRemove, onSaveNote,
}: {
  bookmark: FlashcardBookmark;
  index: number;
  onRemove: () => void;
  onSaveNote: (note: string) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteDraft, setNoteDraft] = useState(bookmark.note || '');

  const subject = bookmark.subject;
  const color = subject ? getColor(subject.color) : getColor('amber');
  const Icon = subject ? getIcon(subject.icon) : Layers;

  const handleSaveNote = () => {
    onSaveNote(noteDraft.trim());
    setShowNoteEditor(false);
  };

  return (
    <Card className="glass-card overflow-hidden card-lift relative">
      {bookmark.note && !showNoteEditor && (
        <button
          onClick={() => { setNoteDraft(bookmark.note || ''); setShowNoteEditor(true); }}
          className="absolute top-2 left-2 z-10 w-8 h-8 rounded-md bg-amber-300 text-amber-900 shadow-md spring-lift-sm flex items-center justify-center"
          title="یادداشت"
        >
          <StickyNote className="w-3.5 h-3.5" />
        </button>
      )}

      <CardContent className="p-3 sm:p-4">
        {/* Top row */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            {subject && (
              <Badge variant="outline" className={`text-[10px] ${color.text}`}>
                <Icon className="w-3 h-3 ml-1" />{subject.title}
              </Badge>
            )}
            <Badge variant="outline" className="text-[10px]">
              {bookmark.isGlobal ? 'سراسری' : 'شخصی'}
            </Badge>
            {bookmark.status === 'review' && (
              <Badge variant="secondary" className="text-[10px] bg-emerald-500/15 text-emerald-400">
                مرور شده
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => { setNoteDraft(bookmark.note || ''); setShowNoteEditor(!showNoteEditor); }}
              className={`p-1.5 rounded-lg transition-colors ${showNoteEditor ? 'bg-amber-500/20 text-amber-400' : 'hover:bg-muted text-muted-foreground hover:text-amber-400'}`}
              title="یادداشت"
            >
              <StickyNote className="w-4 h-4" />
            </button>
            <button
              onClick={onRemove}
              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-400 transition-colors"
              title="حذف"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Flip card */}
        <button
          onClick={() => setFlipped(!flipped)}
          className="w-full text-right mb-3"
        >
          <div className="bg-muted/30 border border-border rounded-xl p-3 min-h-[80px] flex items-start hover:border-[var(--gold)]/30 transition-colors">
            <div className="flex-1">
              <p className="text-[10px] text-muted-foreground mb-1">{flipped ? 'پشت کارت:' : 'روی کارت:'}</p>
              <p className="text-sm leading-7 font-medium">{flipped ? bookmark.back : bookmark.front}</p>
            </div>
            <ChevronLeft className={`w-4 h-4 text-muted-foreground transition-transform mt-1 ${flipped ? 'rotate-90' : ''}`} />
          </div>
        </button>

        {/* Note editor */}
        <AnimatePresence>
          {showNoteEditor && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-amber-100/10 border border-amber-500/30 rounded-xl p-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5" />یادداشت
                  </span>
                  <span className="text-[10px] text-muted-foreground">{toFaDigits(noteDraft.length)} نویسه</span>
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="یادداشت خود را بنویسید..."
                  rows={2}
                  className="w-full bg-background/60 rounded-lg p-2 text-xs resize-none border border-border focus:border-[var(--gold)] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-1.5 mt-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowNoteEditor(false)}>انصراف</Button>
                  <Button size="sm" onClick={handleSaveNote} className="h-7 text-xs bg-amber-500 hover:bg-amber-600 text-white">ذخیره</Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Note display */}
        {bookmark.note && !showNoteEditor && (
          <div className="bg-amber-100/10 border border-amber-500/20 rounded-lg p-2.5 mb-3 relative">
            <div className="absolute -top-1 -left-1 w-2 h-2 bg-amber-400 rounded-full" />
            <p className="text-xs text-amber-200/90 leading-6 whitespace-pre-wrap">{bookmark.note}</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
            <Clock className="w-3 h-3" />{formatRelativeTime(bookmark.bookmarkedAt)}
          </span>
          <span className="text-[10px] text-muted-foreground">
            تکرار: {toFaDigits(bookmark.repetitions)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

// ====== Legal Bookmark Card ======
function LegalBookmarkCard({
  bookmark, index, onRemove, onSaveNote, onOpen,
}: {
  bookmark: LegalBookmark;
  index: number;
  onRemove: () => void;
  onSaveNote: (note: string) => void;
  onOpen: () => void;
}) {
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteDraft, setNoteDraft] = useState(bookmark.note || '');

  const handleSaveNote = () => {
    onSaveNote(noteDraft.trim());
    setShowNoteEditor(false);
  };

  return (
    <Card className="glass-card overflow-hidden card-lift relative">
      {bookmark.note && !showNoteEditor && (
        <button
          onClick={() => { setNoteDraft(bookmark.note || ''); setShowNoteEditor(true); }}
          className="absolute top-2 left-2 z-10 w-8 h-8 rounded-md bg-amber-300 text-amber-900 shadow-md spring-lift-sm flex items-center justify-center"
          title="یادداشت"
        >
          <StickyNote className="w-3.5 h-3.5" />
        </button>
      )}

      <CardContent className="p-3 sm:p-4">
        {/* Top row */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Badge variant="outline" className="text-[10px] text-[var(--gold)] border-[var(--gold)]/30">
              <VakiloScaleIcon className="w-3 h-3 ml-1" />{bookmark.lawTitle}
            </Badge>
            <Badge variant="secondary" className="text-[10px]">ماده {toFaDigits(bookmark.articleNumber)}</Badge>
            {bookmark.category && (
              <Badge variant="outline" className="text-[10px]">{bookmark.category}</Badge>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => { setNoteDraft(bookmark.note || ''); setShowNoteEditor(!showNoteEditor); }}
              className={`p-1.5 rounded-lg transition-colors ${showNoteEditor ? 'bg-amber-500/20 text-amber-400' : 'hover:bg-muted text-muted-foreground hover:text-amber-400'}`}
              title="یادداشت"
            >
              <StickyNote className="w-4 h-4" />
            </button>
            <button
              onClick={onRemove}
              className="p-1.5 rounded-lg hover:bg-rose-500/10 text-muted-foreground hover:text-rose-400 transition-colors"
              title="حذف"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Title (if any) */}
        {bookmark.title && (
          <p className="text-xs text-muted-foreground mb-1">{bookmark.title}</p>
        )}

        {/* Article content (truncated) */}
        <p className="text-sm leading-7 mb-3 line-clamp-3">{bookmark.content}</p>

        {/* Note editor */}
        <AnimatePresence>
          {showNoteEditor && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-amber-100/10 border border-amber-500/30 rounded-xl p-3 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5" />یادداشت
                  </span>
                  <span className="text-[10px] text-muted-foreground">{toFaDigits(noteDraft.length)} نویسه</span>
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="یادداشت خود را بنویسید..."
                  rows={2}
                  className="w-full bg-background/60 rounded-lg p-2 text-xs resize-none border border-border focus:border-[var(--gold)] focus:outline-none"
                />
                <div className="flex items-center justify-end gap-1.5 mt-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setShowNoteEditor(false)}>انصراف</Button>
                  <Button size="sm" onClick={handleSaveNote} className="h-7 text-xs bg-amber-500 hover:bg-amber-600 text-white">ذخیره</Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Note display */}
        {bookmark.note && !showNoteEditor && (
          <div className="bg-amber-100/10 border border-amber-500/20 rounded-lg p-2.5 mb-3 relative">
            <div className="absolute -top-1 -left-1 w-2 h-2 bg-amber-400 rounded-full" />
            <p className="text-xs text-amber-200/90 leading-6 whitespace-pre-wrap">{bookmark.note}</p>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground flex items-center gap-1">
            <Clock className="w-3 h-3" />{formatRelativeTime(bookmark.bookmarkedAt)}
          </span>
          <Button
            size="sm"
            variant="ghost"
            onClick={onOpen}
            className="h-7 text-xs text-[var(--gold)] hover:text-[var(--gold-light)] hover:bg-[var(--gold)]/10"
          >
            پرش به ماده
            <ArrowLeft className="w-3.5 h-3.5 mr-1" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
