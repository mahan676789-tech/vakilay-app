// گام ۱.۱۰ (نسخهٔ ۲ — بعد از ریویو cubic) — بازبینی «مقادیر» بعد از db push
// فقط-خواندنی.
//
// اجرا:  docker exec vakilay-dev node scripts/db-verify-dates.mjs
//
// 🛠️ اصلاح‌های نسخهٔ ۲ (ریویو cubic روی PR #2):
//   ۱) اگر یک تاریخ خراب باشد، toISOString抛出 نمی‌کند → گزارش می‌شود، نه کرش
//   ۲) ستون Boolean سوم (independent) هم چک می‌شود
//   ۳) فیلدهای nullable (lastAttemptAt / lastReviewDue / dailyEnergyDate)
//      مقدار NULL را «شکست» حساب نمی‌کنند؛ نمونهٔ غیر-NULL بررسی می‌شود
//      و اگر همه NULL بودند، صریحاً «N/A» گزارش می‌شود

import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();

const rows = [];

function check(label, value, expectation) {
  let ok = false;
  try { ok = expectation(value); } catch { ok = false; }
  rows.push({ label, value: String(value), ok });
}

// ستون nullable: اول نمونهٔ غیر-NULL را بگیر، اگر نبود «N/A» (سبز) ثبت کن
async function firstNonNull(label, finder, expectation) {
  const sample = await finder();
  if (sample === null || sample === undefined) {
    rows.push({ label: label + " [N/A — همه NULL]", value: "null", ok: true });
    return;
  }
  check(label, sample, expectation);
}

const isDate  = (v) => v instanceof Date && !isNaN(v.getTime());
const isBool  = (v) => typeof v === "boolean";
const isNum   = (v) => typeof v === "number" && Number.isFinite(v);

// ── ۱) تاریخ‌ها واقعاً DateTime شده‌اند؟
const u = await p.veUser.findFirst({ select: { vakiloUid: true, createdAt: true } });
if (u?.createdAt == null) {
  rows.push({ label: "ve_users.createdAt [N/A — no rows]", value: "null", ok: true });
  rows.push({ label: "  → ISO در محدودهٔ معقول [N/A]", value: "null", ok: true });
} else {
  check("ve_users.createdAt → Date (not string)", u.createdAt, isDate);
  // نسخهٔ ۲/۱: بدون کرش اگر تاریخ خراب باشد
  const iso = isDate(u.createdAt) ? u.createdAt.toISOString() : `INVALID(${String(u.createdAt).slice(0, 30)})`;
  check("  → ISO در محدودهٔ معقول", iso, (v) => /^20(2[4-9]|3\d)-/.test(v));
}

const a = await p.veAttempt.findFirst({ select: { createdAt: true, isCorrect: true, independent: true } });
check("ve_attempts.createdAt → Date", a?.createdAt, isDate);
check("ve_attempts.isCorrect → boolean", a?.isCorrect, isBool);
check("ve_attempts.independent → boolean", a?.independent, isBool);   // ← نسخهٔ ۲

// ستون‌های nullable: اول نمونهٔ غیر-NULL
await firstNonNull(
  "ve_states.lastAttemptAt → Date",
  async () => (await p.veState.findFirst({ where: { lastAttemptAt: { not: null } }, select: { lastAttemptAt: true } }))?.lastAttemptAt,
  isDate
);
await firstNonNull(
  "ve_states.lastReviewDue → Date",
  async () => (await p.veState.findFirst({ where: { lastReviewDue: { not: null } }, select: { lastReviewDue: true } }))?.lastReviewDue,
  isDate
);

const s = await p.veState.findFirst({ select: { recall: true } });
check("ve_states.recall → number", s?.recall, isNum);

const pl = await p.vePlan.findFirst({ select: { updatedAt: true } });
check("ve_plans.updatedAt → Date", pl?.updatedAt, isDate);

const m = await p.vakilayLocalMigration.findFirst({ select: { appliedAt: true } });
check("vakilay_local_migrations.appliedAt → Date", m?.appliedAt, isDate);

const e = await p.veEngagementLog.findFirst({ select: { createdAt: true } });
check("ve_engagement_logs.createdAt → Date", e?.createdAt, isDate);

const sp = await p.veStudyProfile.findFirst({ select: { updatedAt: true, dailyEnergyDate: true } });
check("ve_study_profiles.updatedAt → Date", sp?.updatedAt, isDate);
await firstNonNull(
  "ve_study_profiles.dailyEnergyDate → string (روز تقویمی)",
  async () => (await p.veStudyProfile.findFirst({ where: { dailyEnergyDate: { not: null } }, select: { dailyEnergyDate: true } }))?.dailyEnergyDate,
  (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
);

const lq = await p.lessonQuizEventLog.findFirst({ select: { createdAt: true, isCorrect: true } });
check("LessonQuizEvent.createdAt → Date", lq?.createdAt, isDate);
check("LessonQuizEvent.isCorrect → boolean", lq?.isCorrect, isBool);

// ── ۲) هیچ‌کدام NaN/Invalid نیستند
const bad = rows.filter((r) => r.value === "Invalid Date" || r.value === "NaN");
check("هیچ مقدار Invalid Date / NaN", bad.length, (v) => Number(v) === 0);

const pass = rows.filter((r) => r.ok).length;
console.log("\n=== db-verify-dates ===");
for (const r of rows) console.log(`${r.ok ? "✓" : "✗"}  ${r.label.padEnd(52)} = ${r.value}`);
console.log(`\nنتیجه: ${pass}/${rows.length} ${pass === rows.length ? "✅ همه درست" : "❌ بررسی لازم"}`);

await p.$disconnect();

// نسخهٔ ۲: کد خروج غیرصفر اگر حتی یک بررسی شکست بخورد
if (pass !== rows.length) process.exit(1);
