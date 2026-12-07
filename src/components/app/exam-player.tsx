'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useExamStore } from '@/store/exam';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Confetti } from './confetti';
import {
  X, ChevronLeft, ChevronRight, Flag, Clock, CheckCircle2,
  AlertCircle, Award, Zap, Target, TrendingUp, RotateCcw, BookOpen,
  Share2, Download, BarChart3,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';
import { toast } from 'sonner';
import ClickSpark from '@/components/react-bits/ClickSpark';

export function ExamPlayer() {
  const {
    questions, currentIndex, answers, flagged, durationMin,
    negativeScoreRatio, correctScore, isActive, result,
    startTime, attemptId, title,
    setAnswer, toggleFlag, next, prev, goToQuestion,
    getAnsweredCount, getFlaggedCount, finishExam, reset,
  } = useExamStore();

  const [timeLeft, setTimeLeft] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // v2.26 (step 1.14) - marks a result created by leaving mid-exam
  const [partialExit, setPartialExit] = useState(false);

  const totalSec = durationMin * 60;

  // Timer
  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const remaining = Math.max(0, totalSec - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        handleSubmit();
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isActive, startTime, totalSec]);

  // Auto-save every 10 seconds
  useEffect(() => {
    if (!isActive || !attemptId) return;
    const interval = setInterval(() => {
      const answerArray = Object.entries(answers).map(([qId, choice]) => ({
        questionId: qId, selectedChoice: choice,
      }));
      fetch('/api/exam/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, answers: answerArray }),
      }).catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, [isActive, attemptId, answers]);

  if (!isActive && !result) return null;

  // Result view
  if (result && showResult) {
    return <ExamResult result={result} partialExit={partialExit}
      onExit={() => { reset(); setShowResult(false); setPartialExit(false); }}
      onReview={() => { setShowResult(false); setReviewMode(true); setReviewIndex(0); }}
    />;
  }

  // Review mode (question by question)
  if (reviewMode && result) {
    return <ExamReview result={result} startIndex={reviewIndex}
      onExit={() => { setReviewMode(false); reset(); }}
      onNavigate={(idx) => setReviewIndex(idx)}
    />;
  }

  if (questions.length === 0) return null;
  const q = questions[currentIndex];
  if (!q) return null;

  const answeredCount = getAnsweredCount();
  const flaggedCount = getFlaggedCount();
  const unansweredCount = questions.length - answeredCount;
  const progress = (answeredCount / questions.length) * 100;

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const isLowTime = timeLeft < 600; // < 10 min
  const isVeryLowTime = timeLeft < 60; // < 1 min

  /**
   * v2.29 (cubic review #1): `partial` must describe REALITY, not the button.
   * Previously every exit-path submission was flagged partial, so a student who
   * answered all 10 questions and then pressed «پایان و دیدن کارنامه» got
   * «کارنامهٔ نیمه‌تمام» — a lie — and lost the best-score badge.
   */
  const handleSubmit = async (fromExitDialog = false) => {
    setSubmitting(true);
    try {
      const answerArray = questions.map(qq => ({
        questionId: qq.id,
        selectedChoice: answers[qq.id] ?? null,
        timeSpentMs: 0,
      }));
      const r = await fetch('/api/exam/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, answers: answerArray }),
      });
      const res = await r.json();
      if (!r.ok) throw new Error(res.error);
      finishExam(res);
      // partial = "left through the exit dialog AND something is still unanswered"
      const unanswered = res.unansweredCount ?? (questions.length - answeredCount);
      setPartialExit(fromExitDialog && unanswered > 0);
      setShowResult(true);
      setShowFinishConfirm(false);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-background overflow-hidden flex flex-col">
      {/* Top bar: timer + progress */}
      <div className={`shrink-0 border-b border-border ${isVeryLowTime ? 'bg-rose-500/10' : 'bg-card/90'} backdrop-blur-xl`}>
        <div className="max-w-7xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <button onClick={() => setShowExitConfirm(true)} className="p-2 rounded-lg hover:bg-muted text-muted-foreground shrink-0">
            <X className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-muted-foreground truncate">{title}</span>
              <span className="font-bold tabular-nums shrink-0">{toFaDigits(currentIndex + 1)} / {toFaDigits(questions.length)}</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }}
                className="h-full bg-gradient-to-r from-emerald-500 to-[var(--gold)] rounded-full" />
            </div>
          </div>
          <div className={`flex items-center gap-1 px-3 py-1.5 rounded-lg font-mono font-bold text-sm tabular-nums shrink-0 ${
            isVeryLowTime ? 'bg-rose-500/20 text-rose-400 animate-pulse'
            : isLowTime ? 'bg-amber-500/20 text-amber-400'
            : 'bg-muted text-foreground'
          }`}>
            <Clock className="w-4 h-4" />
            {formatTime(timeLeft)}
          </div>
        </div>
      </div>

      {/* Main area: question + answer grid sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Question area */}
        <div data-lenis-prevent className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-2xl mx-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIndex}
                initial={{ x: 30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -30, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              >
                {/* Question header */}
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-sm font-bold shrink-0">سوال {toFaDigits(q.index)}</Badge>
                    {q.subject && <Badge variant="secondary" className="text-[10px]">{q.subject.title}</Badge>}
                  </div>
                  <button
                    onClick={() => toggleFlag(q.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors shrink-0 ${
                      flagged.has(q.id) ? 'bg-orange-500/20 text-orange-400' : 'bg-muted text-muted-foreground hover:bg-muted/70'
                    }`}
                  >
                    <Flag className={`w-3.5 h-3.5 ${flagged.has(q.id) ? 'fill-current' : ''}`} />
                    {flagged.has(q.id) ? 'علامت‌گذاری شده' : 'علامت‌گذاری'}
                  </button>
                </div>

                {/* Question stem */}
                <Card className="glass-card mb-4">
                  <CardContent className="p-5 sm:p-7">
                    <p className="text-base sm:text-lg leading-8 font-medium">{q.stem}</p>
                  </CardContent>
                </Card>

                {/* Choices — v27: جرقهٔ ClickSpark ری‌اکت‌بیتس زیر لمس گزینه‌ها */}
                <ClickSpark
                  sparkColor={['#e6ddff', '#B7A6F6', '#8f79ec']}
                  sparkSize={12}
                  sparkRadius={22}
                  sparkCount={8}
                  sparkWidth={2}
                  duration={480}
                >
                <div className="space-y-2.5">
                  {q.choices.map((choice, idx) => {
                    const isSelected = answers[q.id] === idx + 1;
                    return (
                      <button
                        key={idx}
                        onClick={() => setAnswer(q.id, idx + 1)}
                        className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-center gap-3 active:scale-[0.98] ${
                          isSelected ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border glass-card hover:border-[var(--gold)]/40'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                          isSelected ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-muted text-muted-foreground'
                        }`}>
                          {toFaDigits(idx + 1)}
                        </div>
                        <span className="flex-1 text-sm sm:text-base leading-7">{choice}</span>
                      </button>
                    );
                  })}
                </div>
                </ClickSpark>

                {/* Navigation */}
                <div className="flex items-center justify-between gap-2 mt-6">
                  <Button variant="outline" onClick={prev} disabled={currentIndex === 0} className="btn-press">
                    <ChevronRight className="w-4 h-4" />
                    قبلی
                  </Button>
                  {currentIndex < questions.length - 1 ? (
                    <Button onClick={next} className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] btn-press">
                      بعدی
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button onClick={() => setShowFinishConfirm(true)} className="bg-emerald-600 hover:bg-emerald-700 btn-press">
                      <CheckCircle2 className="w-4 h-4 ml-1" />
                      پایان و مشاهده نتیجه
                    </Button>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Answer grid sidebar (desktop) */}
        <div data-lenis-prevent className="hidden lg:block w-64 shrink-0 border-r border-border bg-card/50 overflow-y-auto p-3 max-h-[calc(100vh-8rem)]">
          <h3 className="text-xs font-bold text-muted-foreground mb-3 px-1">کاربرگ پاسخ</h3>
          <div className="grid grid-cols-6 gap-1.5">
            {questions.map((qq, idx) => {
              const status = useExamStore.getState().getAnswerStatus(qq.id);
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={qq.id}
                  onClick={() => goToQuestion(idx)}
                  className={`aspect-square rounded-md text-[10px] font-bold flex items-center justify-center relative transition-all ${
                    isCurrent ? 'ring-2 ring-[var(--gold)] ring-offset-1 ring-offset-card scale-110' : ''
                  } ${
                    status === 'flagged' ? 'bg-orange-500/20 text-orange-400'
                    : status === 'answered' ? 'bg-[var(--gold)]/20 text-[var(--gold)]'
                    : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {toFaDigits(idx + 1)}
                  {status === 'flagged' && <Flag className="absolute -top-0.5 -right-0.5 w-2 h-2 text-orange-400 fill-current" />}
                </button>
              );
            })}
          </div>
          {/* Summary */}
          <div className="mt-4 space-y-1.5 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[var(--gold)]/40" />پاسخ‌داده</span>
              <span className="font-bold tabular-nums">{toFaDigits(answeredCount)}</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-muted" />بی‌پاسخ</span>
              <span className="font-bold tabular-nums">{toFaDigits(unansweredCount)}</span>
            </div>
            <div className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-orange-500/40" />علامت‌گذاری</span>
              <span className="font-bold tabular-nums">{toFaDigits(flaggedCount)}</span>
            </div>
          </div>
          <Button onClick={() => setShowFinishConfirm(true)} className="w-full mt-4 bg-emerald-600 hover:bg-emerald-700 text-xs">
            پایان آزمون
          </Button>
        </div>
      </div>

      {/* Mobile answer grid - collapsible bottom bar */}
      <div className="lg:hidden shrink-0 border-t border-border bg-card/90 backdrop-blur-xl p-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {questions.map((qq, idx) => {
            const status = useExamStore.getState().getAnswerStatus(qq.id);
            const isCurrent = idx === currentIndex;
            return (
              <button
                key={qq.id}
                onClick={() => goToQuestion(idx)}
                className={`w-8 h-8 rounded-lg text-[10px] font-bold flex items-center justify-center shrink-0 relative ${
                  isCurrent ? 'ring-2 ring-[var(--gold)] scale-110' : ''
                } ${
                  status === 'flagged' ? 'bg-orange-500/20 text-orange-400'
                  : status === 'answered' ? 'bg-[var(--gold)]/20 text-[var(--gold)]'
                  : 'bg-muted text-muted-foreground'
                }`}
              >
                {toFaDigits(idx + 1)}
                {status === 'flagged' && <Flag className="absolute -top-0.5 -right-0.5 w-2 h-2 text-orange-400 fill-current" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Exit confirmation */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full">
            <AlertCircle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
            <p className="text-center text-sm font-bold mb-1">از آزمون خارج می‌شوی؟</p>
            <p className="text-center text-xs text-muted-foreground mb-3">
              {toFaDigits(answeredCount)} از {toFaDigits(questions.length)} سوال پاسخ داده‌ای
            </p>
            {/* v2.26 (step 1.14): three honest choices instead of "save & leave" */}
            <div className="space-y-2">
              <Button variant="outline" className="w-full" onClick={() => setShowExitConfirm(false)}>
                ادامهٔ آزمون
              </Button>
              <Button className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold"
                disabled={submitting}
                onClick={async () => { setShowExitConfirm(false); await handleSubmit(true); }}>
                <BarChart3 className="w-4 h-4 ml-1" />
                {submitting ? 'در حال محاسبه...' : 'پایان و دیدن کارنامه'}
              </Button>
              <button
                type="button"
                disabled={submitting}
                className="w-full text-center text-xs text-muted-foreground hover:text-rose-400 py-2 disabled:opacity-40"
                onClick={() => {
                  // really leave: progress already stored server-side per answer
                  const answerArray = Object.entries(answers).map(([qId, choice]) => ({ questionId: qId, selectedChoice: choice }));
                  fetch('/api/exam/resume', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ attemptId, answers: answerArray }),
                  }).catch(() => {});
                  reset(); setShowExitConfirm(false);
                }}
              >
                خروج بدون کارنامه
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Finish confirmation */}
      {showFinishConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
            <p className="text-center text-sm font-bold mb-1">پایان آزمون؟</p>
            {unansweredCount > 0 && (
              <p className="text-center text-xs text-amber-400 mb-3">
                {toFaDigits(unansweredCount)} سوال بی‌پاسخ باقی مانده است
              </p>
            )}
            <div className="grid grid-cols-3 gap-2 mb-4 text-center">
              <div className="p-2 rounded-lg bg-muted/50">
                <p className="text-sm font-bold text-emerald-400">{toFaDigits(answeredCount)}</p>
                <p className="text-[9px] text-muted-foreground">پاسخ‌داده</p>
              </div>
              <div className="p-2 rounded-lg bg-muted/50">
                <p className="text-sm font-bold text-muted-foreground">{toFaDigits(unansweredCount)}</p>
                <p className="text-[9px] text-muted-foreground">بی‌پاسخ</p>
              </div>
              <div className="p-2 rounded-lg bg-muted/50">
                <p className="text-sm font-bold text-orange-400">{toFaDigits(flaggedCount)}</p>
                <p className="text-[9px] text-muted-foreground">علامت‌گذاری</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowFinishConfirm(false)}>ادامه</Button>
              <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleSubmit} disabled={submitting}>
                {submitting ? 'در حال محاسبه...' : 'پایان و نتیجه'}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

// === Exam Result ===
function ExamResult({ result, partialExit, onExit, onReview }: any) {
  const [displayScore, setDisplayScore] = useState(0);
  const [showShareCard, setShowShareCard] = useState(false);

  // Animated count up
  useEffect(() => {
    const duration = 1500;
    const steps = 60;
    const increment = result.score / steps;
    let current = 0;
    const interval = setInterval(() => {
      current += increment;
      if (current >= result.score) {
        current = result.score;
        clearInterval(interval);
      }
      setDisplayScore(Math.floor(current));
    }, duration / steps);
    return () => clearInterval(interval);
  }, [result.score]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toFaDigits(m)}:${toFaDigits(s.toString().padStart(2, '0'))}`;
  };

  const maxScore = result.maxScore || result.totalQuestions * result.correctScore;
  const percentage = maxScore > 0 ? Math.round((result.score / maxScore) * 100) : 0;
  const answeredTotal = (result.correctCount || 0) + (result.wrongCount || 0);
  const isIncomplete = partialExit || answeredTotal < (result.totalQuestions || 0);
  // v2.29 (cubic review #2): a timeout / early finish that leaves questions blank
  // must not celebrate either — the old gate only looked at `partialExit`.
  const isExcellent = percentage >= 70 && !isIncomplete;

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto">
      <Confetti trigger={isExcellent ? 1 : 0} count={100} />
      <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
        {/* Score animation */}
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="text-center mb-6"
        >
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-[var(--gold)] text-[var(--navy)] mb-4 pop-in">
            <Award className="w-12 h-12" />
          </div>
          <motion.p className="text-5xl font-bold tabular-nums mb-1">
            {toFaDigits(displayScore)}
            <span className="text-2xl text-muted-foreground"> / {toFaDigits(maxScore)}</span>
          </motion.p>
          <p className="text-sm text-muted-foreground">
            {toFaDigits(percentage)}٪ · {result.title}
          </p>
        </motion.div>

        {/* v2.26 (step 1.14): honest "you left early" notice */}
        {isIncomplete && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}
            className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
            <p className="text-xs text-amber-300 font-bold mb-1 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {partialExit ? 'کارنامهٔ نیمه‌تمام' : 'آزمون ناقص ماند'}
            </p>
            <p className="text-[11px] text-muted-foreground leading-relaxed">
              {partialExit
                ? `آزمون را وسط رها کردی. ${toFaDigits(answeredTotal)} سوال پاسخ داده شد و ${toFaDigits(result.unansweredCount || 0)} سوال بی‌پاسخ ماند.`
                : `${toFaDigits(result.unansweredCount || 0)} سوال بی‌پاسخ ماند.`}
              {' '}نتیجه فقط بر اساس سوال‌های پاسخ‌داده محاسبه شد.
            </p>
          </motion.div>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-2 mb-4">
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <CheckCircle2 className="w-5 h-5 mx-auto mb-1 text-emerald-400" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(result.correctCount)}</p>
              <p className="text-[10px] text-muted-foreground">درست</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <X className="w-5 h-5 mx-auto mb-1 text-rose-400" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(result.wrongCount)}</p>
              <p className="text-[10px] text-muted-foreground">غلط</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <AlertCircle className="w-5 h-5 mx-auto mb-1 text-amber-400" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(result.unansweredCount)}</p>
              <p className="text-[10px] text-muted-foreground">بی‌پاسخ</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <Clock className="w-5 h-5 mx-auto mb-1 text-sky-400" />
              <p className="text-lg font-bold tabular-nums">{formatTime(result.durationSec)}</p>
              <p className="text-[10px] text-muted-foreground">زمان</p>
            </CardContent>
          </Card>
        </div>

        {/* Negative score info */}
        <Card className="glass-card mb-4">
          <CardContent className="p-3 flex items-center justify-between text-xs">
            <span className="text-muted-foreground">کسر نمره منفی:</span>
            <span className="font-bold text-rose-400">-{toFaDigits(result.negativeScore)}</span>
          </CardContent>
        </Card>

        {/* By subject chart */}
        {result.bySubject?.length > 0 && (
          <Card className="glass-card mb-4">
            <CardContent className="p-4">
              <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[var(--gold)]" />عملکرد هر درس
              </h3>
              <div className="space-y-2">
                {result.bySubject.map((s: any, idx: number) => {
                  const color = getColor(['emerald', 'rose', 'amber', 'violet', 'sky', 'teal', 'orange', 'fuchsia'][idx % 8]);
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate">{s.subject}</span>
                        <span className="font-bold tabular-nums shrink-0">{toFaDigits(s.correct)}/{toFaDigits(s.total)} ({toFaDigits(s.percentage)}٪)</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${s.percentage}%` }}
                          transition={{ delay: 0.3 + idx * 0.1 }}
                          className={`h-full bg-gradient-to-r ${color.gradient} rounded-full`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* History comparison */}
        {result.history?.length > 1 && (
          <Card className="glass-card mb-4">
            <CardContent className="p-4">
              <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--gold)]" />مقایسه با آزمون‌های قبلی
              </h3>
              <div className="flex items-end justify-between gap-1 h-20">
                {result.history.slice(-8).map((h: any, idx: number) => {
                  const maxH = Math.max(...result.history.map((hh: any) => hh.score), 1);
                  const heightPct = (h.score / maxH) * 100;
                  const isCurrent = h.id === result.attemptId;
                  const isBest = h.score === result.bestScore;
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[9px] text-muted-foreground tabular-nums">{toFaDigits(h.score)}</span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-md ${isCurrent ? 'bg-[var(--gold)]' : isBest ? 'bg-emerald-500' : 'bg-muted-foreground/40'}`}
                          style={{ height: `${Math.max(4, heightPct)}%`, minHeight: '4px' }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {result.isBestScore && !isIncomplete && (result.totalQuestions || 0) >= 5 && (
                <p className="text-center text-xs text-emerald-400 mt-2 font-bold">بهترین نمره شما!</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="space-y-2">
          <Button onClick={onReview} className="w-full h-12 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press">
            <BookOpen className="w-5 h-5 ml-1" />مرور سوال‌به‌سوال
          </Button>
          <div className="flex gap-2">
            <Button onClick={() => setShowShareCard(true)} variant="outline" className="flex-1 h-11 btn-press">
              <Share2 className="w-4 h-4 ml-1" />اشتراک
            </Button>
            <Button onClick={onExit} variant="ghost" className="flex-1 h-11">خروج</Button>
          </div>
        </div>

        {/* Share card */}
        {showShareCard && (
          <ShareCard result={result} onClose={() => setShowShareCard(false)} />
        )}
      </div>
    </div>
  );
}

// === Share Card ===
function ShareCard({ result, onClose }: any) {
  const handleDownload = () => {
    // Create a canvas-based share card
    const canvas = document.createElement('canvas');
    canvas.width = 600;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    const grad = ctx.createLinearGradient(0, 0, 600, 800);
    grad.addColorStop(0, '#09090B');
    grad.addColorStop(1, '#0F0F12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 600, 800);

    // Gold border
    ctx.strokeStyle = '#B7A6F6';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 560, 760);

    // Title
    ctx.fillStyle = '#B7A6F6';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('وکیلو - شبیه‌ساز آزمون', 300, 80);

    // Score
    ctx.fillStyle = '#F4F4F5';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText(toFaDigits(result.score), 300, 200);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#8B8B93';
    ctx.fillText(`از ${toFaDigits(result.maxScore)} امتیاز`, 300, 240);

    // Percentage
    const pct = Math.round((result.score / result.maxScore) * 100);
    ctx.fillStyle = '#2ECC71';
    ctx.font = 'bold 36px sans-serif';
    ctx.fillText(`${toFaDigits(pct)}٪`, 300, 300);

    // Stats
    ctx.fillStyle = '#F4F4F5';
    ctx.font = '16px sans-serif';
    ctx.fillText(`درست: ${toFaDigits(result.correctCount)}  |  غلط: ${toFaDigits(result.wrongCount)}  |  بی‌پاسخ: ${toFaDigits(result.unansweredCount)}`, 300, 360);

    // Strong subjects
    const strongSubjects = result.bySubject?.filter((s: any) => s.percentage >= 70).map((s: any) => s.subject).slice(0, 3);
    if (strongSubjects?.length > 0) {
      ctx.fillStyle = '#B7A6F6';
      ctx.font = '14px sans-serif';
      ctx.fillText('درس‌های قوی:', 300, 420);
      ctx.fillStyle = '#F4F4F5';
      ctx.font = '12px sans-serif';
      ctx.fillText(strongSubjects.join('، '), 300, 445);
    }

    // Logo text
    ctx.fillStyle = '#B7A6F6';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Vakilo · وکیلو', 300, 740);

    // Download
    const link = document.createElement('a');
    link.download = `vakilo-exam-${Date.now()}.png`;
    link.href = canvas.toDataURL();
    link.click();
    toast.success('کارت اشتراک دانلود شد');
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-sm">کارت اشتراک نتیجه</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        <div className="text-center p-6 rounded-xl bg-[var(--navy)] border border-[var(--gold)]/30 mb-4">
          <p className="text-[var(--gold)] text-sm font-bold mb-2">وکیلو - شبیه‌ساز آزمون</p>
          <p className="text-4xl font-bold text-white mb-1">{toFaDigits(result.score)}<span className="text-xl text-muted-foreground"> / {toFaDigits(result.maxScore)}</span></p>
          <p className="text-emerald-400 text-lg font-bold">{toFaDigits(Math.round(result.score / result.maxScore * 100))}٪</p>
          {result.bySubject?.filter((s: any) => s.percentage >= 70).slice(0, 3).map((s: any, i: number) => (
            <p key={i} className="text-xs text-[var(--gold)]/70 mt-2">{s.subject}</p>
          ))}
        </div>
        <Button onClick={handleDownload} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
          <Download className="w-4 h-4 ml-1" />دانلود کارت تصویری
        </Button>
      </motion.div>
    </div>
  );
}

// === Exam Review (question by question) ===
function ExamReview({ result, startIndex, onExit, onNavigate }: any) {
  const [idx, setIdx] = useState(startIndex);
  const questions = result.reviewQuestions || [];
  if (questions.length === 0) return null;
  const q = questions[idx];
  if (!q) return null;

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <button onClick={onExit} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <X className="w-4 h-4" />خروج از مرور
          </button>
          <span className="text-sm font-bold tabular-nums">{toFaDigits(idx + 1)} / {toFaDigits(questions.length)}</span>
        </div>

        {/* Question */}
        <Card className="glass-card mb-4">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <Badge variant="outline" className="text-sm">سوال {toFaDigits(idx + 1)}</Badge>
              {q.subject && <Badge variant="secondary" className="text-[10px]">{q.subject.title}</Badge>}
              <Badge variant="outline" className={`text-[10px] ${
                q.isCorrect ? 'text-emerald-400' : q.isAnswered ? 'text-rose-400' : 'text-amber-400'
              }`}>
                {q.isCorrect ? 'درست' : q.isAnswered ? 'غلط' : 'بی‌پاسخ'}
              </Badge>
            </div>
            <p className="text-base sm:text-lg leading-8 font-medium mb-4">{q.stem}</p>
            <div className="space-y-2">
              {q.choices.map((choice: string, i: number) => {
                const isCorrect = i + 1 === q.correctChoice;
                const isSelected = q.selectedChoice === i + 1;
                return (
                  <div key={i} className={`p-3 rounded-xl text-sm flex items-center gap-2 ${
                    isCorrect ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                    : isSelected ? 'bg-rose-500/10 text-rose-300 border border-rose-500/30'
                    : 'bg-muted/40 text-muted-foreground'
                  }`}>
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      isCorrect ? 'bg-emerald-500 text-white' : isSelected ? 'bg-rose-500 text-white' : 'bg-muted'
                    }`}>{toFaDigits(i + 1)}</div>
                    <span className="flex-1">{choice}</span>
                    {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    {isSelected && !isCorrect && <X className="w-4 h-4 text-rose-400" />}
                  </div>
                );
              })}
            </div>
            {q.explanation && (
              <div className="mt-3 bg-muted/30 border-r-4 border-[var(--gold)] rounded-lg p-3">
                <p className="text-[10px] text-muted-foreground mb-1">تحلیل:</p>
                <p className="text-sm leading-7">{q.explanation}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Navigation */}
        <div className="flex justify-between">
          <Button variant="outline" onClick={() => { if (idx > 0) { setIdx(idx - 1); onNavigate(idx - 1); } }} disabled={idx === 0}>
            <ChevronRight className="w-4 h-4" />قبلی
          </Button>
          {idx < questions.length - 1 ? (
            <Button onClick={() => { setIdx(idx + 1); onNavigate(idx + 1); }} className="bg-[var(--gold)] text-[var(--navy)]">
              بعدی<ChevronLeft className="w-4 h-4" />
            </Button>
          ) : (
            <Button onClick={onExit} className="bg-emerald-600 hover:bg-emerald-700">پایان مرور</Button>
          )}
        </div>
      </div>
    </div>
  );
}
