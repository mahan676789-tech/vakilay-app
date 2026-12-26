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

import { currentResumeOwner, isResumeOwnerKnown, notifyResumeChanged } from '@/lib/session-owner';

const KEY = 'vakilay-practice-resume-v2';
const LEGACY_KEY = 'vakilay-practice-resume-v1';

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
  /** شناسهٔ حسابی که این ذخیره متعلق به اوست */
  ownerId?: string;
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

/* ── هر مبحث یک اسلات جدا دارد (کلید = label) ──
   قبلاً یک اسلات برای همه بود؛ شروع تمرین روی مبحث دیگر، جلسهٔ قبلی را پاک می‌کرد. */
const MAX_SLOTS = 10;

function isValidSnapshot(s: unknown): s is PracticeResumeSnapshot {
  if (!s || typeof s !== 'object') return false;
  const x = s as PracticeResumeSnapshot;
  if (typeof x.label !== 'string' || !x.label) return false;
  if (!Array.isArray(x.questions) || x.questions.length === 0) return false;
  if (!x.answers || typeof x.answers !== 'object') return false;
  if (!Array.isArray(x.bookmarks)) return false;
  if (typeof x.currentIndex !== 'number' || !Number.isFinite(x.currentIndex)) return false;
  if (x.currentIndex < 0 || x.currentIndex >= x.questions.length) return false;
  if (typeof x.savedAt !== 'number' || !Number.isFinite(x.savedAt)) return false;
  return true;
}

function readAll(): Record<string, PracticeResumeSnapshot> {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return migrateLegacy();
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  } catch {
    return {};
  }
}

/* مهاجرت یک‌باره‌ی نسخه‌ی قبلی (یک اسلات) به نسخه‌ی جدید.
   فقط وقتی مالک مشخص است انجام می‌شود و تنها پس از تبدیل موفق، کلید قدیمی پاک می‌شود. */
function migrateLegacy(): Record<string, PracticeResumeSnapshot> {
  try {
    const owner = currentResumeOwner();
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!owner || !raw) return {};
    const old = JSON.parse(raw);
    if (!isValidSnapshot(old)) {
      localStorage.removeItem(LEGACY_KEY);
      return {};
    }
    const migrated: PracticeResumeSnapshot = { ...old, ownerId: owner };
    const map = { [migrated.label]: migrated };
    localStorage.setItem(KEY, JSON.stringify(map));
    localStorage.removeItem(LEGACY_KEY);
    return map;
  } catch {
    return {};
  }
}

function writeAll(map: Record<string, PracticeResumeSnapshot>): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

/* ── نوشتن ── */
export function savePracticeResume(snap: PracticeResumeSnapshot): boolean {
  const owner = currentResumeOwner();
  if (!owner) return false; // مالکیت نامشخص: ننویس
  const map = readAll();
  map[snap.label] = { ...snap, ownerId: owner };
  // فقط جدیدترین اسلات‌ها را نگه دار
  const kept = Object.fromEntries(
    Object.entries(map)
      .sort((a, b) => (b[1]?.savedAt ?? 0) - (a[1]?.savedAt ?? 0))
      .slice(0, MAX_SLOTS),
  );
  const ok = writeAll(kept);
  notifyResumeChanged();
  return ok;
}

/* ── خواندن: جدیدترین ذخیرهٔ معتبر ── */
export function loadPracticeResume(): PracticeResumeSnapshot | null {
  if (!isResumeOwnerKnown()) return null; // مالکیت نامشخص: چیزی نخوان
  const valid = Object.values(readAll())
    .filter(isValidSnapshot)
    .filter(s => s.ownerId === currentResumeOwner())
    .sort((a, b) => b.savedAt - a.savedAt);
  return valid[0] ?? null;
}

/* ── خواندن برای یک مبحث مشخص ── */
export function loadPracticeResumeFor(label: string): PracticeResumeSnapshot | null {
  if (!isResumeOwnerKnown()) return null;
  const s = readAll()[label];
  return isValidSnapshot(s) && s.label === label && s.ownerId === currentResumeOwner() ? s : null;
}

/* ── پاک کردن: با label فقط همان مبحث، بدون label همه ── */
export function clearPracticeResume(label?: string): void {
  try {
    if (label === undefined) {
      localStorage.removeItem(KEY);
    } else {
      const map = readAll();
      delete map[label];
      writeAll(map);
    }
  } catch {
    /* ignore */
  }
  notifyResumeChanged();
}

/* ── آیا ذخیره‌ای هست؟ ── */
export function hasPracticeResume(): boolean {
  try {
    return loadPracticeResume() !== null;
  } catch {
    return false;
  }
}
