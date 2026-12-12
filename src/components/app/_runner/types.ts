/**
 * لایهٔ پذیرش — گام ۱.۵ب
 *
 * مسئله: درس‌نامه و تمرین دو شکل دادهٔ متفاوت دارند.
 *   - checkpoint-block: q.type === 'mcq' | 'tf' | 'fill' | 'categorize' | 'match'
 *   - practice-player:  q.choices: string[] + q.correctChoice: number
 *
 * اگر برای هر کدام جداگانه UI بنویسیم، هر تغییر ظاهری دو بار نوشته می‌شود
 * و دوباره از هم جدا می‌شوند. این لایه یکسان‌سازی می‌کند.
 *
 * قاعده: UI فقط RunnerQuestion می‌بیند. هیچ‌جا به شکل خام داده دست نمی‌زند.
 */

export type RunnerKind = 'mcq' | 'tf' | 'fill' | 'categorize' | 'match';

export interface RunnerSubject {
  title: string;
  color?: string;
  slug?: string;
  icon?: string;
}

export interface RunnerQuestion {
  /** شناسهٔ یکتا در همان جریان */
  id: string;
  /** شمارهٔ نمایشی (۱-based) */
  index: number;
  /** متن سؤال */
  stem: string;
  /**
   * متن زمینهٔ اضافه — باگ ۲۰.
   * در حالت درست/غلط، stem به گزاره تبدیل می‌شود و سؤال اصلی اینجا می‌آید.
   * AnswerRunner آن را کوچک‌تر و کم‌رنگ‌تر زیر گزاره نشان می‌دهد.
   */
  stemContext?: string;
  /** گزینه‌ها — هر نوع سؤالی که به گزینه تبدیل می‌شود */
  choices: string[];
  /**
   * پاسخ درست (۱-based، مثل دیتابیس).
   * در آزمون ممکن است undefined باشد تا پایان — ببین RunnerOptions.revealCorrect
   */
  correctChoice?: number;
  /** تحلیل — همان پاراگراف «چرا» */
  explanation?: string;
  /** مادهٔ قانونی */
  legalRef?: string;
  /**
   * فقط برای انواع غیر-mcq.
   * categorize/match/fill دادهٔ ساختاری خودشان را اینجا می‌گذارند
   * تا UI مشترک بتواند تصمیم بگیرد کدام زیرکامپوننت را رندر کند.
   */
  payload?: unknown;
  subject?: RunnerSubject;
  year?: string | null;
  difficulty?: string;
}

export interface RunnerOptions {
  /**
   * آیا پاسخ درست همین حالا باید به UI برسد؟
   * - درس‌نامه: بله (پاسخ همان‌جا)
   * - تمرین: بله (پاسخ همان‌جا)
   * - آزمون: خیر تا submit
   */
  revealCorrect: boolean;
  /** آیا نوار ناوبری پنل چپ داشته باشد؟  تصمیم مالک: همیشه بله */
  showPanel: boolean;
  /** دکمهٔ گزارش سؤال — تصمیم مالک: در هر دو باشد */
  showReport: boolean;
  /** موبایل: پنل بالا یا پایین */
  mobilePanelFirst: boolean;
}
