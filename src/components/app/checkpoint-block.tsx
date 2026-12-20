'use client';

/**
 * CheckpointBlock — نقطهٔ کنترلی درسنامه وکیلای
 * جریان: درس ← نقطهٔ کنترلی ← درس ← ...
 * ۵ نوع سؤال: چهارگزینه‌ای · صحیح/غلط · جای خالی (بانک کلمه، بدون بلور) · دسته‌بندی · تطبیق
 * + فلش‌کارت‌های سه‌بعدی با سطح سختی (آسان/متوسط/سخت)
 * قانون: هر پاسخ تحلیل دارد · نمرهٔ زیر ۷۰٪ → ثبت در «نقاط ضعف» برای مرور هفتهٔ بعد
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
  CheckCircle2, XCircle, ArrowLeft, RotateCcw, Target, Sparkles,
  Lightbulb, Check,
} from 'lucide-react';
import { toast } from 'sonner';
import { toFaDigits } from '@/lib/icons';

/* ─── انواع داده ─── */
export type CpQuestion =
  | { type: 'mcq'; stem: string; options: string[]; answerIndex: number; analysis: string; source?: string | null }
  | { type: 'tf'; stem: string; answer: boolean; analysis: string }
  | { type: 'fill'; prompt?: string; sentence: string; options: string[]; answerIndex: number; analysis: string }
  | { type: 'categorize'; prompt: string; buckets: { name: string; cards: string[] }[]; analysis: string }
  | { type: 'match'; prompt: string; pairs: { left: string; right: string }[]; analysis: string };

export interface CpFlashcard { front: string; back: string }

export interface CpPayload { questions: CpQuestion[]; flashcards: CpFlashcard[] }

export interface CpCheckpoint {
  id: string;
  order: number;
  title: string;
  station: string | null;
  payload: CpPayload;
  myResult: { score: number; total: number; passed: boolean } | null;
}

interface Props {
  checkpoint: CpCheckpoint;
  onCompleted: (checkpointId: string, result: { score: number; total: number; passed: boolean }) => void;
}

type Rating = 'ez' | 'md' | 'hd';
/* v2.29 (cubic review #1): we used to store only a boolean per question.
   Going back remounted the question with empty local state, so the student saw a
   blank question while `answers` already held their verdict — and picking again was
   silently ignored (score stayed the old one). Now the raw pick is kept too and is
   fed back to the question component so the saved state is *rendered*. */
/* v3.1 (cubic round 2): previously the categorize/match answer was a map of
   *position indexes inside a shuffled pool*. The pool is reshuffled on every mount,
   so the same index pointed at a DIFFERENT card when the student went back, and the
   locked review showed the wrong cards. It is now keyed by the card's own text,
   which is stable across shuffles. */
type CpPick = { ok: boolean; pick: number | boolean | Record<number, number> };

/* Index of a card inside the flat, unshuffled bucket list - identical to the
   index flatMap would give it before any shuffle. */
function flatIndex(buckets: { cards: string[] }[], bi: number, ci: number): number {
  let n = 0;
  for (let i = 0; i < bi; i++) n += buckets[i].cards.length;
  return n + ci;
}

/* v3.2: answers are keyed by a card's index in the ORIGINAL (unshuffled) array.
   That index never changes when the pool is reshuffled, and - unlike the card
   text - it stays unique even when two buckets hold the same word. */
const shuffle = <T,>(arr: T[]): T[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* ═══════════════ سؤال چهارگزینه‌ای ═══════════════ */
function McqQ({ q, onDone, initialPick }: { q: Extract<CpQuestion, { type: 'mcq' }>; onDone: (ok: boolean, pick: number | boolean | Record<number, number>) => void; initialPick?: number | boolean | Record<number, number> }) {
  /* v3.1 (cubic round 2, not reported): McqQ took no initialPick at all, so a multiple-choice
     question came back blank and the student could silently re-answer it while the old score
     stayed. The saved pick is now rendered like every other question type. */
  const [pick, setPick] = useState<number | null>(typeof initialPick === 'number' ? initialPick : null);
  const done = pick !== null;
  return (
    <div className="space-y-3">
      <p className="cp-stem">{q.stem}</p>
      {q.source && <span className="cp-src">{q.source}</span>}
      <div className="space-y-2">
        {q.options.map((opt, i) => {
          const isAns = i === q.answerIndex;
          const state = !done ? 'idle' : isAns ? 'ok' : i === pick ? 'no' : 'dim';
          return (
            <button
              key={i}
              type="button"
              disabled={done}
              onClick={() => { setPick(i); onDone(i === q.answerIndex, i); }}
              className={`cp-opt cp-opt-${state}`}
            >
              <span className="cp-opt-num">{toFaDigits(i + 1)}</span>
              <span className="flex-1">{opt}</span>
              {done && isAns && <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />}
              {done && i === pick && !isAns && <XCircle className="w-4.5 h-4.5 shrink-0" />}
            </button>
          );
        })}
      </div>
      <CpAnalysis show={done} text={q.analysis} />
    </div>
  );
}

/* ═══════════════ صحیح / غلط ═══════════════ */
function TfQ({ q, onDone, initialPick }: { q: Extract<CpQuestion, { type: 'tf' }>; onDone: (ok: boolean, pick: number | boolean | Record<number, number>) => void; initialPick?: number | boolean | Record<number, number> }) {
  const [pick, setPick] = useState<boolean | null>(typeof initialPick === 'boolean' ? initialPick : null); // v2.29: restored
  const done = pick !== null;
  return (
    <div className="space-y-3">
      <p className="cp-stem">{q.stem}</p>
      <div className="grid grid-cols-2 gap-2">
        {[true, false].map((v) => {
          const isAns = v === q.answer;
          const state = !done ? 'idle' : isAns ? 'ok' : v === pick ? 'no' : 'dim';
          return (
            <button
              key={String(v)}
              type="button"
              disabled={done}
              onClick={() => { setPick(v); onDone(v === q.answer, v); }}
              className={`cp-tf cp-tf-${state}`}
            >
              {v ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              {v ? 'صحیح' : 'غلط'}
            </button>
          );
        })}
      </div>
      <CpAnalysis show={done} text={q.analysis} />
    </div>
  );
}

/* ═══════════════ جای خالی — بانک کلمه (بدون بلور) ═══════════════ */
function FillQ({ q, onDone, initialPick }: { q: Extract<CpQuestion, { type: 'fill' }>; onDone: (ok: boolean, pick: number | boolean | Record<number, number>) => void; initialPick?: number | boolean | Record<number, number> }) {
  const [pick, setPick] = useState<number | null>(typeof initialPick === 'number' ? initialPick : null); // v2.29: restored
  const done = pick !== null;
  const opts = useMemo(() => q.options.map((t, i) => ({ t, i })), [q]);
  const [sentencePre, sentencePost] = useMemo(() => {
    const m = q.sentence.match(/^(.*?)((?:\.{3,}|…+))([\s\S]*)$/);
    return m ? [m[1], m[3]] : [q.sentence, ''];
  }, [q.sentence]);
  return (
    <div className="space-y-4">
      <p className="cp-stem">{q.prompt || 'جای خالی را با گزینهٔ درست پر کن'}</p>
      <div className="cp-sentence">
        {sentencePre}
        <span className={`cp-slot ${done ? (pick === q.answerIndex ? 'cp-slot-ok' : 'cp-slot-no') : ''}`}>
          {done && pick !== null ? q.options[pick] : '..........'}
        </span>
        {sentencePost}
      </div>
      <div className="flex flex-wrap gap-2 justify-center">
        {opts.map(({ t, i }) => {
          const state = !done ? 'idle' : i === q.answerIndex ? 'ok' : i === pick ? 'no' : 'dim';
          return (
            <button
              key={i}
              type="button"
              disabled={done}
              onClick={() => { setPick(i); onDone(i === q.answerIndex, i); }}
              className={`cp-word cp-word-${state}`}
            >
              {t}
            </button>
          );
        })}
      </div>
      <CpAnalysis show={done} text={q.analysis} />
    </div>
  );
}

/* ═══════════════ دسته‌بندی — کارت‌ها ← سطل‌ها ═══════════════ */
function CatQ({ q, onDone, initialPick }: { q: Extract<CpQuestion, { type: 'categorize' }>; onDone: (ok: boolean, pick: number | boolean | Record<number, number>) => void; initialPick?: number | boolean | Record<number, number> }) {
  const pool = useMemo(() => {
    // oidx = position in the flat, unshuffled list. Stable AND unique.
    const all = q.buckets.flatMap((b, bi) => b.cards.map((c, ci) => ({ c, bi, oidx: flatIndex(q.buckets, bi, ci) })));
    return shuffle(all);
  }, [q]);
  /* v2.29: restore the saved assignment so going back shows the same answer */
  const [assigned, setAssigned] = useState<Record<number, number>>(
    initialPick && typeof initialPick === 'object' ? (initialPick as Record<number, number>) : {}
  ); // originalIdx -> bucketIdx  (v3.2: unique even when two cards share a word)
  const [sel, setSel] = useState<number | null>(null);
  /* v2.29: if we came back to an answered question, it is already checked+locked */
  const [checked, setChecked] = useState(!!initialPick);
  const allAssigned = pool.every((p) => assigned[p.oidx] !== undefined);
  const perfect = pool.every((p) => assigned[p.oidx] === p.bi);
  return (
    <div className="space-y-3">
      <p className="cp-stem">{q.prompt}</p>
      {/* کارت‌های باقی‌مانده */}
      {!allAssigned && (
        <div className="cp-pool">
          {pool.map((p, i) => assigned[p.oidx] === undefined ? (
            <button
              key={i}
              type="button"
              className={`cp-word ${sel === i ? 'cp-word-picked' : 'cp-word-idle'}`}
              onClick={() => setSel(sel === i ? null : i)}
            >{p.c}</button>
          ) : null)}
        </div>
      )}
      {sel !== null && !checked && (
        <p className="text-xs text-center text-muted-foreground">حالا سطلِ درست این کارت را انتخاب کن:</p>
      )}
      {/* سطل‌ها */}
      <div className={`grid gap-2 ${q.buckets.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {q.buckets.map((b, bi) => (
          <button
            key={bi}
            type="button"
            disabled={checked || sel === null}
            onClick={() => { if (sel !== null) { const k = pool[sel].oidx; setAssigned(a => ({ ...a, [k]: bi })); setSel(null); } }}
            className={`cp-bucket ${sel !== null && !checked ? 'cp-bucket-active' : ''}`}
          >
            <div className="cp-bucket-h">{b.name}</div>
            <div className="space-y-1.5">
              {pool.map((p, i) => assigned[p.oidx] === bi ? (
                <div key={i} className={`cp-assigned ${checked ? (p.bi === bi ? 'cp-assigned-ok' : 'cp-assigned-no') : ''}`}>
                  <span className="flex-1">{p.c}</span>
                  {checked && (p.bi === bi ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />)}
                </div>
              ) : null)}
            </div>
          </button>
        ))}
      </div>
      {!checked && allAssigned && (
        <button type="button" className="cp-next" onClick={() => { setChecked(true); onDone(perfect, assigned); }}>
          <Check className="w-4 h-4" /> بررسی دسته‌بندی
        </button>
      )}
      <CpAnalysis show={checked} text={q.analysis} />
    </div>
  );
}

/* ═══════════════ تطبیق — راست ← چپ ═══════════════ */
function MatchQ({ q, onDone, initialPick }: { q: Extract<CpQuestion, { type: 'match' }>; onDone: (ok: boolean, pick: number | boolean | Record<number, number>) => void; initialPick?: number | boolean | Record<number, number> }) {
  const rights = useMemo(() => shuffle(q.pairs.map((p, i) => ({ t: p.right, i }))), [q]);
  /* v2.29: restore the saved pairing */
  const [pairs, setPairs] = useState<Record<number, number>>(
    initialPick && typeof initialPick === 'object' ? (initialPick as Record<number, number>) : {}
  ); // leftIdx -> rightIdx  (v3.2: left column is never reshuffled)
  const [selL, setSelL] = useState<number | null>(null);
  const [checked, setChecked] = useState(!!initialPick);
  const allPaired = Object.keys(pairs).length === q.pairs.length;
  const correctCount = q.pairs.filter((_, li) => pairs[li] === li).length;
  return (
    <div className="space-y-3">
      <p className="cp-stem">{q.prompt || 'هر موردِ ستون راست را به مورد درستِ ستون چپ وصل کن'}</p>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          {q.pairs.map((p, li) => {
            const paired = pairs[li] !== undefined;
            const ok = checked && pairs[li] === li;
            return (
              <button
                key={li}
                type="button"
                disabled={paired || checked}
                onClick={() => setSelL(li)}
                className={`cp-match cp-match-${checked ? (ok ? 'ok' : 'no') : paired ? 'done' : selL === li ? 'sel' : 'idle'}`}
              >
                {p.left}
              </button>
            );
          })}
        </div>
        <div className="space-y-1.5">
          {rights.map((r) => {
            const usedBy = Object.keys(pairs).find((k) => pairs[Number(k)] === r.i);
            const ok = checked && usedBy !== undefined && Number(usedBy) === r.i;
            return (
              <button
                key={r.i}
                type="button"
                disabled={usedBy !== undefined || checked}
                onClick={() => { if (selL !== null) { const k = selL; setPairs(p => ({ ...p, [k]: r.i })); setSelL(null); } }}
                className={`cp-match cp-match-${checked ? (ok ? 'ok' : 'no') : usedBy !== undefined ? 'done' : 'idle'}`}
              >
                {r.t}
              </button>
            );
          })}
        </div>
      </div>
      {!checked && allPaired && (
        <button type="button" className="cp-next" onClick={() => { setChecked(true); onDone(correctCount === q.pairs.length, pairs); }}>
          <Check className="w-4 h-4" /> بررسی تطبیق
        </button>
      )}
      {!checked && !allPaired && selL !== null && (
        <p className="text-xs text-center text-muted-foreground">حالا گزینهٔ درستِ ستون چپ را از ستون راست انتخاب کن</p>
      )}
      <CpAnalysis show={checked} text={q.analysis} />
    </div>
  );
}

/* ═══════════════ تحلیل پاسخ (قانون اصلی) ═══════════════ */
function CpAnalysis({ show, text }: { show: boolean; text: string }) {
  if (!show || !text) return null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="cp-analysis"
    >
      <div className="flex items-center gap-1.5 mb-1 text-[var(--gold)]">
        <Lightbulb className="w-4 h-4" />
        <span className="text-xs font-bold">تحلیل پاسخ</span>
      </div>
      <p className="text-sm leading-7">{text}</p>
    </motion.div>
  );
}

/* ═══════════════ فلش‌کارت سه‌بعدی + سطح سختی ═══════════════ */
function CpFlashcard({ card, index, total, onRate }: {
  card: CpFlashcard; index: number; total: number; onRate: (r: Rating) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const reduceMotion = useReducedMotion();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>فلش‌کارت {toFaDigits(index + 1)} از {toFaDigits(total)}</span>
        <span>{index + 1}/{total}</span>
      </div>
      <button
        type="button"
        className={`cp-fc ${flipped ? 'cp-fc-flipped' : ''}`}
        onClick={() => setFlipped(f => !f)}
        aria-label={flipped ? 'نمایش روی کارت' : 'نمایش پاسخ'}
      >
        {/* v13: فلیپ فنری — فیزیک فنر (stiffness 260/damping 20) زنده‌تر از منحنی ثابت؛
            در حالت کاهش حرکت فوری می‌ماند */}
        <motion.div
          className="cp-fc-inner"
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 20 }}
        >
          <div className="cp-fc-face cp-fc-front">
            <span className="cp-fc-q">{card.front}</span>
            <span className="cp-fc-hint">برای دیدن پاسخ، کارت را لمس کن</span>
          </div>
          <div className="cp-fc-face cp-fc-back">
            <span className="cp-fc-a">{card.back}</span>
          </div>
        </motion.div>
      </button>
      <AnimatePresence>
        {flipped && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-2"
          >
            <p className="text-xs text-center text-muted-foreground">چقدر خوب بلدی؟</p>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" className="cp-rate cp-rate-ez" onClick={() => onRate('ez')}>
                <Sparkles className="w-4 h-4" /> آسان
              </button>
              <button type="button" className="cp-rate cp-rate-md" onClick={() => onRate('md')}>
                <Target className="w-4 h-4" /> متوسط
              </button>
              <button type="button" className="cp-rate cp-rate-hd" onClick={() => onRate('hd')}>
                <RotateCcw className="w-4 h-4" /> سخت
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ═══════════════ بلوک اصلی نقطهٔ کنترلی ═══════════════ */
export function CheckpointBlock({ checkpoint, onCompleted }: Props) {
  const { payload } = checkpoint;
  const questions = payload.questions || [];
  const cards = payload.flashcards || [];
  const total = questions.length;

  const [phase, setPhase] = useState<'start' | 'questions' | 'cards' | 'result'>(
    checkpoint.myResult ? 'result' : 'start'
  );
  const [qi, setQi] = useState(0);
  const [answers, setAnswers] = useState<CpPick[]>([]); // v2.29: was boolean[]
  /* صحیح‌ها از خود پاسخ‌ها مشتق می‌شود — ضد ناسازگاری */
  const correctSoFar = useMemo(() => answers.filter(a => a.ok).length, [answers]);
  const [ci, setCi] = useState(0);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [result, setResult] = useState<{ score: number; total: number; passed: boolean } | null>(checkpoint.myResult);
  const [weakSaved, setWeakSaved] = useState(false);
  /* v11: عدد XP شناور هنگام برد */
  const [xpFloat, setXpFloat] = useState<number | null>(null);

  /* ═══ v14 — تثبیت اسکرول (باگ «میبرده به آخر درسنامه») ═══
     هنگام تعویض سؤال/ظهور تحلیل/نتیجه، بلوک تغییر ارتفاع می‌دهد؛ اگر لنگر اسکرول
     مرورگر داخل بلوک باشد (گزینهٔ کلیک‌شده unmount می‌شود) ویوپورت به پایین پرت می‌شود.
     راه‌حل: قبل از هر تغییر، top بلوک را قفل می‌کنیم و بعد از رندر/انیمیشن،
     هر فریم اختلاف را با scrollBy جبران می‌کنیم تا موقعیت مطالعه دست‌نخورده بماند. */
  const blockRef = useRef<HTMLDivElement>(null);
  const holdTopRef = useRef<number | null>(null);
  const holdScrollYRef = useRef(0);
  const holdRafRef = useRef(0);

  /* فقط وقتی صفحه ساکن است قفل کن — اگر اسکرولی در جریان است (مومنتوم موبایل /
     اسکرول نرم لنگر درسنامه) دست نمی‌زنیم تا با حرکت عمدی بجنگد */
  const holdSteady = useCallback(() => {
    holdTopRef.current = blockRef.current ? blockRef.current.getBoundingClientRect().top : null;
    holdScrollYRef.current = window.scrollY;
  }, []);

  useEffect(() => {
    const target = holdTopRef.current;
    if (target == null) return;
    /* فریم اول: اگر بین کلیک و اکنون صفحه حرکت کرده → اسکرول عمدی در جریان است → صرف‌نظر */
    if (Math.abs(window.scrollY - holdScrollYRef.current) > 2) {
      holdTopRef.current = null;
      return;
    }
    let frames = 0;
    const tick = () => {
      const el = blockRef.current;
      if (el && holdTopRef.current != null) {
        const diff = el.getBoundingClientRect().top - holdTopRef.current;
        if (Math.abs(diff) > 1) window.scrollBy(0, diff);
      }
      /* ~۰٫۷ ثانیه پایش: شامل انیمیشن خروج/ورود AnimatePresence و جبران لنگر مرورگر */
      if (++frames < 42) holdRafRef.current = requestAnimationFrame(tick);
      else holdTopRef.current = null;
    };
    holdRafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(holdRafRef.current);
  }, [phase, qi, ci, answers.length, ratings.length, result]);

  /* ضد دابل‌تپ: هر سؤال فقط یک پاسخ ثبت می‌کند — دابل‌کلیک/تپ سریع پاسخ تکراری اضافه نمی‌کند
     (قبلاً همین باعث answers اضافه و خطای «answers length mismatch» در پایان می‌شد) */
  /* v2.29 (cubic review #1): the old guard `if (a.length > qi) return a` meant that a
     student who went back and changed their mind saw the new pick highlighted while the
     score silently kept the OLD verdict. Now the stored entry is *replaced* when the
     student re-answers the same question. */
  const answerQ = useCallback((ok: boolean, pick: number | boolean | Record<number, number>) => {
    holdSteady();
    setAnswers(a => {
      const next = [...a];
      next[qi] = { ok, pick };   // index = question index → order is guaranteed
      return next;
    });
  }, [qi, holdSteady]);

  const submit = useCallback(async (ansRaw: CpPick[], rat: Rating[]) => {
    if (submittingRef.current) return; // ضد دابل‌سابمیت
    submittingRef.current = true;
    holdSteady();
    setSubmitting(true);
    try {
      const r = await fetch('/api/checkpoints/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        /* F-09: علاوه بر ادعای بولی، انتخابِ واقعی هر سؤال هم فرستاده می‌شود تا
           سرور خودش از روی payload نقطهٔ کنترلی نمره بدهد (نه از حرف کلاینت). */
        body: JSON.stringify({
          checkpointId: checkpoint.id,
          answers: ansRaw.map(a => a.ok),
          picks: ansRaw.map(a => (a.pick === undefined ? null : a.pick)),
          ratings: rat,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'خطا در ثبت نتیجه');
      const res = { score: d.score, total: d.total, passed: d.passed };
      setResult(res);
      setWeakSaved(!!d.weakPointCreated);
      setPhase('result');
      onCompleted(checkpoint.id, res);
      /* v11: جشن گذر از نقطهٔ کنترلی — کانفتی طلایی برند (به کاهش حرکت احترام می‌گذارد) */
      if (d.passed) {
        confetti({
          particleCount: 110,
          spread: 80,
          startVelocity: 38,
          origin: { y: 0.72 },
          colors: ['#F68656', '#E86747', '#E86747', '#FFFFFF', '#F68656'],
          disableForReducedMotion: true,
        });
      }
      if (d.xpEarned > 0) {
        setXpFloat(d.xpEarned);
        window.setTimeout(() => setXpFloat(null), 1700);
        toast.success(<><span dir="ltr">+{toFaDigits(d.xpEarned)}</span> امتیاز تجربه</>);
        window.dispatchEvent(new CustomEvent('vakilo:gamification', { detail: { type: 'xp_gained', data: { xpEarned: d.xpEarned } } }));
      }
    } catch (e: unknown) {
      toast.error((e as Error).message || 'خطا در ثبت نتیجه');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [checkpoint.id, onCompleted, holdSteady]);

  const rateCard = useCallback((r: Rating) => {
    holdSteady();
    const next = [...ratings, r];
    setRatings(next);
    if (ci + 1 < cards.length) {
      setCi(ci + 1);
    } else {
      void submit(answers, next);
    }
  }, [ci, cards.length, ratings, answers, submit, holdSteady]);

  const restart = useCallback(() => {
    holdSteady();
    setQi(0); setAnswers([]); setCi(0); setRatings([]); setResult(null); setWeakSaved(false);
    setPhase('questions');
  }, [holdSteady]);

  const q = questions[qi];

  return (
    <div className="cp-block" data-cp-id={checkpoint.id} ref={blockRef}>
      {/* v11: عدد XP شناور — حس برد به سبک دولینگو */}
      <AnimatePresence>
        {xpFloat !== null && (
          <motion.div
            key="xp-float"
            initial={{ opacity: 0, y: 16, scale: 0.7 }}
            animate={{ opacity: 1, y: -42, scale: 1 }}
            exit={{ opacity: 0, y: -58 }}
            transition={{ duration: 1.05, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-x-0 top-14 z-10 text-center text-lg font-extrabold"
            style={{ color: 'var(--gold, #E86747)', textShadow: '0 2px 14px rgba(232,103,71,.65)' }}
          >
            <span dir="ltr" style={{ display: 'inline-block', unicodeBidi: 'isolate' }}>+{toFaDigits(xpFloat)} XP</span>
          </motion.div>
        )}
      </AnimatePresence>
      {/* هدر */}
      <div className="cp-head">
        <div className="flex items-center gap-2 min-w-0">
          <span className="cp-badge">
            <Target className="w-3.5 h-3.5" />
            نقطهٔ کنترلی{checkpoint.station ? ` · ${checkpoint.station}` : ''}
          </span>
          <span className="cp-title truncate">{checkpoint.title}</span>
        </div>
        {phase === 'questions' && (
          <span className="cp-counter">{toFaDigits(correctSoFar)} درست · {toFaDigits(qi + 1)} از {toFaDigits(total)}</span>
        )}
        {result && phase === 'result' && (
          <span className={`cp-counter ${result.passed ? 'cp-pass' : 'cp-fail'}`}>
            {toFaDigits(result.score)} از {toFaDigits(result.total)}
          </span>
        )}
      </div>
      {phase !== 'start' && phase !== 'result' && (
        <div className="cp-progress"><div className="cp-progress-fill" style={{
          /* v13: scaleX به‌جای width — بدون چیدمان‌ریزی (INP)؛ در RTL از راست پر می‌شود */
          transform: `scaleX(${phase === 'questions' ? (qi + (answers.length > qi ? 1 : 0)) / Math.max(1, total) : 1})`
        }} /></div>
      )}

      {/* شروع */}
      {phase === 'start' && (
        <div className="cp-start">
          <div className="cp-start-row">
            <span className="cp-start-info">
              {toFaDigits(total)} سؤال{cards.length ? ` + ${toFaDigits(cards.length)} فلش‌کارت` : ''}
            </span>
            <button type="button" className="cp-next" onClick={() => setPhase('questions')}>
              شروع نقطهٔ کنترلی <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* سؤالات */}
      {phase === 'questions' && q && (
        <div className="cp-body">
          <AnimatePresence mode="wait">
            <motion.div
              key={qi}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.13 }}
            >
              {/* v2.29: initialPick restores the saved answer when the student goes back */}
              {/* v3.1 (cubic round 2): the `as number | undefined` casts are gone. They were
                  hiding the fact that `pick` is a union - a boolean answer was being handed to a
                  component that only accepted a number. Each question component narrows it itself. */}
              {q.type === 'mcq' && <McqQ key={qi} q={q} onDone={answerQ} initialPick={answers[qi]?.pick} />}
              {q.type === 'tf' && <TfQ key={qi} q={q} onDone={answerQ} initialPick={answers[qi]?.pick} />}
              {q.type === 'fill' && <FillQ key={qi} q={q} onDone={answerQ} initialPick={answers[qi]?.pick} />}
              {q.type === 'categorize' && <CatQ key={qi} q={q} onDone={answerQ} initialPick={answers[qi]?.pick} />}
              {q.type === 'match' && <MatchQ key={qi} q={q} onDone={answerQ} initialPick={answers[qi]?.pick} />}
              {/* دکمهٔ قبلی — v2.24 (گام ۱.۱۳): ناوبری واقعی، نه اسکرول */}
              {qi > 0 && (
                <button type="button" className="cp-prev mt-4" onClick={() => {
                  holdSteady();
                  setQi(qi - 1);
                }} disabled={submitting}>
                  <ArrowLeft className="w-4 h-4 rotate-180" />
                  سؤال قبلی
                </button>
              )}
              {/* دکمهٔ بعدی بعد از پاسخ */}
              {answers.length > qi && (
                <button type="button" className="cp-next mt-4" onClick={() => {
                  holdSteady();
                  if (qi + 1 < total) setQi(qi + 1);
                  else if (cards.length > 0) setPhase('cards');
                  else void submit(answers, ratings);
                }} disabled={submitting}>
                  {qi + 1 < total ? 'سؤال بعدی' : cards.length > 0 ? 'رفتن به فلش‌کارت‌ها' : submitting ? 'در حال ثبت…' : 'پایان و ثبت نتیجه'}
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}

      {/* فلش‌کارت‌ها */}
      {phase === 'cards' && cards.length > 0 && (
        <div className="cp-body">
          <CpFlashcard
            key={ci}
            card={cards[ci]}
            index={ci}
            total={cards.length}
            onRate={rateCard}
          />
        </div>
      )}

      {/* نتیجه */}
      {phase === 'result' && result && (
        <div className="cp-result">
          <div className={`cp-result-badge ${result.passed ? 'cp-pass' : 'cp-fail'}`}>
            {result.passed ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            {result.passed ? 'نقطهٔ کنترلی را گذراندی' : 'هنوز جای یک مرور دارد'}
          </div>
          <p className="cp-result-line">
            {toFaDigits(result.score)} پاسخ درست از {toFaDigits(result.total)}
            {result.passed ? ' — آفرین!' : ''}
          </p>
          {!result.passed && (
            <p className="cp-weak-note">
              {weakSaved
                ? 'اشکالی ندارد — اشتباه جزو مسیر یادگیری است. این بخش به «نقاط ضعف» اضافه شد تا هفتهٔ بعد با هم مرورش کنیم.'
                : 'نزدیک بودی! مفهوم‌های همین بخش را یک‌بار دیگر مرور کن و دوباره امتحان بگیر — این‌بار می‌گیری‌اش.'}
            </p>
          )}
          <button type="button" className="cp-retry" onClick={restart}>
            <RotateCcw className="w-4 h-4" /> دوباره
          </button>
        </div>
      )}
    </div>
  );
}

export default CheckpointBlock;
