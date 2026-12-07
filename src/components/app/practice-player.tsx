'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePracticeStore } from '@/store/practice';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Confetti } from './confetti';
import SpringCheck from '@/components/react-bits/SpringCheck';
import { SpringCheckMark } from '@/components/react-bits/SpringCheckMark';
import ShinyText from '@/components/react-bits/ShinyText';
import StarBorder from '@/components/react-bits/StarBorder';
import CountUp from '@/components/react-bits/CountUp';
import ClickSpark from '@/components/react-bits/ClickSpark';
import {
  X, Check, ChevronLeft, Bookmark, Flag, Clock, Zap,
  Target, Award, RotateCcw, AlertCircle, BookText, CheckCircle2, XCircle,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';
import { toast } from 'sonner';

/**
 * BlankSentence — جمله با جای خالی برجسته‌شده (حالت جا خالی)
 */
function BlankSentence({ text }: { text: string }) {
  const parts = text.split('......');
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && (
            <span
              className="inline-flex items-center justify-center px-4 mx-1 rounded-lg align-middle text-[var(--gold)] font-extrabold"
              style={{
                background: 'var(--grad-gold-soft)',
                border: '1.5px dashed var(--border-gold)',
                minWidth: '76px',
                height: '1.85em',
              }}
            >
              ؟
            </span>
          )}
        </span>
      ))}
    </>
  );
}

/**
 * RevealSpringCheck — اسپرینگ‌چک ری‌اکت‌بیتس با انیمیشن هنگام mount
 * (SpringCheck وقتی checked=true مونت می‌شود بدون حرکت است؛ این پوشش اول خالی، بعد تیک می‌زند)
 */
function RevealSpringCheck() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <SpringCheck
      checked={on}
      label="پاسخ صحیح!"
      fillColor="#10b981"
      checkColor="#ffffff"
      color="#10b981"
      boxSize={24}
      boxRadius={8}
      fontSize={15}
      bounce={0.3}
      strike="none"
      onChange={() => {}}
      className="!min-h-0"
    />
  );
}

const REPORT_REASONS = [
  { value: 'typo', label: 'غلط املایی' },
  { value: 'wrong_answer', label: 'پاسخ صحیح اشتباه است' },
  { value: 'duplicate', label: 'سوال تکراری است' },
  { value: 'unclear', label: 'سوال نامفهوم است' },
  { value: 'other', label: 'سایر' },
];

export function PracticePlayer() {
  const {
    questions, currentIndex, answers, bookmarks,
    mode, modeLabel, isActive, sessionResult,
    startSession, answerQuestion, toggleBookmark,
    nextQuestion, prevQuestion, finishSession, reset,
  } = usePracticeStore();
  const setView = useNav((s) => s.setView);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reporting, setReporting] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  // v2.28 (1.15ب): highlight the finish button once every question is answered
  const allAnswered = questions.length > 0 && Object.keys(answers).length >= questions.length;

  // v2.28 (step 1.15ب): AUTOMATIC finish removed.
  // Old behaviour: 1.5 s after the last answer the report card appeared by itself,
  // so the student never got to read the explanation of the LAST question —
  // which contradicts the rule "the answer is shown right there".
  // Now the student presses «مشاهده نتیجه» (the effect below only nudges them).

  if (!isActive && !showSummary) return null;

  // Session summary
  if (showSummary && sessionResult) {
    return <SessionSummary
      result={sessionResult}
      modeLabel={modeLabel}
      onRetry={() => { setShowSummary(false); reset(); setView({ name: 'subjects' }); }}
      /* v2.28 (1.15ب): was a dead end - it opened "subjects" instead of the mistakes.
         Now it opens the real mistakes practice mode. */
      onReviewMistakes={() => { setShowSummary(false); reset(); setView({ name: 'practice', mode: 'random' }); }}
      onExit={() => { setShowSummary(false); reset(); setView({ name: 'dashboard' }); }}
    />;
  }

  if (questions.length === 0) return null;
  const q = questions[currentIndex];
  if (!q) return null;
  const qid = (q as { realQuestionId?: string }).realQuestionId || q.id;

  const answered = answers[q.id];
  const isBookmarked = bookmarks.has(qid);
  const progress = ((currentIndex + 1) / questions.length) * 100;
  const SubjectIcon = q.topic ? getIcon(q.topic.subject.icon) : BookText;
  const subjectColor = q.topic ? getColor(q.topic.subject.color) : getColor('amber');

  const handleAnswer = async (choice: number) => {
    if (answered) return;
    answerQuestion(q.id, choice, q.correctChoice);
    // Trigger gamification events based on response
    // (The /api/practice/attempt already awards XP and may lose hearts)
    // We emit events for the UI to show feedback
    try {
      // Wait briefly for the API to have processed
      // (the answerQuestion in the store already fires the fetch)
      setTimeout(async () => {
        // Fetch user state to check for changes
        // This is a simple approach — better would be to capture response from store
      }, 100);
    } catch {}
  };

  const handleReport = async () => {
    if (!reportReason) { toast.error('دلیل گزارش را انتخاب کنید'); return; }
    setReporting(true);
    try {
      const r = await fetch('/api/practice/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: q.id, reason: reportReason, description: reportDesc }),
      });
      if (r.ok) {
        toast.success('گزارش شما ثبت شد. سپاس از همراهی شما!');
        setShowReportModal(false);
        setReportReason('');
        setReportDesc('');
      }
    } catch { toast.error('خطا در ثبت گزارش'); }
    finally { setReporting(false); }
  };

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto">
      <Confetti trigger={showSummary ? 1 : 0} count={100} />

      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            onClick={() => setShowExitConfirm(true)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground shrink-0"
            aria-label="خروج"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
              <span className="truncate">{modeLabel}</span>
              <span className="font-bold text-foreground tabular-nums shrink-0">
                {toFaDigits(currentIndex + 1)} از {toFaDigits(questions.length)}
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.4 }}
                className="h-full bg-gradient-to-r from-[var(--gold-dark)] to-[var(--gold)] rounded-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Question card */}
      <div className="max-w-3xl mx-auto px-4 py-6 sm:py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIndex}
            initial={{ x: 50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -50, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            {/* Question header */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 flex-wrap">
                {q.topic && (
                  <>
                    <Badge variant="outline" className="text-[10px] gap-1">
                      <SubjectIcon className="w-3 h-3" />
                      {q.topic.subject.title}
                    </Badge>
                  </>
                )}
                {q.year && (
                  <Badge variant="outline" className="text-[10px]">آزمون {q.year}</Badge>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => toggleBookmark(qid)}
                  className={`p-1.5 rounded-lg transition-colors ${isBookmarked ? 'text-[var(--gold)]' : 'text-muted-foreground hover:bg-muted'}`}
                  aria-label="نشان‌کردن"
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                </button>
                <button
                  onClick={() => setShowReportModal(true)}
                  className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted hover:text-rose-500 transition-colors"
                  aria-label="گزارش خطا"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Question stem — با فرمت‌های درست‌وغلط و جا خالی */}
            <Card className="glass-card mb-4">
              <CardContent className="p-5 sm:p-7">
                {q.format === 'blank' ? (
                  <p className="text-base sm:text-lg leading-9 font-medium">
                    <BlankSentence text={(q as { sentence?: string }).sentence || q.stem} />
                  </p>
                ) : (
                  <p className="text-base sm:text-lg leading-8 font-medium">{q.stem}</p>
                )}
                {(q as { format?: string }).format === 'truefalse' && (
                  <div
                    className="mt-4 rounded-xl p-4"
                    style={{ background: 'var(--grad-gold-soft)', border: '1px solid var(--border-gold)' }}
                  >
                    <p className="text-[10px] font-extrabold mb-1.5" style={{ color: 'var(--gold)' }}>گزاره</p>
                    <p className="text-sm sm:text-base leading-7 font-bold">{(q as { claim?: string }).claim}</p>
                  </div>
                )}
                {(q as { format?: string }).format === 'blank' && (
                  <p className="text-[11px] text-muted-foreground mt-3">جای «......» را با گزینه درست پر کن</p>
                )}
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
            {(q as { format?: string }).format === 'truefalse' ? (
              <div className="grid grid-cols-2 gap-3">
                {(['درست', 'غلط'] as const).map((label, idx) => {
                  const choiceNum = idx + 1;
                  const isSelected = answered?.choice === choiceNum;
                  const isCorrect = choiceNum === q.correctChoice;
                  const showCorrect = answered && isCorrect;
                  const showWrong = answered && isSelected && !isCorrect;
                  return (
                    <button
                      key={label}
                      onClick={() => handleAnswer(choiceNum)}
                      disabled={!!answered}
                      className={`py-6 rounded-2xl border-2 transition-all flex flex-col items-center justify-center gap-2 active:scale-[0.97] ${
                        showCorrect
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : showWrong
                            ? 'border-rose-500 bg-rose-500/10'
                            : isSelected
                              ? 'border-[var(--gold)] bg-[var(--gold)]/5'
                              : 'border-border glass-card hover:border-[var(--gold)]/40'
                      } ${answered ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      {showCorrect ? <SpringCheckMark size={36} color="#10b981" strokeWidth={2.4} />
                        : showWrong ? <X className="w-8 h-8 text-rose-500" />
                        : label === 'درست'
                          ? <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                          : <XCircle className="w-8 h-8 text-rose-500" />}
                      <span className="text-base font-extrabold">{label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
            <div className="space-y-2.5">
              {q.choices.map((choice, idx) => {
                const isSelected = answered?.choice === idx + 1;
                const isCorrect = idx + 1 === q.correctChoice;
                const showCorrect = answered && isCorrect;
                const showWrong = answered && isSelected && !isCorrect;

                return (
                  <button
                    key={idx}
                    onClick={() => handleAnswer(idx + 1)}
                    disabled={!!answered}
                    className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex items-center gap-3 active:scale-[0.98] ${
                      showCorrect
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : showWrong
                          ? 'border-rose-500 bg-rose-500/10'
                          : isSelected
                            ? 'border-[var(--gold)] bg-[var(--gold)]/5'
                            : 'border-border glass-card hover:border-[var(--gold)]/40'
                    } ${answered ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                      showCorrect ? 'bg-emerald-500 text-white'
                        : showWrong ? 'bg-rose-500 text-white'
                        : isSelected ? 'bg-[var(--gold)] text-[var(--navy)]'
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {showCorrect ? <SpringCheckMark size={18} color="#ffffff" strokeWidth={3} />
                        : showWrong ? <X className="w-4 h-4" />
                        : toFaDigits(idx + 1)}
                    </div>
                    <span className="flex-1 text-sm sm:text-base leading-7">{choice}</span>
                  </button>
                );
              })}
            </div>
            )}
            </ClickSpark>

            {/* Explanation */}
            <AnimatePresence>
              {answered && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  transition={{ duration: 0.3 }}
                  className="overflow-hidden"
                >
                  <Card className="mt-4 glass-card">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        {answered.isCorrect ? (
                          <RevealSpringCheck />
                        ) : (
                          <>
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center bg-rose-500/20 text-rose-400">
                              <AlertCircle className="w-4 h-4" />
                            </div>
                            <p className="text-sm font-bold">پاسخ نادرست</p>
                          </>
                        )}
                      </div>
                      {/* v2.28 (1.15ب): on a wrong answer the student must SEE which option was right */}
                      <div className={`rounded-xl p-3 mb-3 border ${
                        answered.isCorrect
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-rose-500/10 border-rose-500/30'
                      }`}>
                        <p className="text-[11px] font-bold text-muted-foreground mb-1">
                          پاسخ صحیح
                        </p>
                        <p className="text-sm font-bold leading-6">
                          {toFaDigits(q.correctChoice)} — {q.choices[q.correctChoice - 1] ?? '—'}
                        </p>
                        {!answered.isCorrect && answered.choice != null && (
                          <p className="text-[11px] text-muted-foreground mt-2">
                            تو گزینهٔ {toFaDigits(answered.choice)} را زدی: {q.choices[answered.choice - 1] ?? '—'}
                          </p>
                        )}
                      </div>
                      {q.explanation ? (
                        <p className="text-sm leading-7 text-muted-foreground mb-3">{q.explanation}</p>
                      ) : (
                        <p className="text-xs text-muted-foreground mb-3">تحلیلی برای این سؤال ثبت نشده است.</p>
                      )}
                      {/* Legal article chip - clickable to open modal */}
                      <LegalArticleChip questionId={qid} />
                    </CardContent>
                  </Card>

                  {/* Previous button — v2.24 (step 1.13) */}
                  <Button
                    variant="outline"
                    onClick={prevQuestion}
                    disabled={currentIndex === 0}
                    aria-label="سؤال قبلی"
                    className="w-full mt-4 h-12 border-2 border-border glass-card hover:border-[var(--gold)]/40 font-bold btn-press disabled:opacity-40"
                  >
                    <ChevronLeft className="w-5 h-5 mr-1 rotate-180" />
                    سؤال قبلی
                  </Button>

                  {/* Next button */}
                  {allAnswered && (
                    <p className="text-center text-xs text-[var(--gold)] font-bold mt-4 mb-1">
                      همهٔ سؤال‌ها پاسخ داده شد — جوابِ آخرین سؤال را بخوان، بعد «مشاهده نتیجه» را بزن
                    </p>
                  )}
                  {currentIndex < questions.length - 1 ? (
                    <Button
                      onClick={nextQuestion}
                      className="w-full mt-4 h-12 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press"
                    >
                      {/* v26: درخشش ShinyText ری‌اکت‌بیتس روی CTA اصلی تمرین */}
                      <ShinyText text="سوال بعدی" color="#0f0f12" shineColor="#e9e4ff" speed={1.6} />
                      <ChevronLeft className="w-5 h-5 mr-1" />
                    </Button>
                  ) : Object.keys(answers).length >= questions.length ? (
                    /* v26: دکمهٔ مشاهدهٔ نتیجه با StarBorder ری‌اکت‌بیتس (حاشیهٔ ستاره‌ای بنفش) */
                    <StarBorder
                      as="button"
                      onClick={() => { finishSession(); setShowSummary(true); }}
                      color="#e6ddff"
                      trailColor="#8f79ec"
                      backgroundColor="#6D28D9"
                      textColor="#ffffff"
                      borderColor="rgba(255,255,255,0.22)"
                      duration={4}
                      thickness={1.2}
                      radius={12}
                      glow={0.8}
                      className="w-full mt-4 h-12 rounded-xl text-base font-bold !px-4 btn-press"
                    >
                      مشاهده نتیجه
                      <Award className="w-5 h-5 mr-1" />
                    </StarBorder>
                  ) : null}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Exit confirmation modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full shadow-2xl"
          >
            <AlertCircle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
            <p className="text-center text-sm font-bold mb-1">از تمرین خارج می‌شوی؟</p>
            <p className="text-center text-xs text-muted-foreground mb-4">
              پیشرفت این دست ذخیره نمی‌شود. مطمئنی؟
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowExitConfirm(false)}
              >
                ادامه تمرین
              </Button>
              <Button
                className="flex-1 bg-rose-600 hover:bg-rose-700"
                onClick={() => { reset(); setShowExitConfirm(false); setView({ name: 'dashboard' }); }}
              >
                خروج
              </Button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Report modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full shadow-2xl"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm">گزارش خطا</h3>
              <button onClick={() => setShowReportModal(false)} className="p-1 rounded-lg hover:bg-muted">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 mb-3">
              {REPORT_REASONS.map(r => (
                <button
                  key={r.value}
                  onClick={() => setReportReason(r.value)}
                  className={`w-full text-right p-2.5 rounded-lg text-sm border-2 transition-all spring-lift ${
                    reportReason === r.value
                      ? 'border-[var(--gold)] bg-[var(--gold)]/5'
                      : 'border-border hover:border-[var(--gold)]/30'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <textarea
              value={reportDesc}
              onChange={(e) => setReportDesc(e.target.value)}
              placeholder="توضیحات بیشتر (اختیاری)"
              rows={2}
              className="w-full p-2.5 rounded-lg bg-muted/50 border border-border text-sm mb-3 outline-none focus:border-[var(--gold)]"
            />
            <Button
              onClick={handleReport}
              disabled={reporting || !reportReason}
              className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]"
            >
              {reporting ? 'در حال ارسال...' : 'ارسال گزارش'}
            </Button>
          </motion.div>
        </div>
      )}
    </div>
  );
}

// Session Summary component
function SessionSummary({
  result, modeLabel, onRetry, onReviewMistakes, onExit,
}: {
  result: { total: number; correct: number; totalTimeMs: number; xp: number };
  modeLabel: string;
  onRetry: () => void;
  onReviewMistakes: () => void;
  onExit: () => void;
}) {
  const accuracy = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;
  const isExcellent = accuracy >= 80;
  const totalSec = Math.round(result.totalTimeMs / 1000);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toFaDigits(m)}:${toFaDigits(s.toString().padStart(2, '0'))}`;
  };

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto">
      <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className="text-center mb-6"
        >
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-[var(--gold)] text-[var(--navy)] mb-4 pop-in">
            <Award className="w-12 h-12" />
          </div>
          <h1 className="text-2xl font-bold mb-1">
            {isExcellent ? 'عالی بود!' : accuracy >= 50 ? 'آفرین!' : 'ادامه بده!'}
          </h1>
          <p className="text-sm text-muted-foreground">{modeLabel}</p>
        </motion.div>

        {/* Score */}
        <motion.div
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="glass-card rounded-2xl p-5 mb-4 text-center"
        >
          <p className="text-5xl font-bold tabular-nums mb-1">
            {/* v26: شمارش متحرک نتیجه — CountUp ری‌اکت‌بیتس */}
            <CountUp to={result.correct} fa duration={1.2} />
            <span className="text-2xl text-muted-foreground"> / {toFaDigits(result.total)}</span>
          </p>
          <p className="text-sm text-muted-foreground">دقت: {toFaDigits(accuracy)}٪</p>
        </motion.div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="glass-card rounded-xl p-3 text-center"
          >
            <Zap className="w-5 h-5 mx-auto mb-1 text-[var(--gold)]" />
            <p className="text-lg font-bold tabular-nums">+<CountUp to={result.xp} fa duration={1.6} /></p>
            <p className="text-[10px] text-muted-foreground">امتیاز</p>
          </motion.div>
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
            className="glass-card rounded-xl p-3 text-center"
          >
            <Target className="w-5 h-5 mx-auto mb-1 text-[var(--gold)]" />
            <p className="text-lg font-bold tabular-nums">{toFaDigits(accuracy)}٪</p>
            <p className="text-[10px] text-muted-foreground">دقت</p>
          </motion.div>
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="glass-card rounded-xl p-3 text-center"
          >
            <Clock className="w-5 h-5 mx-auto mb-1 text-sky-400" />
            <p className="text-lg font-bold tabular-nums">{formatTime(totalSec)}</p>
            <p className="text-[10px] text-muted-foreground">زمان</p>
          </motion.div>
        </div>

        {/* Actions */}
        <div className="space-y-2">
          <Button onClick={onRetry} className="w-full h-12 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press">
            <RotateCcw className="w-5 h-5 ml-1" />
            تمرین دوباره
          </Button>
          <Button onClick={onReviewMistakes} variant="outline" className="w-full h-11 btn-press">
            مرور اشتباه‌ها
          </Button>
          <Button onClick={onExit} variant="ghost" className="w-full text-xs">
            بازگشت به خانه
          </Button>
        </div>
      </div>
    </div>
  );
}

// Legal Article Chip - shows article reference and opens modal
function LegalArticleChip({ questionId }: { questionId: string }) {
  const [articleData, setArticleData] = useState<any>(null);
  const [showModal, setShowModal] = useState(false);

  // For now, don't show the chip unless we have article data
  // This will be properly implemented when legalDocId FK is populated
  if (!articleData) return null;

  return (
    <>
      <button
        onClick={() => setShowModal(true)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/50 border border-border hover:border-[var(--gold)]/30 transition-colors"
      >
        <BookText className="w-3.5 h-3.5 text-[var(--gold)]" />
        <span className="text-xs text-muted-foreground">ماده مرتبط</span>
      </button>
      {showModal && articleData && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-card border border-border rounded-2xl p-5 max-w-lg w-full"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-bold">{articleData.lawTitle}</span>
              <button onClick={() => setShowModal(false)} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-sm leading-7">{articleData.content}</p>
          </motion.div>
        </div>
      )}
    </>
  );
}

