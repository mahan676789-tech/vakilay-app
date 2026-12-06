# پروژهٔ وکیل‌آی — نقطهٔ صفر (Seed v0.1.0)

این پروژه نتیجهٔ **گام ۰.۶** از کتاب اجرایی است: سورس تمیز `v31` + دیتابیس `v167` + دارایی‌های ظاهری.
**هیچ فایل پچی (bridge / overlay / fix-v166 / palette) در آن نیست.**

## ساختار

```
project/
├── src/              ← ۳۴۳ فایل TypeScript (کد اصلی سایت)
├── prisma/           ← schema.prisma (۵۵ مدل)
├── db/vakilay.db     ← دیتابیس کامل (۶۶ جدول، ۱۹MB)
├── public/           ← درس‌نامه‌ها، فونت‌ها، لوگو، صدا
├── reference/        ← فقط مطالعه: ۳۹ فایل پچ v167 (در گیت نیست)
├── scripts/          ← verify-seed.sh
├── .env.example      ← نمونهٔ متغیرها
├── .gitignore
├── tsconfig.json
├── next.config.ts
├── postcss.config.mjs
└── package.json
```

## دستورات

```bash
# نصب وابستگی‌ها
npm install --legacy-peer-deps

# تولید کلاینت Prisma
npx prisma generate

# اجرای حالت توسعه (بعد از گام ۰.۸ با Docker)
npm run dev
```

## قانون آهنین

> هر تغییری فقط در `src/` انجام می‌شود. هیچ فایل `fix-*.css` یا `overlay-*` ساخته نمی‌شود.
