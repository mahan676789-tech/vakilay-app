'use client';

import { useEffect, useState, useCallback } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import {
  Brain, Clock, Zap, Target, RefreshCw, Check, X, AlertCircle,
  Sparkles, TrendingUp, BookOpen, ChevronLeft, Award,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor, DIFFICULTY_LABELS } from '@/lib/icons';

interface ReviewQuestion {
  id: string;
  questionId: string;
  isNew: boolean;
  ease: number;
  interval: number;
  repetitions: number;
  lapses: number;
  status: string;
  question: {
    id: string;
    stem: string;
    choices: string[];
    correctChoice: number;
    explanation: string;
    hint?: string | null;
    difficulty: string;
    year?: string | null;
    tags?: string | null;
    topic: {
      title: string;
      subject: {
        title: string;
        color: string;
        icon: string;
        slug: string;
      };
    };
  };
}

interface ReviewStats {
  totalItems: number;
  dueToday: number;
  dueTomorrow: number;
  learnedItems: number;
  learningItems: number;
  relearningItems: number;
  retentionRate: number;
}

const QUALITY_OPTIONS = [
  { value: 0, label: 'فراموش کردم', short: 'دوباره', color: 'rose', icon: X },
  { value: 3, label: 'سخت بود', short: 'سخت', color: 'amber', icon: AlertCircle },
  { value: 4, label: 'خوب بود', short: 'خوب', color: 'sky', icon: Check },
  { value: 5, label: 'آسان بود', short: 'آسان', color: 'emerald', icon: Sparkles },
];

/* ═══ v13: ادامهٔ ناتمام‌ها — اثر زایگارنیک: کارهای ناتمام در ذهن می‌مانند؛
    نقطه‌های کنترلی پاس‌نشده و درس‌های نیمه‌خوانده اول دیده می‌شوند ═══ */
interface UnfinishedData {
  checkpoints: Array<{ id: string; title: string; station: string | null; topicId: string; topicTitle: string; subjectTitle: string }>;
  halfReadTopics: Array<{ topicId: string; title: string; subjectTitle: string; masteryLevel: number }>;
}

export function UnfinishedCard() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<UnfinishedData | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const r = await fetch('/api/unfinished');
        const d = await r.json();
        if (active) setData({ checkpoints: d.checkpoints || [], halfReadTopics: d.halfReadTopics || [] });
      } catch {
        if (active) setData({ checkpoints: [], halfReadTopics: [] });
      }
    })();
    return () => { active = false; };
  }, []);

  if (!data) {
    return (
      <Card><CardContent className="p-4"><Skeleton className="h-14 w-full" /></CardContent></Card>
    );
  }
  if (!data.checkpoints.length && !data.halfReadTopics.length) return null;

  const total = data.checkpoints.length + data.halfReadTopics.length;
  return (
    <Card className="border-[var(--gold)]/35 bg-gradient-to-b from-[var(--gold)]/8 to-transparent">
      <CardContent className="p-4 sm:p-5">
        <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-1">
          <Target className="w-4 h-4 text-[var(--gold)]" />
          ادامهٔ ناتمام‌ها
          <Badge variant="outline" className="text-[10px] tabular-nums">{toFaDigits(total)} مورد</Badge>
        </h3>
        <p className="text-[11px] text-muted-foreground mb-3">
          این‌ها را نصفه رها کردی — هرچه به هدف نزدیک‌تر شویم، تلاش آسان‌تر می‌شود. همین حالا ادامه‌شان بده.
        </p>
        <div className="space-y-2">
          {data.checkpoints.map((c) => (
            <div key={c.id} className="rounded-xl border border-border/70 bg-background/50 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">{c.station ? `${c.station} · ` : ''}{c.title}</p>
                <p className="text-[10px] text-muted-foreground truncate">نقطهٔ کنترلی پاس‌نشده · {c.subjectTitle} · {c.topicTitle}</p>
              </div>
              <Button
                size="sm"
                className="h-8 text-xs shrink-0 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold"
                onClick={() => setView({ name: 'lesson', topicId: c.topicId })}
              >
                ادامه <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
            </div>
          ))}
          {data.halfReadTopics.map((t) => (
            <div key={t.topicId} className="rounded-xl border border-border/70 bg-background/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{t.title}</p>
                  <p className="text-[10px] text-muted-foreground truncate">درس نیمه‌خوانده · {t.subjectTitle}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs shrink-0"
                  onClick={() => setView({ name: 'lesson', topicId: t.topicId })}
                >
                  ادامهٔ درس <ChevronLeft className="w-3.5 h-3.5" />
                </Button>
              </div>
              {t.masteryLevel > 0 && (
                <div className="flex items-center gap-2 mt-2">
                  <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, t.masteryLevel)}%`, background: 'var(--grad-gold)' }} />
                  </div>
                  <span className="text-[9px] text-muted-foreground tabular-nums">{toFaDigits(Math.min(100, t.masteryLevel))}٪</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ═══ نقاط ضعف — بخش‌هایی که در نقطهٔ کنترلی ضعیف بودی؛ برای مرور هفتهٔ بعد ═══ */
interface WeakPointItem {
  id: string;
  sectionTitle: string;
  note: string | null;
  dueAt: string;
  topicId: string;
  topicTitle: string;
  subjectTitle: string;
}

export function WeakPointsCard({ onChange }: { onChange?: () => void }) {
  const setView = useNav((s) => s.setView);
  const [items, setItems] = useState<WeakPointItem[] | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const r = await fetch('/api/weak-points');
        const d = await r.json();
        if (active) setItems(d.items || []);
      } catch {
        if (active) setItems([]);
      }
    })();
    return () => { active = false; };
  }, []);

  const resolve = async (id: string) => {
    try {
      await fetch('/api/weak-points/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      setItems((prev) => (prev || []).filter((w) => w.id !== id));
      toast.success('مرور شد — این بخش از نقاط ضعف حذف شد');
      onChange?.();
    } catch {
      toast.error('خطا در ثبت');
    }
  };

  if (items === null) {
    return (
      <Card><CardContent className="p-4"><Skeleton className="h-16 w-full" /></CardContent></Card>
    );
  }
  if (!items.length) return null;

  return (
    <Card className="border-[var(--gold)]/35 bg-gradient-to-b from-[var(--gold)]/8 to-transparent">
      <CardContent className="p-4 sm:p-5">
        <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-1">
          <AlertCircle className="w-4 h-4 text-[var(--gold)]" />
          نقاط ضعف تو
          <Badge variant="outline" className="text-[10px] tabular-nums">{toFaDigits(items.length)} بخش</Badge>
        </h3>
        <p className="text-[11px] text-muted-foreground mb-3">
          این بخش‌ها هنوز کامل جا نیفتاده‌اند — یک مرور دیگر لازم دارند؛ مطمئن باش این‌بار بهتر جواب می‌دهی.
        </p>
        <div className="space-y-2">
          {items.map((w) => (
            <div key={w.id} className="rounded-xl border border-border/70 bg-background/50 p-3">
              <div className="flex items-start justify-between gap-2 mb-1.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold truncate">{w.sectionTitle}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{w.subjectTitle} · {w.topicTitle}</p>
                </div>
                <Badge variant="outline" className="text-[9px] shrink-0 border-[var(--gold)]/40 text-[var(--gold)]">
                  مرور: هفتهٔ بعد
                </Badge>
              </div>
              {w.note && <p className="text-[11px] leading-6 text-muted-foreground mb-2">{w.note}</p>}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="h-8 text-xs bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold"
                  onClick={() => setView({ name: 'lesson', topicId: w.topicId })}
                >
                  <BookOpen className="w-3.5 h-3.5" /> مرور درس
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => resolve(w.id)}>
                  <Check className="w-3.5 h-3.5" /> مرور شد
                </Button>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ReviewView() {
  const setView = useNav((s) => s.setView);
  const [questions, setQuestions] = useState<ReviewQuestion[]>([]);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0, xpEarned: 0 });

  const loadData = useCallback(async () => {
    try {
      const [nextRes, statsRes] = await Promise.all([
        fetch('/api/review/next').catch(() => ({ json: async () => ({ questions: [] }) } as Response)),
        fetch('/api/review/stats').catch(() => ({ json: async () => null } as Response)),
      ]);
      const next = await nextRes.json();
      const statsData = await statsRes.json();
      setQuestions(next.questions || []);
      setStats(statsData);
    } catch {
      // network error - show empty state
      setQuestions([]);
      setStats(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitReview = async (quality: number) => {
    const current = questions[currentIndex];
    if (!current || submitting) return;

    setSubmitting(true);
    const isCorrect = quality >= 3;

    try {
      const r = await fetch('/api/review/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionId: current.questionId,
          quality,
          isCorrect,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');

      setSessionStats((s) => ({
        correct: s.correct + (isCorrect ? 1 : 0),
        total: s.total + 1,
        xpEarned: s.xpEarned + (result.xpEarned || 0),
      }));

      if (isCorrect) {
        toast.success(`+${result.xpEarned} امتیاز · مرور بعدی: ${toFaDigits(result.nextInterval)} روز بعد`, {
          duration: 2000,
        });
      } else {
        toast.info('این سوال فردا دوباره مرور می‌شود', { duration: 2000 });
      }

      // Move to next question
      setShowAnswer(false);
      setCurrentIndex((i) => i + 1);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  // All reviews done
  if (currentIndex >= questions.length) {
    return (
      <div className="space-y-5">
        <Card className="relative overflow-hidden border-0 bg-[var(--navy)] text-white shadow-xl">
          <div className="absolute inset-0 opacity-20 bg-pattern" />
          <CardContent className="relative p-6 sm:p-8 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/30 mb-4 pop-in">
              <Check className="w-10 h-10" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">مرور امروز تمام شد!</h1>
            <p className="text-white/80 text-sm mb-4">
              {toFaDigits(sessionStats.correct)} از {toFaDigits(sessionStats.total)} پاسخ صحیح
            </p>
            <div className="grid grid-cols-3 gap-3 max-w-sm mx-auto">
              <div className="bg-white/15 rounded-xl p-3">
                <p className="text-2xl font-bold tabular-nums">{toFaDigits(sessionStats.correct)}</p>
                <p className="text-[10px] text-white/80">پاسخ صحیح</p>
              </div>
              <div className="bg-white/15 rounded-xl p-3">
                <p className="text-2xl font-bold tabular-nums">{toFaDigits(sessionStats.total)}</p>
                <p className="text-[10px] text-white/80">کل مرور</p>
              </div>
              <div className="bg-white/15 rounded-xl p-3">
                <p className="text-2xl font-bold tabular-nums">+{toFaDigits(sessionStats.xpEarned)}</p>
                <p className="text-[10px] text-white/80">امتیاز</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {stats && (
          <Card>
            <CardContent className="p-4 sm:p-5">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-3">
                <TrendingUp className="w-4 h-4 text-primary" />
                آمار مرور شما
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatBox label="مجموع سوالات" value={toFaDigits(stats.totalItems)} icon={BookOpen} />
                <StatBox label="یاد گرفته‌شده" value={toFaDigits(stats.learnedItems)} icon={Check} />
                <StatBox label="در حال یادگیری" value={toFaDigits(stats.learningItems)} icon={Brain} />
                <StatBox label="نرخ یادآوری" value={`${toFaDigits(stats.retentionRate)}٪`} icon={Award} />
              </div>
            </CardContent>
          </Card>
        )}

        <UnfinishedCard />

        <WeakPointsCard />

        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => setView({ name: 'dashboard' })}>
            بازگشت به خانه
          </Button>
          <Button onClick={() => setView({ name: 'subjects' })}>
            ادامه مطالعه
          </Button>
        </div>
      </div>
    );
  }

  const current = questions[currentIndex];
  if (!current || !current.question) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        <UnfinishedCard />
        <WeakPointsCard />
        <Card><CardContent className="p-8 text-center text-muted-foreground">سوالی برای نمایش نیست</CardContent></Card>
      </div>
    );
  }
  const q = current.question;
  const subjectIconName = q?.topic?.subject?.icon;
  const subjectColorName = q?.topic?.subject?.color;
  const SubjectIcon = getIcon(subjectIconName);
  const color = getColor(subjectColorName);
  const progress = ((currentIndex) / questions.length) * 100;

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Header with stats */}
      <Card className={`sticky top-16 z-20 border-0 bg-background/95 backdrop-blur-xl shadow-sm`}>
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              <RefreshCw className="w-4 h-4 text-primary shrink-0" />
              <span className="text-sm font-bold truncate">مرور فاصله‌دار</span>
              {current.isNew && (
                <Badge variant="outline" className="text-[9px] text-rose-600 border-rose-300 shrink-0">
                  جدید
                </Badge>
              )}
            </div>
            <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
              {toFaDigits(currentIndex + 1)} / {toFaDigits(questions.length)}
            </span>
          </div>
          <Progress value={progress} className="h-1.5" />
        </CardContent>
      </Card>

      {/* Session stats */}
      {sessionStats.total > 0 && (
        <Card className="bg-muted/30">
          <CardContent className="p-3 flex items-center justify-around text-xs">
            <div className="text-center">
              <p className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {toFaDigits(sessionStats.correct)}
              </p>
              <p className="text-[10px] text-muted-foreground">صحیح</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {toFaDigits(sessionStats.total - sessionStats.correct)}
              </p>
              <p className="text-[10px] text-muted-foreground">اشتباه</p>
            </div>
            <div className="text-center">
              <p className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                +{toFaDigits(sessionStats.xpEarned)}
              </p>
              <p className="text-[10px] text-muted-foreground">امتیاز</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Question card */}
      <Card>
        <CardContent className="p-4 sm:p-7">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
              {toFaDigits(currentIndex + 1)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <SubjectIcon className={`w-3.5 h-3.5 ${color.text} shrink-0`} />
                <span className="text-[10px] sm:text-xs text-muted-foreground truncate">{q?.topic?.subject?.title || 'نامشخص'}</span>
                <span className="text-[10px] text-muted-foreground">·</span>
                <span className="text-[10px] sm:text-xs text-muted-foreground truncate">{q?.topic?.title || ''}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap mb-2">
                {q.year && (
                  <Badge variant="outline" className="text-[10px]">آزمون {q.year}</Badge>
                )}
                <Badge variant="secondary" className={`text-[10px] ${DIFFICULTY_LABELS[q.difficulty]?.class || ''}`}>
                  {DIFFICULTY_LABELS[q.difficulty]?.label || q.difficulty}
                </Badge>
                {!current.isNew && (
                  <Badge variant="outline" className="text-[10px]">
                    <Clock className="w-3 h-3 ml-0.5" />
                    فاصله: {toFaDigits(current.interval)} روز
                  </Badge>
                )}
                {!current.isNew && current.repetitions > 0 && (
                  <Badge variant="outline" className="text-[10px]">
                    تکرار: {toFaDigits(current.repetitions)}
                  </Badge>
                )}
              </div>
              <p className="text-base sm:text-lg leading-8 font-medium">{q.stem}</p>
            </div>
          </div>

          {/* Show answer mode */}
          {showAnswer ? (
            <div className="space-y-2.5 slide-up-fade">
              <p className="text-xs text-muted-foreground mb-2">پاسخ صحیح:</p>
              {q.choices.map((choice, idx) => {
                const isCorrect = idx + 1 === q.correctChoice;
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
                      isCorrect
                        ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-[var(--gold)]/30'
                        : 'bg-muted/50 text-muted-foreground'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      isCorrect ? 'bg-emerald-500 text-white' : 'bg-muted-foreground/30'
                    }`}>
                      {(['۱', '۲', '۳', '۴'])[idx]}
                    </div>
                    <span className="flex-1">{choice}</span>
                    {isCorrect && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                  </div>
                );
              })}
              <div className="bg-primary/5 dark:bg-primary/10 border-r-4 border-primary rounded-lg p-3 mt-3">
                <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                  <BookOpen className="w-3 h-3" />
                  تشریح پاسخ
                </p>
                <p className="text-sm leading-7">{q.explanation}</p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {q.choices.map((choice, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg text-sm flex items-center gap-2 bg-muted/40 text-muted-foreground"
                >
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 bg-muted-foreground/30">
                    {(['۱', '۲', '۳', '۴'])[idx]}
                  </div>
                  <span className="flex-1">{choice}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action buttons */}
      {!showAnswer ? (
        <Button
          size="lg"
          className="w-full h-14 text-base bg-primary"
          onClick={() => setShowAnswer(true)}
        >
          <Brain className="w-5 h-5 ml-2" />
          نمایش پاسخ
        </Button>
      ) : (
        <Card>
          <CardContent className="p-3 sm:p-4">
            <p className="text-xs text-muted-foreground mb-2 text-center">
              پاسخ را چقدر خوب یادآوری کردید؟
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {QUALITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const color = getColor(opt.color);
                return (
                  <button
                    key={opt.value}
                    onClick={() => submitReview(opt.value)}
                    disabled={submitting}
                    className={`p-3 rounded-xl border-2 transition-all spring-lift flex flex-col items-center gap-1 ${color.border} ${color.bgLight} disabled:opacity-50`}
                  >
                    <Icon className={`w-5 h-5 ${color.text}`} />
                    <span className={`text-xs font-bold ${color.text}`}>{opt.short}</span>
                    <span className="text-[10px] text-muted-foreground">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Info about SM-2 */}
      {currentIndex === 0 && !showAnswer && (
        <Card className="bg-muted/30">
          <CardContent className="p-4 text-center">
            <p className="text-xs text-muted-foreground leading-6">
              این سوالات بر اساس الگوریتم <strong>SM-2</strong> برای مرور فاصله‌دار انتخاب شده‌اند.
              هر چه بهتر جواب بدهید، دفعه بعد دیرتر این سوال را مرور خواهید کرد.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function StatBox({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: string }) {
  return (
    <div className="bg-muted/40 rounded-xl p-3 text-center">
      <Icon className="w-5 h-5 mx-auto mb-1 text-primary" />
      <p className="text-lg font-bold tabular-nums">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}</p>
    </div>
  );
}
