'use client';

/**
 * ═══════════════════════════════════════════════════════════════════════
 *  ExamFrame — قاب واحد آزمون — تصمیم مالک ۲۰۲۶-۱۲-۱۰
 * ═══════════════════════════════════════════════════════════════════════
 *
 *  این کامپوننت «آینهٔ» فایل تأییدشده است:
 *    /home/user/design/وکیلی-طرح-آزمون.html   (439,681B · md5 89c337fd…)
 *
 *  قاعدهٔ کار: هر چه در طرح است، اینجا هست. هر چه نیست، اینجا نیست.
 *
 *  ┌───────────────────────────────────────────────────────────────────┐
 *  │ ● حقوق مدنی │ سؤال ۳ از ۱۰ │            ⏱ ۴۴:۵۹ │ نشان │ گزارش │ ×│ ← سربرگ داخل قاب
 *  ├─────────────────────────────────┬─────────────────────────────────┤
 *  │                                 │  سؤال‌ها                        │
 *  │  متن سؤال…                      │  ┌──┬──┬──┬──┬──┬──┬──┐          │
 *  │                                 │  │۱ │۲ │۳ │۴ │۵ │۶ │۷ │          │
 *  │  ┌───────────────────────────┐  │  └──┴──┴──┴──┴──┴──┴──┘          │
 *  │  │ ۱  گزینه…                 │  │                                 │
 *  │  └───────────────────────────┘  │  (تمرین: کادر پاسخ اینجا)       │
 *  │  ┌───────────────────────────┐  │                                 │
 *  │  │ ۲  گزینه…                 │  │                                 │
 *  │  └───────────────────────────┘  │  ┌───────────┬───────────────┐  │
 *  │                                 │  │   قبلی    │     بعدی      │  │
 *  │                                 │  └───────────┴───────────────┘  │
 *  └─────────────────────────────────┴─────────────────────────────────┘
 *
 *  چیزهایی که «نیست» (مالک صریحاً رد کرده — دوباره اضافه نکن):
 *    ✗ نوار پیشرفت بالای صفحه      ✗ نوار بالا (header بیرون قاب)
 *    ✗ دکمهٔ «ثبت شد»               ✗ دکمهٔ خروج پایین صفحه
 *    ✗ راهنمای کلید کیبورد          ✗ خط پیشرفت
 *    ✗ راهنمای وضعیت (legend)       ✗ انتخاب خاکستری
 *
 *  گردی: --xk-R = 14px (دستور مالک با تأیید — قبلاً ۱۰ بود، اکنون ۱۴)
 */

import {
  useCallback, useEffect, useRef, useState,
  type CSSProperties, type ReactNode,
} from 'react';
import type { RunnerQuestion } from './types';

/* ═══════════════ توابع کمکی ═══════════════ */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function fa(n: number | string): string {
  return String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);
}
function mmss(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${fa(m)}:${fa(s.toString().padStart(2, '0'))}`;
}

/* ═══════════════ آیکون‌ها — دقیقاً همان SVG طرح ═══════════════ */
const I = {
  clock: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
    </svg>
  ),
  mark: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 4h12v17l-6-4-6 4z" />
    </svg>
  ),
  flag: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 21V4h13l-2 4 2 4H4" />
    </svg>
  ),
  check: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12.5l5 5L20 6.5" />
    </svg>
  ),
  x: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  ),
  prev: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 6l6 6-6 6" />
    </svg>
  ),
  next: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 6l-6 6 6 6" />
    </svg>
  ),
  book: (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5a2 2 0 012-2h5v18H6a2 2 0 01-2-2zM20 5a2 2 0 00-2-2h-5v18h5a2 2 0 002-2z" />
    </svg>
  ),
  pause: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <path d="M9 5v14M15 5v14" />
    </svg>
  ),
  chart: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  back: (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 6l6 6-6 6" />
    </svg>
  ),
};

/* ═══════════════ متریک مربع‌ها — عیناً از طرح ═══════════════ */
const GAP = 5;
interface Cells { cols: number; h: number; f: number; ratio: number; fill: number; }

function practiceMetrics(n: number, boxW: number): Cells {
  const W = boxW > 120 ? boxW : 240;
  const BUDGET = 120;
  let best: (Cells & { score: number }) | null = null;

  for (let c = 3; c <= 8; c++) {
    const rows = Math.ceil(n / c);
    const cellW = (W - (c - 1) * GAP) / c;
    let h = Math.floor((BUDGET + GAP) / rows) - GAP;
    h = Math.max(22, Math.min(h, 46));
    const gridH = rows * (h + GAP) - GAP;
    const ratio = h / cellW;

    let shapePenalty = 1;
    if (ratio > 1.45) shapePenalty = Math.max(0.3, 1.45 / ratio);
    if (ratio < 0.42) shapePenalty = Math.max(0.3, ratio / 0.42);

    const legible = Math.min(1, h / 30);
    const fit = gridH <= BUDGET ? 1 : Math.max(0.35, BUDGET / gridH);
    const score = 0.34 * shapePenalty + 0.33 * legible + 0.33 * fit;
    const f = Math.max(10, Math.min(16, Math.min(h * 0.46, cellW * 0.44)));

    if (!best || score > best.score) best = { cols: c, h, f, ratio, fill: gridH / BUDGET, score };
  }
  return best ?? { cols: 5, h: 30, f: 11, ratio: 1, fill: 1 };
}

function examMetrics(n: number, boxH: number, boxW: number): Cells {
  const H = boxH > 120 ? boxH : 400;
  const W = boxW > 120 ? boxW : 240;

  /* ═══════════════════════════════════════════════════════════════════
     ۲۰۲۶-۱۲-۱۰ — بازنویسی کامل پس از باگ «مربع‌های غول»

     چه اتفاقی افتاد:
       سقف ارتفاع ۱۴۰px بود (از طرح ۱۱۴۰px). ولی ستون چپ اینجا
       فقط ~۲۴۰-۲۶۸px است. برنامه‌ساز ۲ ستون را «بهترین» می‌دید چون
       ارتفاع را پر می‌کرد → مربع ۱۳۶×۱۱۸px = غول.

     قاعدهٔ جدید:
       ۱. حداقل ۳ ستون — ۲ ستون هیچ‌وقت خوب نیست در ۲۴۰px
       ۲. سقف ارتفاع ۶۴px — نه ۱۴۰
       ۳. هدف نسبت ۱.۲ — تا اینجا بی‌جریمه، بعدش افت شدید
       ۴. نمره: ۴۵٪ پر بودن + ۵۵٪ شکل
     ═══════════════════════════════════════════════════════════════════ */
  /* ═══ ۲۰۲۶-۱۲-۱۰ (بار دوم) ═══
     مالک گفت: «هنوز بزرگ هستند، طبق همان کاری که با هم کردیم کوچک شوند.»
     طرح تأییدشده ارتفاع پیش‌فرض ۳۰px داشت، نه ۶۴px. من اشتباه کردم.
     سقف را ۳۴px می‌گذارم (فشرده + مربع‌مانند: نسبت ۰.۹۶). */
  const CAP = 34;
  const TARGET_RATIO = 1.5;
  const MIN_COLS = 6;

  let best: (Cells & { score: number }) | null = null;

  for (let c = MIN_COLS; c <= 10; c++) {
    const rows = Math.ceil(n / c);
    const cellW = (W - (c - 1) * GAP) / c;
    const maxByHeight = Math.floor((H + GAP) / rows) - GAP;

    if (maxByHeight < 16) continue;

    /* ۱) نمی‌تواند از ارتفاع جا بیشتر بگیرد  ۲) نمی‌تواند از CAP گنده‌تر شود */
    const h = Math.min(CAP, maxByHeight);
    if (h < 16) continue;

    const ratio = h / cellW;
    const fill = Math.min(1, (rows * (h + GAP) - GAP) / H);

    /* شکل: تا نسبت هدف بی‌جریمه، از آن به بعد افت تدریجی */
    let shape: number;
    if (ratio <= TARGET_RATIO) {
      shape = 1;
    } else {
      shape = Math.max(0.15, 1 - ((ratio - TARGET_RATIO) / TARGET_RATIO) * 0.9);
    }
    /* سلول‌های بسیار لاغر هم جریمه دارند */
    if (ratio < 0.55) shape = Math.min(shape, ratio / 0.55);

    const f = Math.max(9.5, Math.min(18, Math.min(h * 0.46, cellW * 0.44)));
    const score = 0.45 * fill + 0.55 * shape;

    if (!best || score > best.score) best = { cols: c, h, f, ratio, fill, score };
  }

  return best ?? { cols: 3, h: 32, f: 12, ratio: 1, fill: 0 };
}

/* ═══════════════ نقشهٔ سؤال‌ها ═══════════════ */
interface MapProps {
  total: number;
  current: number;
  answers: Record<number, number>;
  flagged: ReadonlySet<number>;
  onJump: (i: number) => void;
  examMode: boolean;
  /** ارتفاع مرجع (از کادر، نه از خود پنل) — تا حلقهٔ اندازه‌گیری نشود */
  refHeight?: number;
  /** برای والد که می‌خواهد بداند اسکرول لازم است یا نه */
  onMeasure?: (m: Cells & { overflow: boolean }) => void;
}

function QuestionBoard({ total, current, answers, flagged, onJump, examMode, refHeight, onMeasure }: MapProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [m, setM] = useState<Cells>({ cols: 5, h: 30, f: 11, ratio: 1, fill: 1 });

  const measure = useCallback(() => {
    const g = gridRef.current;
    const sc = scrollRef.current;
    if (!g || !sc) return;
    const W = sc.clientWidth;
    /* ═══ ۲۰۲۶-۱۲-۱۰ — ارتفاع از کادر می‌آید، نه از پنل ═══
       پنل دیگر اسکرول ندارد؛ اگر از clientHeight خودش بخوانیم،
       ارتفاع = محتوا → تابع خودش → حلقهٔ بی‌نهایت.
       refHeight = ارتفاع واقعی کادر منهاي سربرگ و برچسب. */
    const H = refHeight && refHeight > 120 ? refHeight : sc.clientHeight;
    if (W < 60) return;

    const next = examMode ? examMetrics(total, H, W) : practiceMetrics(total, W);

    /* ⚠️ محافظ حلقهٔ بی‌نهایت:
       setM → ارتفاع عوض → ResizeObserver → setM → …
       فقط وقتی مقدار واقعاً تغییر کرد، state را عوض کن. */
    setM((prev) =>
      prev.cols === next.cols && prev.h === next.h && prev.f === next.f ? prev : next,
    );

    onMeasure?.({ ...next, overflow: g.scrollHeight > sc.clientHeight + 1 });
  /* ═══ باگ ۱۲ — refHeight در وابستگی‌ها نبود ═══
     measure در mount اجرا می‌شد و refHeight آن لحظه ۰ بود.
     boardH بعداً ست می‌شد ولی این callback دوباره ساخته نمی‌شد
     (frozen closure)، پس اندازه‌گیری همیشه از clientHeight می‌خواند
     و تخته از محتوای خودش اندازه می‌گرفت، نه از پوسته. */
  }, [total, examMode, onMeasure, refHeight]);

  useEffect(() => {
    measure();
    const g = gridRef.current;
    const sc = scrollRef.current;
    if (!g || !sc) return;
    const ro = new ResizeObserver(measure);
    ro.observe(sc);
    /* گرید را هم ببین — تعداد سؤال عوض شود اندازه‌اش عوض می‌شود */
    const n = g.lastElementChild;
    if (n) ro.observe(n);
    return () => ro.disconnect();
  }, [measure]);

  const style: CSSProperties & Record<string, string | number> = {
    '--cols': m.cols,
    '--cellH': `${m.h}px`,
    '--cellF': `${m.f}px`,
  };

  return (
    <div className="navscroll" ref={scrollRef}>
      <div className="nav-grid" ref={gridRef} style={style}>
        {Array.from({ length: total }, (_, i) => {
          let c = 'ncell';
          if (i === current) c += ' now';
          else if (answers[i] !== undefined) c += ' done';
          if (flagged.has(i)) c += ' markemark';
          return (
            <button key={i} type="button" className={c} onClick={() => onJump(i)}>
              {fa(i + 1)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════ Props ═══════════════ */
export interface ExamFrameProps {
  questions: RunnerQuestion[];
  currentIndex: number;
  answers: Record<number, number>;
  flagged: ReadonlySet<number>;

  /** 'exam' = پاسخ هرگز دیده نمی‌شود · 'practice' = پس از پاسخ، پاسخ صحیح */
  mode: 'exam' | 'practice';

  /** ثانیهٔ باقی‌مانده — فقط در آزمون */
  timeLeft?: number;

  subjectTitle?: string;

  onPick: (i: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onJump: (i: number) => void;
  onBookmark: (i: number) => void;
  onReport?: (i: number) => void;

  /** منوی × — مالک: «خروج موقت» / «خروج و کارنامه» / «ادامه» */
  onExitTemp?: () => void;
  onExitResult?: () => void;

  /** برچسب دکمهٔ بعدی در سؤال آخر */
  lastLabel?: string;
  /** اگر true → دکمهٔ بعدی در سؤال آخر «پایان» است */
  onFinish?: () => void;

  submitting?: boolean;
}

/* ═══════════════ کامپوننت ═══════════════ */
export function ExamFrame({
  questions, currentIndex, answers, flagged, mode, timeLeft,
  subjectTitle, onPick, onPrev, onNext, onJump, onBookmark, onReport,
  onExitTemp, onExitResult, lastLabel, onFinish, submitting,
}: ExamFrameProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  /* ═══ ۲۰۲۶-۱۲-۱۰ — ارتفاع مرجع برای شبکهٔ سؤال‌ها ═══
     مالک: «پنل کناری که برای اسکرول است لازم نیست باشد»
     پنل دیگر اسکرول ندارد؛ ارتفاع مرجع = کادر منهاي سربرگ. */
  const [boardH, setBoardH] = useState(0);

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return;
    const read = () => {
      const head = el.querySelector('.shell-head') as HTMLElement | null;
      const headH = head ? head.offsetHeight : 0;
      /* ═══ محافظ حلقهٔ رشد ═══
         کادر آزاد رشد می‌کند (برای سؤال بزرگ). اگر ارتفاع مرجع را از
         clientHeight رشدکرده بخوانیم: سلول بزرگ‌تر → گرید بلندتر →
         کادر بلندتر → حلقه. پس سقف می‌گذاریم: ارتفاع پنجره.
         در حالت عادی کادر = پنجره، پس سقف هیچ اثری ندارد. */
      const cap = Math.max(320, window.innerHeight - 56);
      const h = Math.min(el.clientHeight, cap) - headH - 56;
      setBoardH(Math.max(0, h));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const q = questions[currentIndex];
  const total = questions.length;

  const chosen = answers[currentIndex];
  const answered = chosen !== undefined;
  const reveal = mode === 'practice' && answered;
  const correctOneBased =
    typeof q?.correctChoice === 'number' ? q.correctChoice : null;
  const correctZero = correctOneBased !== null ? correctOneBased - 1 : null;

  /* ═══ ۲۰۲۶-۱۲-۱۰ — عنوان تب مرورگر ═══
     مالک: «نشون بده که تویه بخش تمرین هستی یا تویه بخش آزمون»
     آیکون را layout.tsx می‌دهد (favicon); اینجا عنوان را زنده عوض می‌کنیم. */
  useEffect(() => {
    const prev = document.title;
    const kind = mode === 'practice' ? 'تمرین' : 'آزمون';
    document.title = subjectTitle ? `${subjectTitle} — ${kind} | وکیلای` : `${kind} | وکیلای`;
    return () => { document.title = prev; };
  }, [mode, subjectTitle]);

  /* بستن منو با کلیک بیرون */
  useEffect(() => {
    if (!menuOpen) return;
    const h = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.xk .menu') && !t.closest('[data-xk-exit]')) setMenuOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menuOpen]);

  const subject = subjectTitle ?? q?.subject?.title ?? 'آزمون';

  const isLast = currentIndex === total - 1;
  const nextText = isLast ? (lastLabel ?? 'پایان') : 'بعد';

  const warn = typeof timeLeft === 'number' && timeLeft < 300;

  /* ─── رندر ─── */
  if (!q) return null;

  return (
    <div className="xk">
      <div className="xk-stage">
        <div className="xk-inner">
          <div className="shell" ref={shellRef}>

            {/* ═══════ سربرگ — داخل قاب ═══════ */}
            <div className="shell-head">
              {/* آیکون برند — مالک ۲۰۲۶-۱۲-۱۰: «آیکون نرم‌افزار را اون بالا بزار» */}
              <span className="brand-mark" aria-label="وکیلی">
                {/* آیکون رسمی وکیلی — مالک ۲۰۲۶-۱۲-۱۰ فرستاد */}
                <img src="/favicon.png" alt="" width={18} height={18} />
              </span>

              {/* بخش فعال — مالک ۲۰۲۶-۱۲-۱۰: «نشون بده تویه تمرین هستی یا آزمون» */}
              <span className={`sec-badge sec-${mode}`}>
                {mode === 'exam' ? 'آزمون' : 'تمرین'}
              </span>
              <span className="h-sub"><i />{subject}</span>
              <span className="h-sep" />
              <span className="h-cnt">
                سؤال <b>{fa(currentIndex + 1)}</b> از {fa(total)}
              </span>
              <span className="h-g" />

              {mode === 'exam' && typeof timeLeft === 'number' && (
                <span className={`timer${warn ? ' warn' : ''}`}>
                  {I.clock}{mmss(timeLeft)}
                </span>
              )}

              <button
                type="button"
                className={`hbtn${flagged.has(currentIndex) ? ' marked' : ''}`}
                onClick={() => onBookmark(currentIndex)}
              >
                {I.mark}<span>نشان</span>
              </button>

              {onReport && (
                <button type="button" className="hbtn" onClick={() => onReport(currentIndex)}>
                  {I.flag}<span>گزارش</span>
                </button>
              )}

              <button
                type="button"
                data-xk-exit
                className="hbtn icon"
                title="خروج"
                onClick={() => setMenuOpen((v) => !v)}
              >
                ×
              </button>
            </div>

            {/* ═══════ بدنه — دو ستون ═══════ */}
            <div className={`shell-body${mode === 'practice' ? ' mode-practice' : ''}`}>

              {/* ─── ستون راست (اول در DOM، راست در RTL) ─── */}
              <section className="col-q">
                <div className="stem">{q.stem}</div>
                {/* ═══ باگ ۱۳ — گزارهٔ درست/غلط ═══
                   adapter متن حکمی را در stem و سؤال اصلی را در
                   stemContext می‌گذارد. بدون این، دانش‌آموز فقط
                   «درست / غلط» می‌دید و جمله‌ای که باید قضاوت کند نبود. */}
                {q.stemContext && <div className="stem-ctx">{q.stemContext}</div>}

                <div className="opts">
                  {q.choices.map((choice, idx) => {
                    let cls = 'opt';
                    let mark: ReactNode = null;

                    if (reveal) {
                      cls += ' locked';
                      if (idx === correctZero) {
                        cls += ' right';
                        mark = <span className="mark">{I.check}</span>;
                      } else if (idx === chosen) {
                        cls += ' wrong';
                        mark = <span className="mark">{I.x}</span>;
                      } else {
                        cls += ' dim';
                      }
                    } else if (answered && idx === chosen) {
                      cls += ' sel';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        className={cls}
                        onClick={() => {
                          if (reveal) return;
                          if (answered && idx === chosen) return;
                          onPick(idx);
                        }}
                      >
                        <span className="num">{fa(idx + 1)}</span>
                        <span className="txt">{choice}</span>
                        {mark}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* ─── ستون چپ: نقشه + پاسخ + دکمه‌ها ─── */}
              <aside className="col-rail">
                <div className="navwrap">
                  <div className="rail-t">سؤال‌ها</div>
                  <QuestionBoard
                    total={total}
                    current={currentIndex}
                    answers={answers}
                    flagged={flagged}
                    onJump={onJump}
                    examMode={mode === 'exam'}
                    refHeight={boardH}
                  />
                </div>

                {/* کادر پاسخ — فقط تمرین، فقط پس از پاسخ */}
                <div>
                  {reveal && (
                    <div className={`answer${chosen === correctZero ? '' : ' bad'}`}>
                      <div className="answer-top">
                        {chosen === correctZero ? I.check : I.x}
                        <span className="t">
                          {chosen === correctZero ? 'پاسخ صحیح' : 'پاسخ نادرست'}
                        </span>
                      </div>
                      <div className="atext">
                        {correctZero !== null ? q.choices[correctZero] : '—'}
                      </div>
                      {q.legalRef && (
                        <div className="article">
                          {I.book}<span>{q.legalRef}</span>
                        </div>
                      )}
                      {/* ═══ باگ ۱۴ — توضیح پاسخ هرگز رندر نمی‌شد ═══
                         adapter فیلد explanation را پر می‌کند و types.ts
                         آن را دارد، ولی این پنل فقط گزینهٔ درست را نشان
                         می‌داد. دانش‌آموز «چرا» را از دست می‌داد. */}
                      {q.explanation && (
                        <div className="explain">{q.explanation}</div>
                      )}
                    </div>
                  )}
                </div>

                <div className="navbtns">
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={onPrev}
                    disabled={currentIndex === 0}
                  >
                    {I.prev}قبل
                  </button>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={submitting}
                    onClick={() => {
                      if (isLast) onFinish?.();
                      else onNext();
                    }}
                  >
                    {submitting ? '…' : nextText}
                    {!submitting && I.next}
                  </button>
                </div>
              </aside>
            </div>

            {/* ═══════ منوی خروج ═══════ */}
            {menuOpen && (
              <div className="menu">
                <div className="mt">خروج از آزمون</div>
                {onExitTemp && (
                  <button
                    type="button"
                    onClick={() => { setMenuOpen(false); onExitTemp(); }}
                  >
                    {I.pause}<span>خروج موقت</span>
                  </button>
                )}
                <div className="msep" />
                {onExitResult && (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => { setMenuOpen(false); onExitResult(); }}
                  >
                    {I.chart}<span>خروج و دیدن کارنامه</span>
                  </button>
                )}
                <div className="msep" />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                >
                  {I.back}<span>ادامه می‌دهم</span>
                </button>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
