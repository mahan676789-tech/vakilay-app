'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { useNav } from '@/store/nav';
import { useQuizStore } from '@/store/nav';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  BookOpen, ChevronLeft, CheckCircle2, Circle, ArrowLeft,
  GraduationCap, Zap, Clock, Brain, Trophy, ChevronDown,
} from 'lucide-react';
import {getIcon, toFaDigits } from '@/lib/icons'
import SloshGauge from '@/components/react-bits/SloshGauge';

interface SubjectDetail {
  subject: {
    id: string;
    slug: string;
    title: string;
    description: string;
    icon: string;
    color: string;
    totalTopics: number;
    readTopics: number;
    progress: number;
    topics: Topic[];
  };
}

interface Topic {
  id: string;
  title: string;
  description: string;
  order: number;
  chapter?: string | null;
  chapterDesc?: string | null;
  chapterOrder?: number;
  duration: number;
  questionCount: number;
  isRead: boolean;
  correctCount: number;
  totalAnswered: number;
  masteryLevel: number;
}

export function SubjectDetailView({ slug }: { slug: string }) {
  const setView = useNav((s) => s.setView);
  const startQuiz = useQuizStore((s) => s.startQuiz);
  const [data, setData] = useState<SubjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [startingQuiz, setStartingQuiz] = useState<string | null>(null);
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(new Set());
  const defaultExpandedRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/subjects/${slug}`)
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [slug]);

  // Group topics by chapter (سرفصل) preserving chapter order, then topic order
  const chapters: Array<{ key: string; title: string; desc: string; order: number; topics: Topic[] }> = useMemo(() => {
    if (!data) return [];
    const list: Array<{ key: string; title: string; desc: string; order: number; topics: Topic[] }> = [];
    for (const t of data.subject.topics) {
      const key = t.chapter || '';
      let ch = list.find((c) => c.key === key);
      if (!ch) {
        ch = { key, title: t.chapter || '', desc: t.chapterDesc || '', order: t.chapterOrder ?? 999, topics: [] };
        list.push(ch);
      }
      ch.topics.push(t);
    }
    list.sort((a, b) => a.order - b.order);
    return list;
  }, [data]);

  // Default: first chapter starts expanded (guides the user in)
  useEffect(() => {
    if (defaultExpandedRef.current || chapters.length === 0) return;
    defaultExpandedRef.current = true;
    setExpandedChapters(new Set([chapters[0].key]));
  }, [chapters]);

  const toggleChapter = (key: string) => {
    setExpandedChapters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const startSubjectQuiz = async () => {
    if (!data) return;
    setStartingQuiz('subject');
    try {
      const r = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: data.subject.id,
          mode: 'subject',
          questionCount: 10,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');
      startQuiz({
        attemptId: result.attemptId,
        questions: result.questions,
        mode: 'subject',
        title: `آزمون جامع: ${data.subject.title}`,
      });
      setView({ name: 'dashboard' });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStartingQuiz(null);
    }
  };

  const startTopicQuiz = async (topic: Topic) => {
    setStartingQuiz(topic.id);
    try {
      const r = await fetch('/api/quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: topic.id,
          mode: 'topic',
          questionCount: topic.questionCount,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');
      startQuiz({
        attemptId: result.attemptId,
        questions: result.questions,
        mode: 'topic',
        title: `آزمون: ${topic.title}`,
      });
      setView({ name: 'dashboard' });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStartingQuiz(null);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-16 rounded-2xl" />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const s = data.subject;
  const Icon = getIcon(s.icon);
  const totalQuestions = s.topics.reduce((acc, t) => acc + t.questionCount, 0);
  const hasChapters = chapters.some((c) => c.title);

  const renderTopicCard = (topic: Topic, idx: number) => (
    <Card key={topic.id} className="card-lift hover:border-primary/30 overflow-hidden">
      <CardContent className="p-0">
        <div className="flex items-stretch">
          {/* Order badge / read state — gold circle with checkmark when read */}
          <div className={`w-14 sm:w-16 flex flex-col items-center justify-center shrink-0 ${
            topic.isRead ? '' : 'bg-muted/40'
          }`}>
            {topic.isRead ? (
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center"
                style={{
                  background: 'var(--grad-gold)',
                  boxShadow: '0 4px 12px -2px rgba(183,166,246,0.40), inset 0 1px 0 rgba(255,255,255,0.25)',
                }}>
                <CheckCircle2 className="w-6 h-6 text-[var(--navy)]" strokeWidth={2.5} />
              </div>
            ) : (
              <span className="text-2xl font-bold text-muted-foreground">
                {toFaDigits(idx + 1)}
              </span>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 p-4 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-1">
              <h3 className="font-bold text-base truncate">{topic.title}</h3>
              <Badge variant="outline" className="text-[10px] shrink-0">
                {toFaDigits(topic.questionCount)} سوال
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-1 mb-3">
              {topic.description}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => setView({ name: 'lesson', topicId: topic.id })}
              >
                <BookOpen className="w-3.5 h-3.5 ml-1" />
                {topic.isRead ? 'مرور درس' : 'خواندن درس'}
              </Button>
              <Button
                size="sm"
                className="h-8 text-xs bg-primary hover:bg-primary/90"
                disabled={startingQuiz === topic.id || topic.questionCount === 0}
                onClick={() => startTopicQuiz(topic)}
              >
                {startingQuiz === topic.id ? '...' : (
                  <>
                    <Brain className="w-3.5 h-3.5 ml-1" />
                    آزمون مبحث
                  </>
                )}
              </Button>

              {topic.totalAnswered > 0 && (
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground mr-auto">
                  <span>تسلط:</span>
                  <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        topic.masteryLevel >= 70 ? 'bg-emerald-500' :
                        topic.masteryLevel >= 40 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${topic.masteryLevel}%` }}
                    />
                  </div>
                  <span className="font-medium">{toFaDigits(topic.masteryLevel)}٪</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-5">
      {/* Header — brand navy hero: readable in BOTH light and dark modes */}
      <Card className="subject-hero relative overflow-hidden border-0 text-white shadow-xl">
        <div className="absolute inset-0 opacity-20" style={{
          backgroundImage: 'radial-gradient(circle at 80% 30%, rgba(255,255,255,0.4) 0%, transparent 50%)',
        }} />
        <CardContent className="relative p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="subject-hero-icon w-16 h-16 rounded-2xl flex items-center justify-center shrink-0">
              <Icon className="w-8 h-8" />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold mb-2">{s.title}</h1>
              <p className="text-white/90 text-sm leading-relaxed mb-3">{s.description}</p>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="bg-white/20 text-white border-0 hover:bg-white/30">
                  <BookOpen className="w-3 h-3 ml-1" />
                  {toFaDigits(s.totalTopics)} مبحث
                </Badge>
                <Badge className="bg-white/20 text-white border-0 hover:bg-white/30">
                  <Brain className="w-3 h-3 ml-1" />
                  {toFaDigits(totalQuestions)} سوال
                </Badge>
                <Badge className="bg-white/20 text-white border-0 hover:bg-white/30">
                  <Clock className="w-3 h-3 ml-1" />
                  حدود {toFaDigits(s.topics.reduce((a, t) => a + t.duration, 0))} دقیقه
                </Badge>
              </div>
            </div>
            {/* v27 — گیج آب‌مانندی SloshGauge ری‌اکت‌بیتس: درصد مطالعهٔ درس با مایع بنفش */}
            <SloshGauge
              value={s.progress}
              width={70}
              height={122}
              radius={16}
              ticks={4}
              unit="٪"
              liquidColor="#B7A6F6"
              glassColor="rgba(255,255,255,0.14)"
              ariaLabel={`پیشرفت مطالعه ${s.title}`}
              className="shrink-0 hidden min-[400px]:block"
            />
          </div>
        </CardContent>
      </Card>

      {/* Subject-level test */}
      <Card>
        <CardContent className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-lg shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-base">آزمون جامع درس</h3>
            <p className="text-xs text-muted-foreground">۱۰ سوال از تمامی مباحث این درس، با احتساب امتیاز اضافی</p>
          </div>
          <Button
            onClick={startSubjectQuiz}
            disabled={startingQuiz === 'subject'}
            className="bg-gradient-to-l from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700"
          >
            {startingQuiz === 'subject' ? 'در حال آماده‌سازی...' : 'شروع آزمون'}
            {startingQuiz !== 'subject' && <ArrowLeft className="w-4 h-4 mr-1" />}
          </Button>
        </CardContent>
      </Card>

      {/* Topics list — grouped by curriculum chapters (سرفصل) */}
      <div>
        <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-primary" />
          {hasChapters ? 'سرفصل‌های درس' : 'مباحث درس'}
        </h2>

        {hasChapters ? (
          <div className="space-y-3">
            {chapters.map((ch) => {
              const chRead = ch.topics.filter((t) => t.isRead).length;
              const chProgress = ch.topics.length > 0 ? Math.round((chRead / ch.topics.length) * 100) : 0;
              const isOpen = expandedChapters.has(ch.key);
              return (
                <div key={ch.key || 'misc'} className="rounded-2xl border border-border overflow-hidden bg-card/40">
                  {/* Chapter header — click to expand/collapse the مباحث */}
                  <button
                    onClick={() => toggleChapter(ch.key)}
                    className="w-full flex items-center gap-3 p-4 text-right hover:bg-muted/40 transition-colors"
                  >
                    <div
                      className="h-9 px-3 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0"
                      style={{ background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: '0 3px 10px -2px rgba(183,166,246,0.45)' }}
                    >
                      {ch.title}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate">{ch.desc || 'سرفصل'}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-muted-foreground shrink-0">{toFaDigits(ch.topics.length)} مبحث</span>
                        <div className="flex-1 h-1 rounded-full overflow-hidden max-w-[120px]" style={{ background: 'var(--grad-gold-soft)' }}>
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${chProgress}%`, background: 'var(--grad-gold)' }} />
                        </div>
                        <span className="text-[10px] font-bold tabular-nums shrink-0" style={{ color: 'var(--gold)' }}>
                          {toFaDigits(chRead)}/{toFaDigits(ch.topics.length)}
                        </span>
                      </div>
                    </div>
                    <ChevronDown className={`w-5 h-5 shrink-0 text-muted-foreground transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {/* مباحث inside the chapter — visible when expanded */}
                  {isOpen && (
                    <div className="px-3 pb-3 pt-1 space-y-3 border-t border-border/60">
                      <div className="pt-2 space-y-3">
                        {ch.topics.map(renderTopicCard)}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {s.topics.map(renderTopicCard)}
          </div>
        )}
      </div>

      <div className="text-center text-xs text-muted-foreground pt-2">
        برای هر مبحث ابتدا درس را بخوانید و سپس آزمون مبحث را بدهید تا بیشترین امتیاز را کسب کنید
      </div>
    </div>
  );
}
