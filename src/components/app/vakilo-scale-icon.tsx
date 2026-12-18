/**
 * VakiloScaleIcon — آیکون تخت ترازوی وکیلای (v19)
 * ---------------------------------------------------------------
 * هندسهٔ همسان با ScaleMascot (برند وکیلای):
 *  - برای هر کاسه «دو نخ» V شکل از نوک بازو تا دو لبهٔ کاسه
 *  - کاسهٔ «توپر» (نیم‌بیضی پرشده) — نه کاسهٔ سوراخ/توخالی
 * با currentColor کار می‌کند و API هم‌سطح آیکون‌های Lucide دارد
 * (className / size / strokeWidth) تا جای هر <Scale /> قدیمی بنشیند.
 */

interface VakiloScaleIconProps {
  className?: string;
  size?: number | string;
  strokeWidth?: number;
}

export function VakiloScaleIcon({ className, size, strokeWidth = 2 }: VakiloScaleIconProps) {
  const stringW = Math.max(1, strokeWidth * 0.85);
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* سر تزئینی بالای ستون */}
      <circle cx="12" cy="3.2" r="1.4" fill="currentColor" stroke="none" />
      {/* ستون + پایه + بازوی افقی */}
      <path d="M12 5v16" />
      <path d="M7.5 21h9" />
      <path d="M4 7h16" />
      {/* سرِ دو انتهای بازو */}
      <circle cx="4" cy="7" r="1.15" fill="currentColor" stroke="none" />
      <circle cx="20" cy="7" r="1.15" fill="currentColor" stroke="none" />
      {/* کاسهٔ چپ — دو نخ V شکل + کاسهٔ توپر */}
      <path d="M4 8.5 1.2 15.5" strokeWidth={stringW} />
      <path d="M4 8.5 6.8 15.5" strokeWidth={stringW} />
      <path d="M1 15.5Q4 21 7 15.5Z" fill="currentColor" stroke="none" />
      {/* کاسهٔ راست — دو نخ V شکل + کاسهٔ توپر */}
      <path d="M20 8.5 17.2 15.5" strokeWidth={stringW} />
      <path d="M20 8.5 22.8 15.5" strokeWidth={stringW} />
      <path d="M17 15.5Q20 21 23 15.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}
