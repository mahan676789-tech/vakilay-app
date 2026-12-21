# راهنمای migration دیتابیس

## Migrationها

پوشهٔ `prisma/migrations/` مسیر نسخه‌بندی‌شدهٔ schema است:

1. `20261220000000_initial_schema` — baseline کامل پروژهٔ فعلی، شامل جدول نشست‌ها و فیلد `googleSub`؛ شمارهٔ موبایل در این مرحله هنوز یکتا نیست.
2. `20261220120000_user_phone_unique` — افزودن unique index برای `User.phone`.

برای دیتابیس تازه و خالی، پس از تنظیم `DATABASE_URL` اجرا کنید:

```sh
npm ci
npx prisma generate
npm run db:migrate:deploy
```

## دیتابیس موجود

**قبل از هر migration از فایل دیتابیس نسخهٔ پشتیبان بگیرید و برنامه را متوقف کنید.** `migrate resolve` فقط سابقهٔ migration را ثبت می‌کند؛ schema را نمی‌سازد و تطبیق آن را هم ثابت نمی‌کند.

پیش از unique index، شماره‌های تکراری را بررسی کنید:

```sql
SELECT phone, COUNT(*) AS count
FROM User
WHERE phone IS NOT NULL
GROUP BY phone
HAVING COUNT(*) > 1;
```

اگر نتیجه‌ای برگردد، migration یکتایی متوقف می‌شود؛ هیچ کاربری خودکار حذف یا ادغام نمی‌شود. ابتدا حساب‌های تکراری را دستی بررسی کنید.

برای فایل `vakilay.db` که در این گفت‌وگو فرستاده شد، بررسی فقط‌خواندنی نشان داد:

- ساختار آن، پیش از unique شدن `phone`، با baseline این migrationها تطبیق دارد.
- گروه شمارهٔ موبایل تکراری پیدا نشد.
- سابقهٔ `_prisma_migrations` آن یک ردیف قدیمی با نام `20261203160000_baseline` داشت.

روی **کپی آزمایشی** همین دیتابیس، ثبت baseline جدید و اجرای migration یکتایی با موفقیت آزمایش شد. پس برای همین نسخه، و فقط پس از پشتیبان‌گیری، ترتیب زیر است:

```sh
npx prisma migrate resolve --applied 20261220000000_initial_schema
npm run db:migrate:deploy
```

این دستورها را روی دیتابیس دیگری اجرا نکنید مگر اینکه ساختار آن با baseline تطبیق داده شده باشد. اگر مسیر یا نسخهٔ دیتابیس برنامه متفاوت است، ابتدا روی یک کپی آن را بررسی کنید؛ از `prisma migrate reset` و `db push --accept-data-loss` برای این rollout استفاده نکنید.

## نشست‌ها

- نشست‌ها تصادفی‌اند و فقط hash توکن در جدول `AuthSession` ذخیره می‌شود.
- cookie قدیمی `vakilo_uid` به‌عنوان نشست معتبر پذیرفته نمی‌شود؛ مهمان‌های قدیمی خودکار بازیابی نمی‌شوند.
- نشست منقضی هنگام استفاده پاک می‌شود؛ پاک‌سازی زمان‌بندی‌شدهٔ ردیف‌های بلااستفاده در این patch پیاده‌سازی نشده است.
