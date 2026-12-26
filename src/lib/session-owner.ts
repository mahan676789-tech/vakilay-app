/**
 * session-owner.ts — جدا کردن ذخیرهٔ موقت آزمون/تمرین بین حساب‌ها.
 *
 * مشکل: پاسخ‌ها و بوکمارک‌های نیمه‌تمام در localStorage بودند و با کلید ثابت،
 * کاربر دوم روی همان مرورگر می‌توانست داده‌ی کاربر اول را ببیند.
 *
 * راه‌حل: شناسهٔ کاربر فعلی (از /api/auth/me) را جایی نگه می‌داریم. اگر با
 * شناسهٔ ذخیره‌شده فرق داشت، هر دو کلید ذخیره‌سازی پاک می‌شوند.
 * تا وقتی شناسه مشخص نشده، خواندن ذخیره‌ها انجام نمی‌شود (fail-safe).
 */

const OWNER_KEY = 'vakilay-resume-owner-v1';
const RESUME_KEYS = ['vakilay-exam-resume-v1', 'vakilay-practice-resume-v1', 'vakilay-practice-resume-v2'];

/** رویداد وقتی ذخیرهٔ آزمون/تمرین عوض می‌شود (کارت صفحهٔ اصلی به آن گوش می‌دهد) */
export const RESUME_CHANGED_EVENT = 'vakilay-resume-changed';
export function notifyResumeChanged(): void {
  try { window.dispatchEvent(new Event(RESUME_CHANGED_EVENT)); } catch { /* ignore */ }
}

let currentOwner: string | null = null;

/** آیا شناسهٔ کاربر فعلی مشخص شده است؟ */
export function isResumeOwnerKnown(): boolean {
  return currentOwner !== null;
}

/** شناسهٔ کاربر فعلی برای ذخیره‌ها (null = نامشخص) */
export function currentResumeOwner(): string | null {
  return currentOwner;
}

/** هنگام بالا آمدن برنامه صدا زده می‌شود. */
export async function initResumeOwner(): Promise<void> {
  let id = 'guest';
  try {
    const r = await fetch('/api/auth/me', { cache: 'no-store' });
    const d = await r.json();
    if (d && d.user && typeof d.user.id === 'string') id = d.user.id;
  } catch {
    return; // نامشخص بماند؛ خواندن ذخیره‌ها غیرفعال می‌ماند
  }
  try {
    const prev = localStorage.getItem(OWNER_KEY);
    if (prev !== id) {
      RESUME_KEYS.forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(OWNER_KEY, id);
    }
  } catch {
    /* حالت خصوصی مرورگر */
  }
  currentOwner = id;
  notifyResumeChanged();
}
