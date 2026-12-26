/**
 * exam-resume.ts — ذخیره و بازیابی «خروج موقت» آزمون
 * تصمیم مالک ۲۰۲۶-۱۲-۱۰: گزینهٔ «ب» — تایمر در حین خروج می‌ایستد.
 *
 * چرا localStorage و نه API؟
 *   این کار برای «خروج موقت» در همان مرورگر کافی و سریع است و آفلاین هم کار می‌کند.
 *   توجه: یک روت `/api/exam/resume` در این پروژه هست، ولی ذخیرهٔ سمت سرور
 *   برای نسخه‌ی فعلی لازم نیست. کلید ذخیره با شناسهٔ کاربر جدا شده است
 *   (ماژول session-owner).
 *
 * اگر بعداً API سروری خواستیم، کافی است این فایل را عوض کنیم.
 * بقیهٔ کد به این جزئیات کاری ندارد.
 */

import { currentResumeOwner, isResumeOwnerKnown, notifyResumeChanged } from '@/lib/session-owner';

const KEY = 'vakilay-exam-resume-v1';

export interface ResumeSnapshot {
  /** شناسهٔ آزمون در سرور؛ تا پاسخ‌ها به آزمون درست وصل شوند */
  attemptId: string;
  title: string;
  mode: string;
  /** شناسهٔ سؤال‌هایی که پاسخ داده شده: qid → ایندکس گزینه */
  answers: Record<string, number>;
  /** سؤال‌هایی که «نشان» خورده‌اند */
  flagged: string[];
  /** کدام سؤال باز بود */
  currentIndex: number;
  /**
   * ═══ خودِ سؤال‌ها ═══
   * باگ بحرانی ۲۰۲۶-۱۲-۱۰: بدون این، پاسخ‌های ذخیره‌شده به سؤال‌های
   * آزمون تازه می‌چسبند. آزمون سفارشی هر بار سؤال‌های تصادفی متفاوتی
   * دارد، پس «q1» در دو آزمون به دو سؤال کاملاً متفاوت اشاره می‌کند.
   * راه‌حل: سؤال‌ها هم ذخیره و بازیابی شوند.
   */
  questions: any[];
  /**
   * ═══ قلب گزینهٔ «ب» ═══
   * ثانیه‌هایی که تا لحظهٔ خروج مصرف شده بود.
   * با این عدد، وقتی کاربر برمی‌گردد تایمر از همان‌جا ادامه می‌دهد،
   * نه از صفر و نه با احتساب زمان غیبت.
   */
  elapsedSec: number;
  durationMin: number;
  negativeScoreRatio: number;
  correctScore: number;
  savedAt: number;
  /** شناسهٔ حسابی که این ذخیره متعلق به اوست */
  ownerId?: string;
}

/* ── نوشتن ── */
export function saveResume(snap: ResumeSnapshot): boolean {
  try {
    const owner = currentResumeOwner();
    if (!owner) return false; // مالکیت نامشخص: ننویس
    localStorage.setItem(KEY, JSON.stringify({ ...snap, ownerId: owner }));
    notifyResumeChanged();
    return true;
  } catch {
    /* حالت خصوصی مرورگر یا پر بودن فضا */
    return false;
  }
}

/* ── خواندن ── */
export function loadResume(): ResumeSnapshot | null {
  if (!isResumeOwnerKnown()) return null; // مالکیت نامشخص: چیزی نخوان
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as ResumeSnapshot;
    /* اعتبارسنجی پایه — دادهٔ فاسد را دور بریز */
    if (!s || typeof s.attemptId !== 'string' || !Array.isArray(s.flagged)) return null;
    if (s.ownerId !== currentResumeOwner()) return null; // ذخیرهٔ حساب دیگر
    if (typeof s.elapsedSec !== 'number' || typeof s.durationMin !== 'number') return null;
    /* ═══ محافظ دادهٔ فاسد ═══
       اگر elapsedSec منفی یا بزرگ‌تر از کل آزمون باشد، داده دور ریخته می‌شود.
       (باگ واقعی: خروج دوبار → Date.now()-0 = ۱.۷ تریلیون) */
    if (!Number.isFinite(s.elapsedSec) || s.elapsedSec < 0) return null;
    if (s.durationMin <= 0) return null;
    if (s.elapsedSec > s.durationMin * 60 + 60) return null;
    if (!s.answers || typeof s.answers !== 'object') return null;
    if (!Array.isArray(s.questions) || s.questions.length === 0) return null;
    return s;
  } catch {
    return null;
  }
}

/* ── پاک کردن ── */
export function clearResume(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  notifyResumeChanged(); // after removal, so listeners see the new state
}

/* ── آیا ذخیره‌ای هست؟ (بدون بارگذاری کامل) ── */
export function hasResume(): boolean {
  return loadResume() !== null;
}

/** آیا ذخیره از این آزمون (title) است؟ */
export function loadResumeFor(title: string): ResumeSnapshot | null {
  const s = loadResume();
  return s && s.title === title ? s : null;
}
