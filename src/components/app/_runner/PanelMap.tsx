'use client';

/**
 * QuestionMap — نقشهٔ سؤال‌ها — گام ۱.۵ب
 *
 * حل باگ ۱: «نقطهٔ کنترلی پنل چپ ندارد»
 *
 * ⚠️ بازطراحی ۲۰۲۶-۱۲-۰۵ (تصمیم مالک):
 * بخش «نشان‌شده‌ها» و لیستش کاملاً حذف شد — اضافی بود.
 * جایگزین (تصمیم مالک ۲۰۲۶-۱۲-۰۹): اگر کاربر سؤالی را نشان کند،
 * همان نقطهٔ آن سؤال در نقشه یک نقطهٔ ریز مرجانی می‌گیرد.
 * «کاربر وقتی یک جایی رو نشان کردش همون سؤالش نشان بشه؛ همین.»
 * هیچ متنی، هیچ لیستی، هیچ شمارنده‌ای.
 *
 * تصمیم مالک: لجند نقشه هم حذف — فقط شماره‌ها.
 */

interface MapProps {
  total: number;
  current: number;                     // ۰-based
  answers: Record<number, number>;     // index → گزینهٔ انتخابی
  correctMap?: Record<number, number>; // index → گزینهٔ درست (فقط بعد از پاسخ)
  /**
   * نشان‌شده‌ها — مجموعهٔ ایندکس‌های ۰-based.
   * نقطهٔ آن سؤال‌ها یک هالهٔ ریز مرجانی می‌گیرد (کلاس is-bm).
   * تصمیم مالک ۲۰۲۶-۱۲-۰۹: هیچ لیست/متن/شمارنده‌ای نمایش داده نمی‌شود.
   */
  bookmarked?: ReadonlySet<number>;
  onJump: (i: number) => void;
}

export function QuestionMap({
  total,
  current,
  answers,
  correctMap,
  bookmarked,
  onJump,
}: MapProps) {
  return (
    <div className="ar-gridq" role="group" aria-label="نقشهٔ سؤال‌ها">
      {Array.from({ length: total }, (_, i) => {
        const picked = answers[i];
        const correct = correctMap?.[i];
        const isBm = bookmarked?.has(i) ?? false;
        let cls = 'ar-dot';

        if (i === current) cls += ' is-cur';
        if (picked !== undefined && correct !== undefined) {
          cls += picked === correct ? ' is-ok' : ' is-no';
        } else if (picked !== undefined) {
          cls += ' is-done';
        }
        if (isBm) cls += ' is-bm';

        return (
          <button
            key={i}
            type="button"
            className={cls}
            onClick={() => onJump(i)}
            aria-label={isBm ? `سؤال ${i + 1} — نشان‌شده` : `سؤال ${i + 1}`}
            aria-current={i === current ? 'step' : undefined}
          >
            {fa(i + 1)}
          </button>
        );
      })}
    </div>
  );
}

function fa(n: number): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
}
