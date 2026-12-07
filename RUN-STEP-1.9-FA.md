# گام ۱.۹ — نسخهٔ «همه‌چیز خودکار» (بدون دست زدن به کد)

**تاریخ:** ۲۰۲۶-۱۲-۰۶ · **تایید مالک:** «پاکشون بکن و اصلاحش بکن» ✅
**اثبات:** همهٔ اصلاح‌ها در سندباکس روی همان سورس v31 اجرا شد → **`tsc` = صفر خطا** → **`next build` = سبز** (۱۶۲ روت، ۳۹ صفحهٔ استاتیک، بدون خطا)

> ⚠️ **قبل از شروع:** آخرین پیامت نشان داد `tsconfig.json` هنوز «تغییرنکرده» (M) است. آن را دست نزن — کارِ گام ۱.۵ بود و درست است.

---

## بلوک ۱ — فقط همین یک دستور

```powershell
git switch main; git pull; git switch -c step-1.9-cleanup-tsc
```

**انتظار:** `Switched to a new branch 'step-1.9-cleanup-tsc'`

---

## بلوک ۲ — همان ۶ فایل مرده (اگر هنوز پاک نکرده‌ای)

```powershell
git rm src/app/api/data/route.ts src/app/api/checkpoint/route.ts src/app/api/progress/route.ts src/components/app/checkpoint-card.tsx src/components/app/analysis-view.tsx src/components/app/lessons-view.tsx
```

اگر پیام `pathspec ... did not match` دیدی، یعنی قبلاً پاک شده‌اند — **نادیده بگیر، طبیعی است.**

---

## بلوک ۳ — اسکریپت اصلاح خودکار (فایل `APPLY-FIXES-1.9.ps1`)

**قدم ۳.۱:** فایل `APPLY-FIXES-1.9.ps1` را از همین چت دانلود کن و **در ریشهٔ پروژه** بگذار:
```
D:\Vakilay\project\APPLY-FIXES-1.9.ps1
```

**قدم ۳.۲:** در همان ترمینال این را بزن:

```powershell
powershell -ExecutionPolicy Bypass -File .\APPLY-FIXES-1.9.ps1
```

**انتظار — دقیقاً ۸ خط سبز:**
```
✓ PATCHED  next.config.ts
✓ PATCHED  src/app/api/exam/submit/route.ts
✓ PATCHED  src/components/app/builder-view.tsx
✓ PATCHED  src/components/app/exam-player.tsx
✓ PATCHED  src/components/app/leaderboard-view.tsx
✓ PATCHED  src/app/api/leaderboard/route.ts
✓ PATCHED  src/components/app/lesson-view.tsx
✓ PATCHED  src/components/app/push-notification-manager.tsx
```

> 🛡️ **امنیت اسکریپت:** قبل از تغییر هر فایل، یک نسخهٔ `*.bak-1.9` می‌سازد. اگر چیزی اشتباه شد: `git restore .` — همه‌چیز برمی‌گردد. اگر اسکریپت گفت `NO-MATCH` یا `AMBIGUOUS`، **هیچ فایلی را تغییر نداده** — خروجی را بفرست.

---

## بلوک ۴ — نصب یک پکیج تایپ (برای `howler`)

```powershell
docker exec vakilay-dev npm install -D @types/howler
```

**چرا؟** `howler` کتابخانهٔ صداست و خودش فایل تایپ ندارد. این پکیج **فقط تایپ** است — هیچ کد اجرایی اضافه نمی‌کند. (نسخهٔ تست‌شده: `2.2.13`)

---

## بلوک ۵ — اندازه‌گیری نهایی

```powershell
docker exec vakilay-dev npx tsc --noEmit
```

**انتظار: هیچ خطی چاپ نشود** (یعنی صفر خطا). سندباکس من دقیقاً همین را داد.

اگر خطایی ماند، **فقط متن آن خط** را بفرست (نه کل خروجی).

---

## بلوک ۶ — بیلد واقعی

```powershell
docker exec vakilay-dev npx next build
```

**انتظار (سندباکس من):**
```
✓ Compiled successfully
✓ Generating static pages (39/39)
```
- ۱۶۲ روت ساخته می‌شود
- ۲ وارنینگ در `api/admin/media-assets` (مسیر فایل‌سیستم) → **بی‌ضرر، در فاز ۳ رسیدگی می‌کنیم**

---

## بلوک ۷ — کامیت و PR

```powershell
git add -A; git commit -m "fix(build): resolve all TS errors; remove 6 dead files referencing non-existent models"
```

```powershell
git push -u origin step-1.9-cleanup-tsc
```

بعد لینک PR را از خروجی باز کن → **`Create pull request`** → cubic خودش ریویو می‌کند → **`Merge pull request`**.

---

## 📊 خلاصهٔ تغییرات (آنچه اسکریپت انجام می‌دهد)

| # | فایل | تغییر | چرا |
|---|---|---|---|
| ۱ | `next.config.ts` | حذف `reportFilename` | در تایپ `@next/bundle-analyzer@16` وجود ندارد |
| ۲ | `api/exam/submit/route.ts` | حذف `, ...bySubject[x]` | spread روی مقدار احتمالاً undefined |
| ۳ | `builder-view.tsx` | `: Record<string,string>` روی ۲ نقشه | ایندکس رشته‌ای |
| ۴ | `exam-player.tsx` | `(idx: number)` | پارامتر بدون تایپ |
| ۵ | `leaderboard-view.tsx` | افزودن `id: string` به تایپ | فیلد در داده هست، در تایپ نبود |
| ۶ | `api/leaderboard/route.ts` | `id: e.id` در پاسخ | کلید پایدار برای لیست |
| ۷ | `lesson-view.tsx` | گارد `topicId ?` | `string \| undefined` |
| ۸ | `push-notification-manager.tsx` | `as NotificationOptions & { vibrate: number[] }` | `vibrate` در مرورگر معتبر است، در تایپ TS نیست |
| + | `package.json` | `@types/howler` | فایل تایپ برای howler |

**هیچ منطق کاربری تغییر نمی‌کند** — همهٔ ۸ مورد «تایپ/پاک‌سازی» هستند، جز #۶ که `id` را به پاسخ اضافه می‌کند (که در UI فقط کلید React را پایدارتر می‌کند).

---

## 🆘 اگر گیر کردی

| مشکل | کار |
|---|---|
| اسکریپت اجرا نشد / «Execution of scripts is disabled» | همان دستور با `-ExecutionPolicy Bypass` را دوباره بزن (در دستور هست) |
| `NO-MATCH` داد | فایل با نسخهٔ سندباکس فرق دارد → **هیچ تغییری نداده**؛ خروجی را بفرست |
| خطای `tsc` ماند | فقط متن خطا را بفرست |
| `next build` قرمز شد | `git restore .` و خروجی را بفرست |

---

## ✅ بعد از این گام
۱.۱۰ = **db push امن** (با بکاپ لحظه‌ای و اسکریپت `verify-db.ps1` که در گام ۱.۳ ساختیم) → ۱.۱۱ = بکاپ رسمی `v0.2.0-phase1a`.
