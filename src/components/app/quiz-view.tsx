'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { useQuizStore } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Clock, ChevronLeft, ChevronRight, X, CheckCircle2, AlertCircle, Trophy,
  Bookmark, Lightbulb, Brain, Award,
} from 'lucide-react';
import { toFaDigits } from '@/lib/icons';

export function QuizView() {
  const {
    attemptId,
    questions,
    currentIndex,
    answers,
    bookmarks,
    hintsUsed,
    startTime,
    timeLimitSec,
    isExam,
    setTitle,
    setAnswer,
    toggleBookmark,
    revealHint,
    setCurrentIndex,
    reset,
  } = useQuizStore();
  const setView = useNav((s) => s.setView);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showHint, setShowHint] = useState(false);

  // Live timer
  useEffect(() => {
    if (!startTime) return;
    const t = setInterval(() => {
      const sec = Math.floor((Date.now() - startTime) / 1000);
      setElapsedSec(sec);
      // Auto-submit when time runs out for exam
      if (timeLimitSec && sec >= timeLimitSec) {
        clearInterval(t);
        toast.warning('زمان آزمون به پایان رسید — آزمون به صورت خودکار ثبت شد');
        submit();
      }
    }, 1000);
    return () => clearInterval(t);
  }, [startTime, timeLimitSec]);

  // NOTE: no redirect-to-dashboard effect here. After submit() the quiz store is
  // reset (attemptId -> null) while the view switches to quiz-result; an effect
  // reacting to a null attemptId would race with the result navigation and kick
  // the user back to the dashboard. The early return below already handles the
  // no-attempt case safely.

  // Reset hint display when question changes
  useEffect(() => {
    setShowHint(false);
  }, [currentIndex]);

  if (!attemptId || questions.length === 0) {
    return null;
  }

  const q = questions[currentIndex];
  const selectedAnswer = answers[q.id];
  const isBookmarked = !!bookmarks[q.id];
  const hintUsed = !!hintsUsed[q.id];
  const answeredCount = Object.values(answers).filter((v) => v !== null && v !== undefined).length;
  const progress = (answeredCount / questions.length) * 100;

  const formatTime = (sec: number) => {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m.toString().padStart(2, '0')}:${r.toString().padStart(2, '0')}`;
  };

  const remainingSec = timeLimitSec ? Math.max(0, timeLimitSec - elapsedSec) : null;
  const isLowTime = remainingSec !== null && remainingSec < 60;
  const isVeryLowTime = remainingSec !== null && remainingSec < 30;

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      // Get fresh state from the store (avoid stale closure)
      const freshState = useQuizStore.getState();
      const currentAnswers = freshState.answers;
      const currentBookmarks = freshState.bookmarks;
      const payload = {
        attemptId: freshState.attemptId,
        answers: freshState.questions.map((qq) => ({
          questionId: qq.id,
          selectedChoice: currentAnswers[qq.id] ?? null,
          timeSpentSec: Math.floor(elapsedSec / freshState.questions.length),
          bookmarked: !!currentBookmarks[qq.id],
        })),
      };
      const r = await fetch('/api/quiz/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا در ثبت آزمون');
      // Save bookmarks to backend
      for (const [qId, isBm] of Object.entries(currentBookmarks)) {
        if (isBm) {
          await fetch('/api/bookmarks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ questionId: qId, action: 'add' }),
          });
        }
      }
      freshState.reset();
      setView({ name: 'quiz-result', attemptId: freshState.attemptId! });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  }

  const unanswered = questions.length - answeredCount;

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Top bar with progress and timer */}
      <Card className={`sticky top-16 z-20 border-0 bg-background/95 backdrop-blur-xl shadow-sm ${
        isVeryLowTime ? 'ring-2 ring-rose-500' : isLowTime ? 'ring-1 ring-amber-500' : ''
      }`}>
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              {isExam ? (
                <Brain className="w-4 h-4 text-orange-500 shrink-0" />
              ) : (
                <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <h2 className="font-bold text-sm truncate">{setTitle || 'آزمون'}</h2>
              {isExam && (
                <Badge variant="outline" className="text-[10px] border-orange-300 text-orange-700 dark:text-orange-400 shrink-0">
                  شبیه‌ساز
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {remainingSec !== null ? (
                <div className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg font-mono tabular-nums font-bold ${
                  isVeryLowTime ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 animate-pulse' :
                  isLowTime ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' :
                  'bg-muted'
                }`}>
                  <Clock className="w-3.5 h-3.5" />
                  {formatTime(remainingSec)}
                </div>
              ) : (
                <div className="flex items-center gap-1 text-xs px-2 py-1 rounded-lg bg-muted font-mono tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {formatTime(elapsedSec)}
                </div>
              )}
              <button
                onClick={() => {
                  if (confirm('آیا از خروج بدون ثبت آزمون مطمئنید؟')) {
                    reset();
                    setView({ name: 'dashboard' });
                  }
                }}
                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground"
                aria-label="خروج"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Progress value={progress} className="h-1.5 flex-1" />
            <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
              {toFaDigits(currentIndex + 1)} / {toFaDigits(questions.length)}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Question card */}
      <Card>
        <CardContent className="p-5 sm:p-7">
          <div className="flex items-start gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-sm shrink-0">
              {toFaDigits(currentIndex + 1)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                {q.year && (
                  <Badge variant="outline" className="text-[10px]">
                    آزمون {q.year}
                  </Badge>
                )}
                {isExam && q.subjectTitle && (
                  <Badge variant="outline" className="text-[10px]">
                    {q.subjectTitle}
                  </Badge>
                )}
                <button
                  onClick={() => toggleBookmark(q.id)}
                  className={`p-1 rounded hover:bg-muted transition-colors ${isBookmarked ? 'text-amber-500' : 'text-muted-foreground'}`}
                  title="نشانه‌گذاری برای مرور بعدی"
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                </button>
              </div>
              <p className="text-base sm:text-lg leading-8 font-medium">{q.stem}</p>

              {/* Hint */}
              {q.hint && (
                <div className="mt-3">
                  {hintUsed ? (
                    <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2 slide-up-fade">
                      <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{q.hint}</span>
                    </div>
                  ) : (
                    <button
                      onClick={() => { revealHint(q.id); setShowHint(true); }}
                      className="text-xs text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      نمایش راهنمایی
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Choices */}
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((choiceNum) => {
              const choiceText = q[`choice${choiceNum}` as keyof typeof q] as string;
              const isSelected = selectedAnswer === choiceNum;
              return (
                <button
                  key={choiceNum}
                  onClick={() => setAnswer(q.id, choiceNum)}
                  className={`w-full text-right p-4 rounded-xl border-2 transition-all spring-lift flex items-center gap-3 ${
                    isSelected
                      ? 'border-primary bg-primary/5 shadow-sm'
                      : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  }`}>
                    {(['۱', '۲', '۳', '۴'])[choiceNum - 1]}
                  </div>
                  <span className="flex-1 text-sm sm:text-base leading-7">{choiceText}</span>
                  {isSelected && <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Skip / Clear answer */}
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => setAnswer(q.id, null)}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              پاک کردن انتخاب
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
          disabled={currentIndex === 0}
        >
          <ChevronRight className="w-4 h-4" />
          قبلی
        </Button>

        {currentIndex < questions.length - 1 ? (
          <Button
            onClick={() => setCurrentIndex(currentIndex + 1)}
            className="bg-primary"
          >
            بعدی
            <ChevronLeft className="w-4 h-4" />
          </Button>
        ) : (
          <Button
            onClick={submit}
            disabled={submitting}
            className="font-bold text-sm sm:text-base px-6 h-11 text-[var(--navy)] hover:opacity-90 hover:text-[var(--navy)] transition-opacity"
            style={{ background: 'var(--grad-gold)', boxShadow: 'var(--shadow-gold)' }}
          >
            {submitting ? 'در حال ثبت...' : (
              <>
                ثبت آزمون
                <CheckCircle2 className="w-5 h-5 mr-1" strokeWidth={2.5} />
              </>
            )}
          </Button>
        )}
      </div>

      {/* Question palette */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-2.5">
            <p className="text-xs text-muted-foreground">
              نقشه سوالات — <span className="font-medium text-foreground">{toFaDigits(answeredCount)} پاسخ داده شده</span>
              {unanswered > 0 && <span className="text-amber-600 mr-1">({toFaDigits(unanswered)} بدون پاسخ)</span>}
            </p>
            {Object.values(bookmarks).filter(Boolean).length > 0 && (
              <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">
                <Bookmark className="w-3 h-3 ml-1 fill-current" />
                {toFaDigits(Object.values(bookmarks).filter(Boolean).length)} نشان‌شده
              </Badge>
            )}
          </div>
          <div className="grid grid-cols-8 sm:grid-cols-10 gap-1.5">
            {questions.map((qq, idx) => {
              const isAnswered = answers[qq.id] !== undefined && answers[qq.id] !== null;
              const isCurrent = idx === currentIndex;
              const isBm = !!bookmarks[qq.id];
              return (
                <button
                  key={qq.id}
                  onClick={() => setCurrentIndex(idx)}
                  className={`aspect-square rounded-lg text-xs font-bold transition-all flex items-center justify-center relative ${
                    isCurrent
                      ? 'bg-primary text-primary-foreground ring-2 ring-primary/30 scale-110'
                      : isAnswered
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                        : 'bg-muted text-muted-foreground hover:bg-muted/70'
                  }`}
                  aria-label={`سوال ${toFaDigits(idx + 1)}`}
                >
                  {toFaDigits(idx + 1)}
                  {isBm && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })}
          </div>
          {unanswered > 0 && currentIndex === questions.length - 1 && (
            <div className="mt-3 flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 p-2 rounded-lg">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{toFaDigits(unanswered)} سوال بدون پاسخ باقی مانده است — می‌توانید آزمون را ثبت کنید یا به سوالات برگردید</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Exam bonus info */}
      {isExam && (
        <Card className="bg-orange-50 dark:bg-orange-950/20 border-orange-200 dark:border-violet-500/30">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-500 text-white flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="text-xs">
              <p className="font-medium text-orange-900 dark:text-orange-100">پاداش آزمون شبیه‌ساز</p>
              <p className="text-muted-foreground">
                امتیاز در این آزمون {toFaDigits(1.5)} برابر محاسبه می‌شود و با دقت بالای ۷۰٪، ۵۰ امتیاز اضافه دریافت می‌کنید
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
