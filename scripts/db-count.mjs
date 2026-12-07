// گام ۱.۱۰ (نسخهٔ ۲ — بعد از ریویو cubic) — شمارش امن ردیف‌های DB
// فقط-خواندنی، هیچ تغییری نمی‌دهد.
//
// اجرا (توسط مالک):
//     docker exec vakilay-dev node scripts/db-count.mjs
//
// 🛠️ تغییر نسخهٔ ۲ (ریویو cubic): اگر شمارش حتی یک جدول شکست بخورد،
// اسکریپت با کد خروج ۱ تمام می‌شود تا اتوماسیون «سبزِ الکی» نگیرد.
//
// چرا $queryRawUnsafe؟ چون مستقل از وجود «مدل» در Prisma Client کار می‌کند
// (قبل و بعد از db push همین خروجی را می‌دهد). نام جدول‌ها از یک لیست ثابت
// در همین فایل می‌آید، نه از ورودی کاربر — پس خطر تزریق SQL صفر است.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const TABLES = [
  "ve_users",
  "ve_attempts",
  "ve_states",
  "ve_plans",
  "ve_engagement_logs",
  "vakilay_local_migrations",
  "ve_study_profiles",
  "LessonQuizEvent",
  "ve_guided_steps",
  "ve_suspended_questions",
  "User",
  "Question",
  "Lesson",
  "Subject",
  "Topic",
  "ExamAttempt",
  "LessonQuizAward",
];

const counts = {};
let failed = 0;

for (const t of TABLES) {
  try {
    const rows = await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS c FROM "${t}"`);
    counts[t] = Number(rows[0].c);
  } catch (e) {
    counts[t] = "ERR";
    failed++;
    console.error(`[ERR] could not count table "${t}": ${String(e?.message ?? e).split("\n")[0]}`);
  }
}

const payload = { at: new Date().toISOString(), counts, failed };
console.log(JSON.stringify(payload, null, 2));

await prisma.$disconnect();

// کد خروج غیرصفر اگر حتی یک جدول شمارش نشد → اتوماسیون شکست را می‌بیند
if (failed > 0) {
  console.error(`\n[FAIL] ${failed} of ${TABLES.length} tables could not be counted — verification INCOMPLETE.`);
  process.exit(1);
}
