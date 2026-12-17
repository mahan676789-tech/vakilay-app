'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePracticeStore } from '@/store/practice';
import { useNav } from '@/store/nav';

import { Button } from '@/components/ui/button';

import { Progress } from '@/components/ui/progress';
import { Confetti } from './confetti';
import SpringCheck from '@/components/react-bits/SpringCheck';
import CountUp from '@/components/react-bits/CountUp';
import { X, Check, Clock, Zap, Target, Award, RotateCcw, AlertCircle, BookText, CheckCircle2, XCircle } from 'lucide-react';
import { ExamFrame } from './_runner/ExamFrame';
import type { RunnerQuestion } from './_runner/types';
import { practiceToRunner } from './_runner/adapters';
import './_runner/exam2.css';
import { ReportModal } from './_runner/ReportModal';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';
import { toast } from 'sonner';
import { savePracticeResume, clearPracticeResume } from '@/lib/practice-resume';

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
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDesc, setReportDesc] = useState('');
  const [reporting, setReporting] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  // v2.28 (1.15ب): highlight the finish button once every question is answered
  const allAnswered = questions.length > 0 && Object.keys(answers).length >= questions.length;

  /* ═══════════════════════════════════════════════════════════════════
     ۲۰۲۶-۱۲-۱۰ — ذخیرهٔ خودکار تمرین
     تصمیم مالک: «خودکار ادامه بده» · «تمرین تایمر ندارد» · «همان مبحث»

     هر تغییری در پاسخ، نشان، یا ایندکس → ذخیره در localStorage.
     بعد وقتی کاربر همان مبحث را باز می‌کند، startSession در store
     خودکار همان جلسه را برمی‌گرداند — بدون پرسیدن هیچ سؤالی.

     چرا useEffect و نه دکمه؟ چون «خودکار» یعنی کاربر نباید هیچ
     کاری بکند. حتی اگر مرورگر کرش کند یا برق برود، جلسه برمی‌گردد.

     چرا وابستگی‌ها این‌ها هستند؟ چون فقط این‌ها تغییر می‌کنند.
     questions در طول جلسه ثابت است، پس لازم نیست در وابستگی باشد —
     ولی هست تا اگر جلسهٔ تازه شروع شد، بلافاصله ذخیره شود.
     ═══════════════════════════════════════════════════════════════════ */
  useEffect(() => {
    if (!isActive || questions.length === 0) return;
    if (!modeLabel) return;
    const persist = () => {
      try {
        savePracticeResume({
          label: modeLabel,
          mode: String(mode),
          questions: questions as any[],
          answers: answers as any,
          bookmarks: Array.from(bookmarks),
          currentIndex,
          savedAt: Date.now(),
        });
      } catch {
        /* localStorage در حالت خصوصی — بی‌صدا نادیده بگیر */
      }
    };
    persist();
    const interval = setInterval(persist, 5000);
    return () => clearInterval(interval);
  }, [isActive, questions, answers, bookmarks, currentIndex, modeLabel, mode]);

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
         Now it opens the real mistakes practice mode.
         باگ ۲۵: ولی هنوز mode: 'random' بود — یعنی «مرور اشتباه‌ها»
         سؤال‌های تصادفی می‌آورد، نه اشتباه‌های خود دانش‌آموز.
         مود 'mistakes' در PracticeMode تعریف شده و در
         /api/practice/modes هم پیاده شده است. */
      /* S34: ویو «practice» دیگر mode نمی‌پذیرد (حذف تمرین نامحدود/تصادفی)،
         ولی «مرور اشتباهات» باید سؤال‌های اشتباه را بیاورد نه صفحهٔ تمرین.
         راه‌حل: مستقیم همان API را می‌خوانیم و جلسه را از نو می‌زنیم. */
      onReviewMistakes={async () => {
        setShowSummary(false);
        reset();
        try {
          const r = await fetch('/api/practice/mistakes');
          const d = await r.json();
          if (!d.questions || d.questions.length === 0) {
            toast.info('تبریک! هیچ اشتباهی برای مرور نداری');
            setView({ name: 'practice' });
            return;
          }
          startSession(d.questions, 'mistakes', 'اشتباهات من');
        } catch {
          toast.error('خطا در بارگذاری اشتباهات');
          setView({ name: 'practice' });
        }
      }}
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
        body: JSON.stringify({ questionId: qid, reason: reportReason, description: reportDesc }),
      });
      if (r.ok) {
        toast.success('گزارش شما ثبت شد. سپاس از همراهی شما!');
        setShowReportModal(false);
        setReportReason('');
        setReportDesc('');
      } else { toast.error('ثبت گزارش انجام نشد؛ دوباره تلاش کن'); }
    } catch { toast.error('خطا در ثبت گزارش'); }
    finally { setReporting(false); }
  };

  /* ─── تبدیل به ExamFrame ─── */
  const runnerQ: RunnerQuestion = practiceToRunner(q, currentIndex);

  /* همهٔ سؤالات با correctChoice — ExamFrame خودش reveal را کنترل می‌کند */
  const allRunnerQs: RunnerQuestion[] = questions.map((qq, i) => practiceToRunner(qq, i));

  const answersByIndex: Record<number, number> = {};
  questions.forEach((qq, i) => {
    const a = answers[qq.id];
    if (a && typeof a.choice === 'number') answersByIndex[i] = a.choice - 1;
  });

  const bookmarkedIdx = new Set<number>();
  questions.forEach((qq, i) => {
    const bid = (qq as { realQuestionId?: string }).realQuestionId || qq.id;
    if (bookmarks.has(bid)) bookmarkedIdx.add(i);
  });

  const isLastQ = currentIndex === questions.length - 1;
  const allDone = Object.keys(answers).length >= questions.length;

  return (
    <div className="fixed inset-0 z-[100] bg-background overflow-hidden">
      <Confetti trigger={showSummary ? 1 : 0} count={100} />

      <ExamFrame
        questions={allRunnerQs}
        currentIndex={currentIndex}
        answers={answersByIndex}
        flagged={bookmarkedIdx}
        mode="practice"
        subjectTitle={modeLabel}
        /* ═══ باگ ۲۶ — تبدیل مبنای شماره‌گذاری ═══
           ExamFrame ایندکس گزینه را ۰-مبنا می‌فرستد (idx از map).
           اما PracticeQuestion.correctChoice در دیتابیس ۱-مبناست و
           answerQuestion با choice === correctChoice مقایسه می‌کند.
           بدون این +۱، هر پاسخ «غلط» ثبت می‌شد. */
        onPick={(zeroBased) => { void handleAnswer(zeroBased + 1); }}
        onPrev={prevQuestion}
        onNext={() => {
          if (currentIndex < questions.length - 1) nextQuestion();
          else if (allDone) { finishSession(); setShowSummary(true); }
        }}
        onJump={(i) => {
          const delta = i - currentIndex;
          for (let k = 0; k < Math.abs(delta); k++) {
            if (delta > 0) nextQuestion(); else prevQuestion();
          }
        }}
        onBookmark={() => toggleBookmark(qid)}
        onReport={() => setShowReportModal(true)}
        onExitTemp={() => {
          /* ═══ ۲۰۲۶-۱۲-۱۰ — قبلاً اینجا reset() بود و همه چیز می‌رفت ═══
             حالا اول ذخیره می‌شود، بعد پاک. اگر ذخیره شکست بخورد،
             جلسه باز می‌ماند تا کاربر چیزی از دست ندهد.
             (همان الگویی که در آزمون با V10 جواب داد) */
          const ok = savePracticeResume({
            label: modeLabel,
            mode: String(mode),
            questions: questions as any[],
            answers: answers as any,
            bookmarks: Array.from(bookmarks),
            currentIndex,
            savedAt: Date.now(),
          });
          if (!ok) {
            toast.error('ذخیره نشد — تمرین باز ماند');
            return;
          }
          reset();
          setView({ name: 'dashboard' });
          toast.success('تمرین ذخیره شد — هر وقت خواستی ادامه بده');
        }}
        lastLabel={allDone ? 'مشاهدهٔ نتیجه' : 'بعد'}
        onFinish={() => {
          if (allDone) { finishSession(); setShowSummary(true); }
        }}
        onExitResult={() => {
          /* مالک: «دکمهٔ دیدن کارنامه را ندارد» */
          finishSession();
          setShowSummary(true);
        }}
      />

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
                      : 'border-border'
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

