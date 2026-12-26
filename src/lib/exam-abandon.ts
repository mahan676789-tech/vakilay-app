/**
 * علامت‌گذاری یک تلاش آزمون به‌عنوان «رهاشده» روی سرور.
 * وقتی کاربر «انصراف» می‌زند یا «از اول» را انتخاب می‌کند، تلاش قبلی یا تلاشی
 * که ساخته شده ولی استفاده نشده، نباید به‌صورت in_progress بماند.
 * خطا بی‌صدا رد می‌شود؛ در بدترین حالت همان وضعیت قبلی باقی می‌ماند.
 */
export function abandonExamAttempt(attemptId: string | undefined | null): void {
  if (!attemptId || typeof fetch !== 'function') return;
  fetch('/api/exam/abandon', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ attemptId }),
    keepalive: true,
  }).catch(() => { /* ignore: best effort */ });
}
