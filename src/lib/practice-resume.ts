/**
 * practice-resume.ts — ذخیره و بازیابی خودکار تمرین
 * تصمیم مالک ۲۰۲۶-۱۲-۱۰:
 *   «خودکار ادامه بده» · «تمرین تایمر ندارد» · «همان درس/مبحث»
 *
 * ═══════════════════════════════════════════════════════════════════════
 *  تفاوت با exam-resume:
 * ═══════════════════════════════════════════════════════════════════════
 *   آزمون:  مودال «ادامه یا از اول؟» می‌پرسد — چون تایمر دارد و
 *           انتخاب کاربر مهم است.
 *   تمرین:  هیچ مودالی نیست. خودکار ادامه می‌دهد. کاربر حتی
 *           نمی‌فهمد که برگشته — فقط می‌بیند همان‌جاست که رها کرد.
 *
 *   تایمر: تمرین تایمر کلی ندارد. `startTime` در store فقط برای
 *          محاسبهٔ «چند ثانیه روی این سؤال ماندم» است و با هر
 *          next/prev ریست می‌شود. پس لازم نیست ذخیره شود — با
 *          startSession خودش از نو ست می‌شود.
 *
 *   answers: در تمرین شکل پیچیده‌تری دارد:
 *            Record<qid, { choice, isCorrect, timeMs }>
 *            این کامل ذخیره و بازیابی می‌شود تا هم پاسخ درست
 *            بماند و هم آمار سرعت جلسه.
 *
 * ═══════════════════════════════════════════════════════════════════════
 *  چرا localStorage و نه API
 * ═══════════════════════════════════════════════════════════════════════
 *   همان دلیل exam-resume: یافتن APIای که وجودش معلوم نیست،
 *   دوباره باگ «toast.success بدون ذخیره» می‌آورد.
 *   localStorage همیشه هست، آفلاین هم کار می‌کند.
 */

const KEY = 'vakilay-practice-resume-v1';

export interface PracticeResumeSnapshot {
  /** کلید تطبیق — همان modeLabel («تمرین هدفمند: مدنی» یا «جا خالی مدنی») */
  label: string;
  /** نوع تمرین — برای اطلاعات */
  mode: string;
  /** خودِ سؤال‌ها — بدون این، پاسخ‌ها به سؤال‌های تازه می‌چسبند */
  questions: any[];
  /** پاسخ‌ها با شکل کامل: { choice, isCorrect, timeMs } */
  answers: Record<string, { choice: number; isCorrect: boolean; timeMs: number }>;
  /** سؤال‌های نشان‌شده (realQuestionId) */
  bookmarks: string[];
  /** کدام سؤال باز بود */
  currentIndex: number;
  savedAt: number;
}


/* ── پاک‌سازی پاسخ‌ها — هر دادهٔ فاسد را دور بریز ──
   چرا اینجا؟ چون هم store و هم player به آن نیاز دارند.
   باگ واقعی که جلویش را می‌گیرد: اگر timeMs یک رشته یا NaN باشد،
   جمع زمان جلسه NaN می‌شود و کارنامه خراب نشان می‌دهد. */
export function sanitizeAnswers(
  raw: unknown,
): Record<string, { choice: number; isCorrect: boolean; timeMs: number }> {
  const out: Record<string, { choice: number; isCorrect: boolean; timeMs: number }> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const k of Object.keys(obj)) {
    const a = obj[k];
    if (!a || typeof a !== 'object') continue;
    const a2 = a as { choice?: unknown; isCorrect?: unknown; timeMs?: unknown };
    if (typeof a2.choice !== 'number' || !Number.isFinite(a2.choice)) continue;
    const tm = typeof a2.timeMs === 'number' && Number.isFinite(a2.timeMs) && a2.timeMs >= 0 ? a2.timeMs : 0;
    out[k] = { choice: a2.choice, isCorrect: a2.isCorrect === true, timeMs: tm };
  }
  return out;
}

/* ── نوشتن ── */
export function savePracticeResume(snap: PracticeResumeSnapshot): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(snap));
    return true;
  } catch {
    /* حالت خصوصی مرورگر یا پر بودن فضا */
    return false;
  }
}

/* ── خواندن ── */
export function loadPracticeResume(): PracticeResumeSnapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as PracticeResumeSnapshot;

    /* اعتبارسنجی — دادهٔ فاسد را دور بریز */
    if (!s || typeof s.label !== 'string' || !s.label) return null;
    if (!Array.isArray(s.questions) || s.questions.length === 0) return null;
    if (!s.answers || typeof s.answers !== 'object') return null;
    if (!Array.isArray(s.bookmarks)) return null;
    if (typeof s.currentIndex !== 'number' || !Number.isFinite(s.currentIndex)) return null;
    if (s.currentIndex < 0) return null;
    if (s.currentIndex >= s.questions.length) return null;
    if (typeof s.savedAt !== 'number' || !Number.isFinite(s.savedAt)) return null;

    return s;
  } catch {
    return null;
  }
}

/* ── آیا برای این مبحث ذخیره‌ای هست؟ ──
   تصمیم مالک: «همان درس/مبحث»
   تطبیق دقیق روی label — نه شامل‌بودن، چون «تمرین تصادفی» و
   «تمرین نامحدود» نباید قاطی شوند. */
export function loadPracticeResumeFor(label: string): PracticeResumeSnapshot | null {
  const s = loadPracticeResume();
  if (!s) return null;
  return s.label === label ? s : null;
}

/* ── پاک کردن ── */
export function clearPracticeResume(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/* ── آیا ذخیره‌ای هست؟ ── */
export function hasPracticeResume(): boolean {
  // مخفی نگه‌داشتن خطای localStorage در حالت خصوصی
  try {
    return loadPracticeResume() !== null;
  } catch {
    return false;
  }
}
