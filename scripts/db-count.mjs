// گام ۱.۱۰ — شمارش امن ردیف‌های DB (فقط-خواندنی، هیچ تغییری نمی‌دهد)
//
// اجرا (توسط مالک):
//     docker exec vakilay-dev node scripts/db-count.mjs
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
for (const t of TABLES) {
  try {
    const rows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*) AS c FROM "${t}"`
    );
    counts[t] = Number(rows[0].c);
  } catch (e) {
    counts[t] = "ERR";
  }
}

const payload = { at: new Date().toISOString(), counts };
console.log(JSON.stringify(payload, null, 2));

await prisma.$disconnect();
