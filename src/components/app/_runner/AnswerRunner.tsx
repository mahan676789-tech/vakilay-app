'use client';

/**
 * AnswerRunner — قالب مشترک «پاسخ-همان-جا» — گام ۱.۵ب
 *
 * بازطراحی ۲۰۲۶-۱۲-۰۵ (بازخورد مالک + تصویر رفرنس layout-a.png):
 *
 *   ┌─────────────────────────────────┐  ┌──────────────────────────┐
 *   │  سؤال ۲۴          آیین دادرسی   │  │  پاسخ سؤال        [🔖][⚑]│
 *   │                                 │  ├──────────────────────────┤
 *   │  کدام مورد از مصادیق قرار عدم    │  │  ✓ پاسخ صحیح             │
 *   │  استماع دعوا است؟               │  │  گزینهٔ ۲ — غلط          │
 *   │                                 │  │  تحلیل: …                │
 *   │  ┌───────────────────────────┐  │  │  ماده: …                 │
 *   │  │ ۱  دعوای مطرح شده خارج…   │  │  ├──────────────────────────┤
 *   │  └───────────────────────────┘  │  │     [قبلی]  [بعدی]       │  ← چسبیده به کادر
 *   │  ┌───────────────────────────┐  │  └──────────────────────────┘
 *   │  │ ۲  دعوای مطرح شده متوجه…  │  │
 *   │  └───────────────────────────┘  │   هر دو کادر یک‌ارتفاع
 *   └─────────────────────────────────┘  (align-items: stretch)
 *
 * تصمیم‌های مالک که در این نسخه اعمال شد:
 *   • فلش کوچک داخل دکمهٔ قبلی/بعدی — حذف (فقط متن)
 *   • «نشان‌شده‌ها» + آیکونش — حذف کامل (نشان فقط در هدر، اگر فعال)
 *   • کنتراست نرم‌تر — توکن‌های تازه در runner.css
 *   • انیمیشن دکمه‌ها — همان فنر سایت (cubic-bezier(.34,1.56,.64,1))
 */

import { useMemo, useState } from 'react';
import type { RunnerQuestion, RunnerOptions } from './types';
import { QuestionMap } from './PanelMap';
import { QuestionTable } from './QuestionTable';
import { Button } from './Button';

interface Props {
  question: RunnerQuestion;
  picked: number | null;
  answered: boolean;
  onPick: (oneBased: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
  nextLabel?: string;
  options: RunnerOptions;
  onReport?: () => void;
  onBookmark?: () => void;
  bookmarked?: boolean;
  map?: {
    total: number;
    current: number;
    answers: Record<number, number>;
    correctMap?: Record<number, number>;
    /** ایندکس‌های نشان‌شده (۰-based) — فقط برای نقطهٔ ریز روی نقشه */
    bookmarked?: ReadonlySet<number>;
    onJump: (i: number) => void;
  };
  className?: string;
}

export function AnswerRunner({
  question: q,
  picked,
  answered,
  onPick,
  onPrev,
  onNext,
  canPrev = false,
  canNext = true,
  nextLabel = 'بعدی',
  options,
  onReport,
  onBookmark,
  bookmarked = false,
  map,
  className = '',
}: Props) {
  const kind = (q.payload as { kind?: string } | undefined)?.kind ?? 'mcq';

  /* ═══ باگ ۱۱ — showReport هیچ‌جا مقداردهی نمی‌شد ═══
     هیچ فراخوانی‌کننده‌ای این فیلد را ست نمی‌کند، پس همیشه undefined بود.
     اگر شرط را دقیقاً options.showReport بنویسیم، دکمهٔ «گزارش سؤال»
     از همه‌جا ناپدید می‌شود — که تصمیم مالک («گزارش سؤال همه‌جا») را
     نقض می‌کند. پس: مگر اینکه کسی صریحاً false کند، دکمه هست. */

  /* مودال جدول سؤالات — تصمیم مالک ۲۰۲۶-۱۲-۰۹ (فقط موبایل) */
  const [tableOpen, setTableOpen] = useState(false);

  const canReveal =
    answered && options.revealCorrect && typeof q.correctChoice === 'number';
  const correctIndex = canReveal ? (q.correctChoice as number) : null;

  /* ─── کارت پاسخ — فقط وقتی پاسخ داده شده ─── */
  const panelBody = useMemo(() => {
    if (!canReveal) {
      return (
        <div className="ar-empty">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="12" cy="12" r="9" opacity=".45" />
            <path d="M12 8v4.5M12 16h.01" opacity=".45" />
          </svg>
        </div>
      );
    }

    return (
      <div className="ar-card">
        <div className="ar-card-head">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.6">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          پاسخ صحیح
        </div>

        <div className="ar-card-body">
          <p className="ar-answer">
            {q.choices[(correctIndex as number) - 1] ?? '—'}
          </p>

          {picked !== null && picked !== correctIndex && (
            <p className="ar-picked">
              پاسخ تو: {q.choices[picked - 1] ?? '—'}
            </p>
          )}

          {q.explanation && (
            <p className="ar-analysis">{q.explanation}</p>
          )}

          {q.legalRef && (
            <p className="ar-legal">{q.legalRef}</p>
          )}
        </div>
      </div>
    );
  }, [canReveal, correctIndex, picked, q]);

  /* درصد پیشرفت — تصمیم مالک ۲۰۲۶-۱۲-۰۹: نوار بالا صفحه */
  const pct = map && map.total > 0
    ? Math.round((Object.keys(map.answers).length / map.total) * 100)
    : 0;

  return (
    <div className="ar-wrap">

      {/* ═══════ نوار پیشرفت — فقط موبایل ═══════
          تصمیم مالک: نقشهٔ همیشه‌باز پنل حذف شود؛ به‌جایش
          نوار پیشرفت بالا + دکمهٔ جدول. دسکتاپ دست‌نخورده. */}
      {map && (
        <div className="ar-progbar">
          <div className="ar-progbar-track">
            <div
              className="ar-progbar-fill"
              style={{ inlineSize: `${pct}%` }}
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`پیشرفت: ${pct} درصد`}
            />
          </div>
          <button
            type="button"
            className="ar-progbar-btn"
            onClick={() => setTableOpen(true)}
            aria-haspopup="dialog"
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <line x1="3" y1="10" x2="21" y2="10" />
              <line x1="9" y1="10" x2="9" y2="20" />
            </svg>
            <span>{fa(q.index)} از {fa(map.total)}</span>
          </button>
        </div>
      )}

    {/* is-answered — بازبینی ۲۰۲۶-۱۲-۰۹ (مالک: «چرا در بی‌پاسخ پاسخ سؤال می‌بینم؟»)
       ⚠️ چرا کلاس تازه و نه is-empty؟
       is-empty فقط می‌گوید «کارت پاسخی برای نشان دادن هست یا نه».
       در آزمون revealCorrect=false است → is-empty همیشه true →
       با is-empty نمی‌توان فهمید کاربر پاسخ داده یا نه.
       answered دقیقاً همان چیزی است که می‌خواهیم.
       باگ ۸: این توضیح با کامنت JS نوشته شده بود و React خودش را
       بالای سؤال به‌صورت متن چاپ می‌کرد. */
    }<div
      className={`ar-shell ${options.mobilePanelFirst ? 'ar-panel-first' : ''} ${answered ? 'is-answered' : 'is-blank'} ${className}`}
    >
      {/* ═══════════ کادر ۱ — سؤال ═══════════ */}
      <section className="ar-qcard" aria-label="سؤال">
        <header className="ar-qhead">
          <span className="ar-qtag">سؤال {fa(q.index)}</span>
          {q.subject && <span className="ar-subj">{q.subject.title}</span>}
          {q.year && <span className="ar-subj">{q.year}</span>}
        </header>

        <p className="ar-stem">{q.stem}</p>
        {/* ═══ باگ ۲۰ — زمینهٔ سؤال اصلی ═══
           در حالت درست/غلط، stem حالا گزاره است و متن سؤال اصلی
           اینجا می‌آید، تا دانش‌آموز بداند دربارهٔ چه چیزی قضاوت می‌کند. */}
        {q.stemContext && <p className="ar-stem-ctx">{q.stemContext}</p>}

        {kind !== 'categorize' && kind !== 'match' ? (
          <div className="ar-opts" role="group" aria-label="گزینه‌ها">
            {q.choices.map((choice, i) => {
              const one = i + 1;
              const isPicked = picked === one;
              const isCorrect = correctIndex === one;
              /* ═══ باگ ۹ — در آزمون همه‌چیز «غلط» می‌شد ═══
                 در آزمون revealCorrect=false است، پس correctIndex=null
                 و isCorrect همیشه false. نتیجه: هر گزینه‌ای که انتخاب
                 می‌کردی قرمز می‌شد، انگار همان لحظه غلط بودنش معلوم شده.
                 رنگ‌بندی فقط وقتی مجاز است که پاسخ قابل بازگویی باشد. */
              const isWrongPick = canReveal && isPicked && !isCorrect;

              let cls = 'ar-opt';
              if (answered) {
                if (isCorrect) cls += ' is-correct';
                else if (isWrongPick) cls += ' is-wrong';
                else if (isPicked) cls += ' is-picked';
                else cls += ' is-dim';
              } else if (isPicked) {
                cls += ' is-picked';
              }

              return (
                <button
                  key={i}
                  type="button"
                  className={cls}
                  onClick={() => !answered && onPick(one)}
                  disabled={answered}
                  aria-pressed={isPicked}
                >
                  <span className="ar-num">{fa(one)}</span>
                  <span className="ar-tx">{choice}</span>
                  {answered && isCorrect && (
                    <svg className="ar-mark" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.8">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                  {isWrongPick && (
                    <svg className="ar-mark" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.8">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="ar-unsupported">
            نوع «{kind === 'categorize' ? 'دسته‌بندی' : 'تطبیق'}» هنوز به قالب مشترک
            منتقل نشده — از کامپوننت قدیمی استفاده می‌شود.
          </div>
        )}
      </section>

      {/* ═══════════ کادر ۲ — پاسخ + ناوبری ═══════════ */}
      {options.showPanel && (
        <aside className="ar-panel" aria-label="پاسخ سؤال">
          <header className="ar-phead">
            <span className="ar-ptitle">پاسخ سؤال</span>
            <div className="ar-icons">
              {/* نشان — تصمیم مالک: محتوا فقط آیکون، بدون متن */}
              {onBookmark && (
                <button
                  type="button"
                  className={`ar-icon ${bookmarked ? 'is-on' : ''}`}
                  onClick={onBookmark}
                  title={bookmarked ? 'برداشتن نشان' : 'نشان کردن'}
                  aria-label={bookmarked ? 'برداشتن نشان' : 'نشان کردن'}
                  aria-pressed={bookmarked}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill={bookmarked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                    <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                  </svg>
                </button>
              )}
              {/* ═══ باگ ۱۱ — showReport نادیده گرفته می‌شد ═══
                 دکمهٔ گزارش هر وقت onReport می‌رسید نشان داده می‌شد،
                 حتی وقتی options.showReport ثابت می‌کرد نباید باشد. */}
              {options.showReport !== false && onReport && (
                <button
                  type="button"
                  className="ar-icon"
                  onClick={onReport}
                  title="گزارش سؤال"
                  aria-label="گزارش سؤال"
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
                    <line x1="4" y1="22" x2="4" y2="15" />
                  </svg>
                </button>
              )}
            </div>
          </header>

          {/* نقشهٔ سؤال‌ها — رفع باگ ۱ */}
          {map && (
            <div className="ar-mapsec">
              <QuestionMap
                total={map.total}
                current={map.current}
                answers={map.answers}
                correctMap={map.correctMap}
                bookmarked={map.bookmarked}
                onJump={map.onJump}
              />
            </div>
          )}

          <div className={`ar-pbody ${canReveal ? '' : 'is-empty'}`}>
            {panelBody}
          </div>

          {/* ناوبری — چسبیده به ته کادر، بدون فلش */}
          {(onPrev || onNext) && (
            <footer className="ar-pfoot">
              {onPrev && (
                <Button
                  variant="ghost"
                  className="ar-nav ar-nav-prev"
                  onClick={onPrev}
                  disabled={!canPrev}
                >
                  قبلی
                </Button>
              )}
              {onNext && (
                <Button
                  variant="primary"
                  className={`ar-nav ar-nav-next ${!answered ? 'is-soft' : ''}`}
                  onClick={onNext}
                  disabled={!canNext}
                >
                  {nextLabel}
                </Button>
              )}
            </footer>
          )}
        </aside>
      )}
    </div>

      {map && (
        <QuestionTable
          open={tableOpen}
          onClose={() => setTableOpen(false)}
          total={map.total}
          current={map.current}
          answers={map.answers}
          correctMap={map.correctMap}
          bookmarked={map.bookmarked}
          onJump={map.onJump}
        />
      )}
    </div>
  );
}

/* ارقام فارسی */
function fa(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
}

export default AnswerRunner;
