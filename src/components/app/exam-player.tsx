'use client';

import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useExamStore } from '@/store/exam';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Confetti } from './confetti';
import {
  X, ChevronLeft, ChevronRight, Clock, CheckCircle2,
  AlertCircle, Award, RotateCcw, BookOpen,
  Share2, Download, BarChart3, TrendingUp,
} from 'lucide-react';
import { toFaDigits, getColor } from '@/lib/icons';
import { toast } from 'sonner';

/* ═══════════════════════════════════════════════════════════════════════
   قاب واحد آزمون — تصمیم مالک ۲۰۲۶-۱۲-۱۰
   ═══════════════════════════════════════════════════════════════════════
   این فایل فقط «منطق» آزمون است. نمایش کامل در ExamFrame.tsx است که
   آینهٔ فایل تأییدشده /home/user/design/وکیلی-طرح-آزمون.html است.

   تغییرات ۲۰۲۶-۱۲-۱۰ (دستور مالک: «دقیقاً مثل طرح»):
     ✗ حذف شد: نوار بالای صفحه (تایمر + نوار پیشرفت + دکمهٔ ×)
     ✗ حذف شد: AnswerRunner — چون ساختارش (هدر پنل + نقشه + بدنه + پا)
                 با طرح یکی نبود
     ✓ اضافه شد: ExamFrame — یک قاب با سربرگ داخلی و دو ستون واقعی
     ✓ عرض: 672px → 1140px (max-w-2xl → قاب طرح)
     ✓ گردی: 10px → 14px

   منطق دست‌نخورده: setAnswer / toggleFlag / next / prev / goToQuestion /
   handleSubmit / auto-save / timer / ExamResult / ExamReview / ShareCard
   ═══════════════════════════════════════════════════════════════════════ */

import { ExamFrame } from './_runner/ExamFrame';
import { saveResume, loadResume, clearResume } from '@/lib/exam-resume';
import { ReportModal } from './_runner/ReportModal';
import type { RunnerQuestion } from './_runner/types';
import './_runner/exam2.css';

export function ExamPlayer() {
  const {
    questions, currentIndex, answers, flagged, durationMin,
    negativeScoreRatio, correctScore, isActive, result,
    startTime, elapsedBeforeExit, attemptId, title,
    setAnswer, toggleFlag, next, prev, goToQuestion,
    getAnsweredCount, getFlaggedCount, finishExam, reset, resumeExam,
    pendingResumeChoice, applyResume, applyFresh, cancelResume,
  } = useExamStore();

  const [timeLeft, setTimeLeft] = useState(0);
  const submitRef = useRef<() => void>(() => {});
  const [showFinishConfirm, setShowFinishConfirm] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [partialExit, setPartialExit] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const totalSec = durationMin * 60;

  /* ─── تایمر ───
     ═══ ۲۰۲۶-۱۲-۱۰ — «خروج موقت» (تصمیم مالک: گزینهٔ ب) ═══
     elapsedBeforeExit = ثانیه‌های مصرف‌شده قبل از خروج.
     resumeExam مقدار startTime را «حالا منهای elapsed» می‌گذارد،
     پس این فرمول خودکار درست کار می‌کند و زمان غیبت حساب نمی‌شود.
     خودِ elapsedBeforeExit را هم اضافه نمی‌کنیم — وگرنه دوبار حساب می‌شد. */
  useEffect(() => {
    if (!isActive) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      const remaining = Math.max(0, totalSec - elapsed);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        submitRef.current(); // همیشه آخرین handleSubmit (با پاسخ‌های به‌روز)
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isActive, startTime, totalSec]);

  /* ─── ذخیرهٔ خودکار ───
     ═══ ۲۰۲۶-۱۲-۱۰ ═══
     قبلاً هر ۱۰ ثانیه به /api/exam/resume می‌زد — API‌ای که
     وجودش معلوم نبود. خطا هم بی‌صدا بلعیده می‌شد.
     حالا در localStorage ذخیره می‌شود: همیشه کار می‌کند، آفلاین هم.
     خاصیت جانبی خوب: اگر مرورگر کرش کند یا برق برود، آزمون برمی‌گردد. */
  useEffect(() => {
    if (!isActive || questions.length === 0) return;
    const persist = () => {
      const elapsedSec = startTime > 0
        ? Math.max(0, Math.floor((Date.now() - startTime) / 1000))
        : 0;
      saveResume({
        attemptId: attemptId ?? '',
        title: title ?? 'آزمون',
        mode: 'exam',
        answers: answers as Record<string, number>,
        flagged: Array.from(flagged),
        currentIndex,
        /* سؤال‌ها هم ذخیره می‌شوند — وگرنه پاسخ‌ها به سؤال‌های
           آزمون بعدی می‌چسبند (باگ بحرانی ۲۰۲۶-۱۲-۱۰) */
        questions: questions as any[],
        elapsedSec,
        durationMin,
        negativeScoreRatio,
        correctScore,
        savedAt: Date.now(),
      });
    };
    persist();
    const interval = setInterval(persist, 10000);
    return () => clearInterval(interval);
  }, [isActive, questions.length, attemptId, answers, flagged, currentIndex,
      startTime, durationMin, negativeScoreRatio, correctScore, title]);

  /* ═══ مودال «ادامه یا از اول؟» — ۲۰۲۶-۱۲-۱۰ ═══
     مالک: «اگر روی همان مبحث یا آزمون کلیک کنم، دوباره یک گزینه بیاید
            که بگوید از آزمون قبلی ادامه بدهی یا از اول شروع کنی.»
     startExam در store این را پر می‌کند و ما اینجا می‌پرسیم. */
  if (pendingResumeChoice) {
    const snap = pendingResumeChoice.snapshot as {
      title?: string; answers?: Record<string, number>;
      currentIndex?: number; elapsedSec?: number; durationMin?: number;
    };
    const sameExam = snap.title === pendingResumeChoice.incoming?.title;
    const answered = Object.keys(snap.answers ?? {}).length;
    const atQ = (snap.currentIndex ?? 0) + 1;
    const elapsedSec = Math.max(0, Number(snap.elapsedSec) || 0);
    const leftMin = Math.max(0, Math.floor(((snap.durationMin ?? 60) * 60 - elapsedSec) / 60));
    const spentMin = Math.floor(elapsedSec / 60);

    return (
      <div className="xk">
        <div className="xk-stage">
          <div className="xk-inner">
            <div className="shell" style={{ padding: '28px 26px', display: 'block' }}>
              <div className="resume-card">
                <div className="resume-badge">آزمون نیمه‌تمام داری</div>
                <h2 className="resume-title">{snap.title ?? 'آزمون'}</h2>
                <p className="resume-meta">
                  سؤال {toFaDigits(atQ)} · {toFaDigits(answered)} پاسخ داده‌ای ·
                  {' '}{toFaDigits(spentMin)} دقیقه رفته · {toFaDigits(leftMin)} دقیقه مانده
                </p>
                {!sameExam && <p className="resume-hint">این آزمون با آزمون نیمه‌تمام قبلی فرق دارد. اگر آزمون جدید را شروع کنی، پیشرفت قبلی حذف می‌شود.</p>}
                <p className="resume-hint" style={sameExam ? undefined : { display: 'none' }}>
                  از همان‌جا ادامه بدهی یا از اول شروع کنی؟
                </p>
                <div className="resume-actions">
                  <button type="button" className="btn primary" onClick={applyResume} style={sameExam ? undefined : { display: 'none' }}>
                    ادامهٔ آزمون قبلی
                  </button>
                  <button type="button" className="btn ghost" onClick={applyFresh}>
                    از اول شروع کن
                  </button>
                </div>
                <button type="button" className="resume-cancel" onClick={cancelResume}>
                  انصراف
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ═══ کارت «ادامهٔ آزمون» — ۲۰۲۶-۱۲-۱۰ ═══
     وقتی آزمون فعال نیست ولی ذخیره‌ای هست، به‌جای null این را نشان می‌دهیم.
     بدون این، ذخیرهٔ «خروج موقت» بی‌فایده بود (باگ ۷ گزارش). */
  if (!isActive && !result) {
    const snap = loadResume();
    if (!snap) return null;

    const answered = Object.keys(snap.answers).length;
    const total = snap.currentIndex >= 0 ? Math.max(snap.currentIndex + 1, answered) : answered;
    const min = Math.floor(snap.elapsedSec / 60);
    const sec = snap.elapsedSec % 60;
    const spent = `${toFaDigits(min)} دقیقه و ${toFaDigits(sec)} ثانیه`;
    const leftSec = Math.max(0, snap.durationMin * 60 - snap.elapsedSec);
    const leftMin = Math.floor(leftSec / 60);

    return (
      <div className="xk">
        <div className="xk-stage">
          <div className="xk-inner">
            <div className="shell" style={{ padding: '28px 26px', display: 'block' }}>
              <div className="resume-card">
                <div className="resume-badge">آزمون ذخیره‌شده</div>
                <h2 className="resume-title">{snap.title}</h2>
                <p className="resume-meta">
                  {toFaDigits(answered)} سؤال پاسخ داده‌ای · {spent} رفته · {toFaDigits(leftMin)} دقیقه مانده
                </p>
                <div className="resume-actions">
                  <button
                    type="button"
                    className="btn primary"
                    onClick={() => {
                      /* questions از قبل در store است — وگرنه این کارت
                         اصلاً دیده نمی‌شد. فقط state را بازیابی می‌کنیم. */
                      resumeExam(snap);
                      clearResume();
                    }}
                  >
                    ادامهٔ آزمون
                  </button>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      clearResume();
                    }}
                  >
                    دور ریختن
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (result && showResult) {
    return <ExamResult result={result} partialExit={partialExit}
      onExit={() => { reset(); setShowResult(false); setPartialExit(false); }}
      onReview={() => { setShowResult(false); setReviewMode(true); setReviewIndex(0); }}
    />;
  }

  if (reviewMode && result) {
    return <ExamReview result={result} startIndex={reviewIndex}
      onExit={() => { setReviewMode(false); reset(); }}
      onNavigate={(idx: number) => setReviewIndex(idx)}
    />;
  }

  if (questions.length === 0) return null;
  const q = questions[currentIndex];
  if (!q) return null;

  const answeredCount = getAnsweredCount();
  const flaggedCount = getFlaggedCount();
  const unansweredCount = questions.length - answeredCount;

  const handleSubmit = async (fromExitDialog = false) => {
    setSubmitting(true);
    try {
      const answerArray = questions.map((qq) => ({
        questionId: qq.id,
        selectedChoice: answers[qq.id] ?? null,
        timeSpentMs: 0,
      }));
      /* ═══ باگ ۳۱ — زمان غیبت در مدت آزمون حساب می‌شد ═══
         سرور مدت را از finishedAt − startedAt حساب می‌کرد. اما وقتی
         کاربر «خروج موقت» می‌زد، تایمر کلاینت می‌ایستاد و شروع دوباره
         startTime را جابه‌جا می‌کرد — یعنی زمانِ بیرون از آزمون هم
         در مدت ثبت می‌شد و در کارنامه و آمار می‌آمد.
         حالا همان ثانیه‌های واقعیِ فعال بودن را می‌فرستیم. */
      const activeSec = startTime > 0
        ? Math.max(1, Math.floor((Date.now() - startTime) / 1000))
        : Math.max(1, Math.floor(elapsedBeforeExit));
      const r = await fetch('/api/exam/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ attemptId, answers: answerArray, durationSec: activeSec }),
      });
      const res = await r.json();
      if (!r.ok) throw new Error(res.error);
      /* ═══ ۲۰۲۶-۱۲-۱۰ — ذخیرهٔ آزمون تمام‌شده پاک نمی‌شد ═══
         نتیجه: آزمونی که کامل تمام شده بود، دفعهٔ بعد «ادامه» پیشنهاد
         می‌داد — با پاسخ‌های یک آزمون مرده. حالا همان لحظه که نتیجه
         از سرور می‌آید، پاک می‌شود. */
      try { clearResume(); } catch { /* ignore */ }
      finishExam(res);
      const unanswered = res.unansweredCount ?? (questions.length - answeredCount);
      setPartialExit(fromExitDialog && unanswered > 0);
      setShowResult(true);
      setShowFinishConfirm(false);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'خطا');
    } finally {
      setSubmitting(false);
    }
  };

  /* ─── تبدیل به RunnerQuestion برای ExamFrame ─── */
  submitRef.current = () => { void handleSubmit(); };
  const runnerQuestions: RunnerQuestion[] = questions.map((raw, i) => ({
    id: raw.id,
    index: i + 1,
    stem: raw.stem,
    choices: raw.choices ?? [],
    correctChoice: raw.correctChoice,
    legalRef: raw.legalRef,
    explanation: raw.explanation,
    subject: typeof raw.subject === 'string' ? { title: raw.subject } : raw.subject,
    payload: { kind: 'mcq' as const },
  }));

  /* ─── نقشهٔ ایندکس‌محور — ExamFrame ایندکس می‌خواهد ─── */
  const answersByIndex: Record<number, number> = {};
  questions.forEach((qq, i) => {
    const a = answers[qq.id];
    if (a !== undefined && a !== null) answersByIndex[i] = Number(a) - 1;
  });

  const flaggedByIndex = new Set<number>();
  questions.forEach((qq, i) => {
    if (flagged.has(qq.id)) flaggedByIndex.add(i);
  });

  return (
    <>
      <ExamFrame
        questions={runnerQuestions}
        currentIndex={currentIndex}
        answers={answersByIndex}
        flagged={flaggedByIndex}
        mode="exam"
        timeLeft={timeLeft}
        subjectTitle={title}
        onPick={(zeroBased) => setAnswer(q.id, zeroBased + 1)}
        onPrev={prev}
        onNext={next}
        onJump={goToQuestion}
        onBookmark={() => toggleFlag(q.id)}
        onReport={() => setShowReport(true)}
        onExitTemp={() => {
          /* ═══ «خروج موقت» واقعی — ۲۰۲۶-۱۲-۱۰ ═══
             باگ‌های قبلی که اینجا رفع شد:
               ۱. fetch به /api/exam/resume که وجودش معلوم نبود → localStorage
               ۲. بدون await → حالا saveResume مقدار برمی‌گرداند و چک می‌شود
               ۳. toast دروغ → فقط اگر واقعاً ذخیره شد «ذخیره شد» می‌گوییم
               ۴. reset() قبل از ذخیره → حالا بعد از ذخیرهٔ موفق
               ۵. currentIndex و زمان ذخیره نمی‌شد → حالا هر دو
             تصمیم مالک (گزینهٔ ب): زمان مصرف‌شده ذخیره می‌شود تا
             تایمر بعد از بازگشت از همان‌جا ادامه دهد، نه از صفر. */
          /* ═══ محافظ: اگر startTime صفر باشد (store خالی)،
             Date.now()-0 = ۱.۷ تریلیون ثانیه! آزمون باید مرده ذخیره شود.
             این حالت وقتی رخ می‌دهد که دکمهٔ خروج دوبار زده شود. */
          const elapsedSec = startTime > 0
            ? Math.max(0, Math.floor((Date.now() - startTime) / 1000))
            : 0;

          const ok = saveResume({
            attemptId: attemptId ?? '',
            title: title ?? 'آزمون',
            mode: 'exam',
            answers: answers as Record<string, number>,
            flagged: Array.from(flagged),
            currentIndex,
            /* سؤال‌ها هم — وگرنه پاسخ‌ها به سؤال‌های آزمون بعدی می‌چسبند */
            questions: questions as any[],
            elapsedSec,
            durationMin,
            negativeScoreRatio,
            correctScore,
            savedAt: Date.now(),
          });

          if (!ok) {
            /* ذخیره نشد → آزمون را پاک نکن! کاربر باید بتواند ادامه دهد */
            toast.error('ذخیره نشد — آزمون باز ماند');
            return;
          }

          reset();
          toast.success('آزمون ذخیره شد — هر وقت خواستی ادامه بده');
        }}
        onExitResult={() => void handleSubmit(true)}
        onFinish={() => setShowFinishConfirm(true)}
        lastLabel="پایان"
        submitting={submitting}
      />

      {/* ═══ گزارش سؤال — مالک ۲۰۲۶-۱۲-۱۰: «دکمهٔ گزارش را نمی‌بینم» ═══ */}
      <ReportModal
        open={showReport}
        questionId={q.id}
        /* ═══ باگ ۱ — این مسیر وجود نداشت ═══
           /api/exam/report هیچ‌وقت ساخته نشده بود. هر گزارش سؤال
           در آزمون با 404 شکست می‌خورد. مسیر واقعی
           /api/practice/report است و همان بدنه را می‌پذیرد
           (questionId + reason + description)، پس همان را می‌فرستیم. */
        endpoint="/api/practice/report"
        onClose={() => setShowReport(false)}
      />

      {/* ═══ تأیید پایان — بدون تغییر ═══ */}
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
              <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={() => void handleSubmit()} disabled={submitting}>
                {submitting ? 'در حال محاسبه...' : 'پایان و نتیجه'}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </>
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
    grad.addColorStop(0, '#141416');
    grad.addColorStop(1, '#151314');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 600, 800);

    // Gold border
    ctx.strokeStyle = '#E86747';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 20, 560, 760);

    // Title
    ctx.fillStyle = '#E86747';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('وکیلای - شبیه‌ساز آزمون', 300, 80);

    // Score
    ctx.fillStyle = '#F4F4F5';
    ctx.font = 'bold 72px sans-serif';
    ctx.fillText(toFaDigits(result.score), 300, 200);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#8B8B93';
    ctx.fillText(`از ${toFaDigits(result.maxScore)} نمره`, 300, 240);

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
      ctx.fillStyle = '#E86747';
      ctx.font = '14px sans-serif';
      ctx.fillText('درس‌های قوی:', 300, 420);
      ctx.fillStyle = '#F4F4F5';
      ctx.font = '12px sans-serif';
      ctx.fillText(strongSubjects.join('، '), 300, 445);
    }

    // Logo text
    ctx.fillStyle = '#E86747';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('Vakilo · وکیلای', 300, 740);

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
          <p className="text-[var(--gold)] text-sm font-bold mb-2">وکیلای - شبیه‌ساز آزمون</p>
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
