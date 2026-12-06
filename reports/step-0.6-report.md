# گزارش گام ۰.۶ — ساخت پروژهٔ تمیز (Seed)

تاریخ: ۱۴۰۵/۰۹/۱۴
نسخهٔ پروژه: v0.1.0-seed

## آنچه ساخته شد

| بخش | منبع | تعداد | حجم |
|---|---|---|---|
| `src/` | 01-source-v31 | ۳۶۰ فایل (۳۴۳ .ts/.tsx) | ~۵MB |
| `prisma/schema.prisma` | 01-source-v31 | ۵۵ مدل | 30661 بایت |
| `db/vakilay.db` | 02a-database-v167 | ۶۶ جدول | ۱۹MB |
| `public/` | 02b-public-assets | ۱۸ درس‌نامه + ۶ فونت + لوگو/آیکون/صدا | ۲۴MB |
| `reference/v167-patches/` | 04-reference | ۳۹ فایل (فقط مطالعه) | ۶۰۰KB |

## فایل‌هایی که عمداً کپی **نشدند** (طبق قانون آهنین)

این ده مورد از نسخهٔ v167 **عمداً** کنار گذاشته شدند تا دوباره مشکل v167 رخ ندهد:

| # | نام فایل | نوع | چرا |
|---|---|---|---|
| ۱ | `vakilo-engine-bridge.js` | JS | زنجیرهٔ ۵ لایه‌ای سرور را می‌ساخت |
| ۲ | `vakilo-overlay-v167.js` | JS | لایهٔ پنجم پچ روی HTML |
| ۳ | `vakilo-overlay-v166.js` | JS | لایهٔ چهارم |
| ۴ | `vakilo-overlay-v162.js` | JS | لایهٔ سوم |
| ۵ | `vakilo-security-gate.js` | JS | سیستم auth موازی که ورودها را قفل می‌کرد |
| ۶ | `vakilo-engine-embedded.js` | JS | تزریق کد داخل HTML |
| ۷ | `vakilay-*.css` (card-motion, edge, reference, polish, premium, palette, headings, fix-v166, ui-refine, light-fix) | CSS × ۱۸ | جنگ CSS و `!important` |
| ۸ | `vk-smooth.{css,js}` و `vk-a11y.js` و `vk-static.js` | JS/CSS | پچ‌های ریز اضافه |
| ۹ | `server.js` (۲۵KB) | JS | سرور دست‌کاری‌شدهٔ v167 (با دستور `npm run start` خود Next.js سرور می‌سازد) |
| ۱۰ | `.next/` و `node_modules/` | پوشه | حجم زباله — با build از سورس ساخته می‌شوند |

> ⚠️ **`public/vakilay-quiz-log.js` و `public/vakilo-engine-widget.js` عمداً نگه داشته شدند** چون بخشی از درس‌نامه‌های HTML هستند (نه پچ صفحهٔ اصلی)؛ گام ۱.۱۹ تصمیم نهایی را می‌گیرد.

## فایل‌های جدیدی که ساخته شدند (سه مورد کانفیگ از قبل موجود نبود)

- `tsconfig.json` (Next.js + مسیر `@/*` → `./src/*`)
- `postcss.config.mjs` (Plug-in: `@tailwindcss/postcss`)
- `.gitignore` + `.env.example` + `.env` (dev)
- `next-env.d.ts`
- `README-PROJECT.md`

## تست صحت‌سنجی

اجرا: `bash scripts/verify-seed.sh` → **۱۶/۱۶ پاس ✅**

- src: 343 فایل (انتظار ≥۳۴۳) ✅
- prisma: 55 مدل (انتظار ۵۵) ✅
- db: 66 جدول، 19MB (انتظار ≥۶۵) ✅
- lessons: ۱۸ HTML (انتظار ≥۱۶) ✅
- fonts: ۶ woff2 ✅
- فایل‌های کانفیگ: ۶/۶ ✅
- **هیچ فایل پچ v167 در public نیست** ✅
- **هیچ bridge/overlay در روت نیست** ✅
- reference: ۳۹ فایل، در .gitignore ✅

## نتیجه

✅ **پروژهٔ تمیز (Seed) آماده است.** فاز ۰.۷ (git init + push) و فاز ۰.۸ (Docker) روی همین ساختار انجام می‌شود.

## گام بعدی

0.7: `git init` → commit اول → push به مخزن خصوصی GitHub
