// گام ۱.۱۰ — بازبینی «مقادیر» بعد از db push (فقط-خواندنی)
//
// اجرا:  docker exec vakilay-dev node scripts/db-verify-dates.mjs
//
// چرا این فایل؟ چون db push تیپ ۵ ستون تاریخ و ۳ ستون بولین را «cast» می‌کند.
// این اسکریپت نشان می‌دهد که مقادیر *درست خوانده می‌شوند* (نه فقط تعداد ردیف‌ها).

import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();

const rows = [];

function check(label, value, expectation) {
  const ok = expectation(value);
  rows.push({ label, value: String(value), ok });
}

// ── ۱) تاریخ‌ها واقعاً DateTime شده‌اند؟
const u = await p.veUser.findFirst({ select: { vakiloUid: true, createdAt: true } });
check(
  "ve_users.createdAt → Date (not string)",
  u?.createdAt,
  (v) => v instanceof Date && !isNaN(v.getTime())
);
check(
  "  → ISO در محدودهٔ معقول",
  u?.createdAt?.toISOString?.() ?? "-",
  (v) => /^20(2[4-9]|3\d)-/.test(v)
);

const a = await p.veAttempt.findFirst({ select: { createdAt: true, isCorrect: true, independent: true } });
check("ve_attempts.createdAt → Date", a?.createdAt, (v) => v instanceof Date && !isNaN(v.getTime()));
check("ve_attempts.isCorrect → boolean", a?.isCorrect, (v) => typeof v === "boolean");

const s = await p.veState.findFirst({ select: { lastAttemptAt: true, lastReviewDue: true, recall: true } });
check("ve_states.lastAttemptAt → Date", s?.lastAttemptAt, (v) => v instanceof Date && !isNaN(v.getTime()));
check("ve_states.lastReviewDue → Date", s?.lastReviewDue, (v) => v instanceof Date && !isNaN(v.getTime()));
check("ve_states.recall → number", s?.recall, (v) => typeof v === "number");

const pl = await p.vePlan.findFirst({ select: { updatedAt: true } });
check("ve_plans.updatedAt → Date", pl?.updatedAt, (v) => v instanceof Date && !isNaN(v.getTime()));

const m = await p.vakilayLocalMigration.findFirst({ select: { appliedAt: true } });
check("vakilay_local_migrations.appliedAt → Date", m?.appliedAt, (v) => v instanceof Date && !isNaN(v.getTime()));

const e = await p.veEngagementLog.findFirst({ select: { createdAt: true } });
check("ve_engagement_logs.createdAt → Date", e?.createdAt, (v) => v instanceof Date && !isNaN(v.getTime()));

const sp = await p.veStudyProfile.findFirst({ select: { updatedAt: true, dailyEnergyDate: true } });
check("ve_study_profiles.updatedAt → Date", sp?.updatedAt, (v) => v instanceof Date && !isNaN(v.getTime()));
check("ve_study_profiles.dailyEnergyDate → string (روز تقویمی)", sp?.dailyEnergyDate, (v) => typeof v === "string");

const lq = await p.lessonQuizEventLog.findFirst({ select: { createdAt: true, isCorrect: true } });
check("LessonQuizEvent.createdAt → Date", lq?.createdAt, (v) => v instanceof Date && !isNaN(v.getTime()));
check("LessonQuizEvent.isCorrect → boolean", lq?.isCorrect, (v) => typeof v === "boolean");

// ── ۲) هیچ‌کدام NaN/Invalid نیستند
const bad = rows.filter((r) => r.value === "Invalid Date" || r.value === "NaN");
check("هیچ مقدار Invalid Date / NaN", bad.length, (v) => Number(v) === 0);

const pass = rows.filter((r) => r.ok).length;
console.log("\n=== db-verify-dates ===");
for (const r of rows) console.log(`${r.ok ? "✓" : "✗"}  ${r.label.padEnd(52)} = ${r.value}`);
console.log(`\nنتیجه: ${pass}/${rows.length} ${pass === rows.length ? "✅ همه درست" : "❌ بررسی لازم"}`);
await p.$disconnect();
