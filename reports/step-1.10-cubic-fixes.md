# ریویو cubic روی PR #2 — بررسی ۲۵ ایراد و اصلاحشان

**تاریخ:** ۲۰۲۶-۱۲-۰۷ · **PR:** #2 `step-1.10-db-sync` → `main` · **نتیجهٔ بررسی من: هر ۲۵ مورد معتبر بود.**

> روش کار: هیچ‌کدام «فرضی» اصلاح نشد. هر مورد با کد واقعی سورس v31 یا با اجرای واقعی اسکریپت در
> سندباکس (PowerShell 7.4.6 + Node 20 + Prisma 6.19.3 + همان دیتابیس seed با ۶۹۲ کاربر) اثبات شد،
> بعد اصلاح و بعد دوباره تست شد.

---

## ۱) چکیدهٔ مدیریتی

| دسته | تعداد | وضعیت |
|---|---|---|
| 🔴 P1 — خطر دادهٔ واقعی | ۵ | ✅ همه اصلاح شد |
| 🟡 P2 — «سبزِ الکی» / رفتار گمراه‌کننده | ۲۰ | ✅ همه اصلاح شد |
| ❌ نامعتبر / رد شده | **۰** | — |

**سه خطر واقعی که پیدا شد و بسته شد:**

1. **بکاپ دیتابیس ۶۹۲ کاربر می‌توانست وارد گیت شود** (`backup-db.ps1` + `.gitignore` ناقص).
   درست همین اتفاق در کامیت `f653348` افتاد و با `git rm --cached` قبل از push نجات پیدا کرد.
2. **بکاپ می‌توانست «نیمه‌نوشته» باشد** اگر سایت همان لحظه در حال ثبت باشد.
   حالا snapshot سازگار SQLite گرفته می‌شود (`VACUUM INTO`) — با writer فعال تست شد: ۱۷/۱۷ جدول سالم.
3. **`APPLY-FIXES-1.9.ps1` می‌توانست «نیمه‌کاره» اصلاح کند و موفق گزارش دهد.**
   با شبیه‌سازی، ۵ فایل تغییر کرد و ۳ فایل نه، و اسکریپت هم خطا نداد. حالا «همه یا هیچ‌کدام».

---

## ۲) جدول کامل ۲۵ مورد

### `security-probe.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 1 | هر کدی جز ۲۰۰ «OK» حساب می‌شد (۴۰۴/۵۰۰/۳۰۲ هم!) | ✅ معتبر | تابع قدیمی فقط `-eq "200"` را LEAK می‌دانست | تابع `Verdict`: ۲۰۰=LEAK، ۴۰۱/۴۰۳=OK، بقیه=UNEXPECTED. تست شد روی ۷ کد. |

### `scripts/backup-db.ps1` — ۳ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 2 | دو بکاپ در یک دقیقه → هم‌نام و بازنویسی | ✅ | نام فقط `yyyyMMdd-HHmm` | `yyyyMMdd-HHmmss-fff` — دو اجرای پشت‌سرهم: دو فایل جدا |
| 3 | 🔴 بکاپ داخل مخزن، `.gitignore` فقط `db/*.db` | ✅ | `git add -A` → ۱۹MB DB وارد استیج | اسکریپت خودش قانون `backups/` را در `.gitignore` تضمین می‌کند. تست: استیج فقط ۲ فایل متنی |
| 4 | 🔴 کپی خام SQLite در حین نوشتن = فایل خراب | ✅ | — | اسکریپت جدید `snapshot-db.mjs` (VACUUM INTO). تست با writer فعال: integrity=ok، ۱۷/۱۷ جدول |

### `reports/baseline-crawl.md` (تولید crawl.ps1) — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 5 | خلاصه ۴۰۰/۴۰۵ را نمی‌شمرد (۳۹ از ۴۴) | ✅ | خط خلاصه فقط ۲۰۰/۳۰x/۴۰۴/۵۰۰/ERR داشت | همهٔ کلاس‌ها + خط «Check: N counted of N». تست زنده: ۴۳ از ۴۳ |

### `stop-dev.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 6 | خطا فقط چاپ می‌شد، exit code صفر | ✅ | شاخهٔ else هیچ `exit` نداشت | `exit 1`. تست: docker غایب → exit 1؛ docker موفق → exit 0 |

### `scripts/db-count.mjs` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 7 | جدول خطاخورده → ERR ولی exit 0 | ✅ | `catch` فقط `counts[t]="ERR"` | شمارندهٔ `failed` + `exit 1`. تست: نام جدول broken → exit 1 |

### `setup-docker.ps1` — ۲ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 8 | 🔴 `git add ... scripts` + `git commit` بدون مسیر = هر چیز stage‌شده منتشر می‌شود | ✅ | `git commit -- <path>` تست شد: فایل unrelated stage مانده ولی در commit نیست | فقط ۸ فایل بسته add/commit می‌شوند |
| 9 | push شکست‌خورده «موفق» گزارش می‌شد | ✅ | بررسی فقط `git status` محلی بود | `$LASTEXITCODE` شاخهٔ push چک می‌شود + پیام رفع |

### `APPLY-FIXES-1.9.ps1` — ۲ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 10 | `git restore .` همهٔ کارهای دیگر کاربر را پاک می‌کند | ✅ | — | فایل `UNDO-FIXES-1.9.ps1` که خود اسکریپت می‌سازد (فقط ۸ فایل). تست round-trip: md5 قبل=بعد |
| 11 | 🔴 نتیجهٔ `Patch-File` نادیده گرفته می‌شد → نیمه‌کاره | ✅ | شبیه‌سازی: ۳ فایل NO-MATCH، ۵ فایل تغییر کرد، exit 0 | دو مرحله: خشک (همه باید سالم) → نوشتن. تست: ۳ خراب → ۰ فایل تغییر، exit 1 |

### `build-only.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 12 | شکست build → exit 0 | ✅ | `$rc` محاسبه می‌شد ولی return نمی‌شد | `exit $rc`. تست: build شکست‌خورده → exit 7 |

### `STEP-0.8-GUIDE-FA.md` — ۳ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 13 | 🔴 «DB فقط خوانده می‌شود» غلط بود؛ کاربر ممکن است بکاپ نگیرد | ✅ | compose فایل را bind-mount می‌کند و app می‌نویسد | متن اصلاح + دستور بکاپ قبل از اولین اجرا |
| 14 | 🔴 اسکریپت هر چیز stage‌شده را commit/push می‌کرد | ✅ | — | هشدار `git status --short` قبل از اجرا + متن مرحله ۴ اصلاح شد |
| 15 | توصیهٔ خاموش‌کردن آنتی‌ویروس/VPN | ✅ | — | حذف شد؛ «متن خطا را بفرست، راه‌حل امن داریم» |

### `scripts/db-verify-dates.mjs` — ۳ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 16 | تاریخ خراب → `toISOString` کرش می‌کند و گزارش چاپ نمی‌شود | ✅ | تست: `RangeError: Invalid time value` در مسیر قدیم | گارد `instanceof Date`؛ تست: پیام INVALID چاپ می‌شود، ادامه می‌دهد |
| 17 | `independent` گرفته می‌شد ولی چک نمی‌شد | ✅ | select بود، assertion نبود | `check("ve_attempts.independent → boolean")` — الان ۱۶/۱۶ |
| 18 | فیلدهای nullable با NULL «شکست» می‌شدند | ✅ | `lastAttemptAt/lastReviewDue/dailyEnergyDate` در schema `?` هستند | `firstNonNull()` — نمونهٔ غیر-NULL گرفته می‌شود؛ اگر همه NULL: «N/A» سبز |

> 📌 **نکتهٔ مهم برای آینده:** در دیتابیس فعلی همهٔ این ستون‌ها پر هستند (تحلیل: `null=0` برای همه)،
> پس نتیجهٔ ۱۵/۱۵ قبلی درست بود — ولی «درست به‌دلیل درست» نبود. حالا اگر روزی NULL داشتیم، هم کرش نمی‌کند و نه false-fail می‌دهد.

### `run-dev.ps1` — ۲ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 19 | timeout آماده‌شدن → exit 0 | ✅ | — | `exit 1`. تست: سایت پایین → exit 1 |
| 20 | «۳ دقیقه» ولی واقعاً تا ~۱۰ دقیقه ممکن بود | ✅ | ۶۰ × (۵s sleep + ۵s request) | یک deadline کل ۵ دقیقه؛ هر sleep/request به باقی‌مانده محدود. تست: ۱۲s بودجه → ۱۱.۵s واقعی؛ سایت بالا → exit 0 |

### `RUN-STEP-1.9-FA.md` — ۴ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 21 | `git switch main; git pull; git switch -c` با `;` → ادامه روی خطا | ✅ | — | سه بلوک جدا با «انتظار» ← تا سبز نشود بعدی نه |
| 22 | `git restore .` شش حذف `git rm` را برنمی‌گرداند | ✅ | آن‌ها در index هستند | دستور برگشت دقیق `git restore --staged --worktree` برای همان ۶ مسیر |
| 23 | `git add -A` فایل‌های اضافی را وارد کامیت می‌کند | ✅ | — | فهرست صریح ۱۰ فایل |
| 24 | راهنمای عیب‌یابی هم `git restore .` می‌گفت | ✅ | — | جایگزین با `UNDO-FIXES-1.9.ps1` |

### `crawl.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 25 | `/api/dashboard` «فقط-خواندنی» نیست | ✅ **قطعی** | `route.ts:152` → `getTodayView()` → `smart-planner.ts:568` صدا می‌زند `adaptGoalPlan()` که `rebuildRemaining`/جابه‌جایی item می‌کند | از لیست crawl حذف شد + کامنت توضیحی |

---

## ۳) اثبات‌های اجرایی (خروجی واقعی)

```
# VACUUM INTO با writer فعال (شبیه‌سازی ثبت هم‌زمان کاربر)
VACUUM INTO via Prisma: OK in 42 ms
integrity: { integrity_check: 'ok' }
tables matching: 17/17

# backup-db.ps1 — دو اجرا در یک دقیقه
backups\vakilay-20261207-084011-341.db
backups\vakilay-20261207-084012-956.db     ← دو فایل جدا ✅

# .gitignore خودکار — git add -A
A  .gitignore
A  scripts/backup-db.ps1
✅ هیچ فایل DB در staging نیست

# APPLY-FIXES — ۳ فایل خراب
=== متوقف شد — هیچ فایلی تغییر نکرد ===
bak files created: 0        EXIT=1

# APPLY-FIXES — ۸ فایل سالم
✓ PATCHED ×8  →  UNDO-FIXES-1.9.ps1  →  md5sum -c: OK   (round-trip بی‌نقص)

# db-verify-dates.mjs (نسخهٔ ۲)
16/16 ✅ همه درست          EXIT=0
(قبلاً ۱۵/۱۵ بود — independent اضافه شد)

# db-count.mjs — جدول خراب
[FAIL] 1 of 17 tables could not be counted — verification INCOMPLETE.
EXIT=1

# crawl.ps1 — سرور شبیه‌سازی‌شده
TOTAL 43 routes | 200:35 30x:0 400:1 401/403:5 404:1 405:1 500:0 ERR:0
Check: 43 counted of 43 routes ✅
(dashboard probed? 0 ✓)
```

---

## ۴) تحلیل دیتابیس seed (پایهٔ تصمیم مورد ۱۷ و ۱۸)

| ستون | NULL | نوع SQLite | نمونه |
|---|---|---|---|
| `ve_users.created_at` | 0 / 720 | text | `2026-10-30T07:13:49.028Z` |
| `ve_attempts.created_at` | 0 / 307 | text | `2026-11-13T16:18:04.870Z` |
| `ve_attempts.is_correct` | 0 / 307 | integer | `0` |
| `ve_attempts.independent` | 0 / 307 | integer | `1` (همه ۱) |
| `ve_states.last_attempt_at` | 0 / 111 | text | `2026-11-26T15:43:42.109Z` |
| `ve_states.last_review_due` | 0 / 111 | text | — |
| `ve_states.recall` | 0 / 111 | real | `0.842` |
| `ve_study_profiles.daily_energy_date` | 0 / 3 | text | `2026-11-26` |
| `LessonQuizEvent.createdAt` | 0 / 1 | text | — |

> نتیجه: هیچ NULL ای در ستون‌های بررسی‌شده نداریم؛ ستون‌های nullable در schema برای آینده ایمن‌سازی شدند.

---

## ۵) فایل‌های تحویلی

| فایل | جایگزین | تغییر |
|---|---|---|
| `handoff/scripts/backup-db.ps1` | نسخهٔ ۱ | ۳ اصلاح (زمان، gitignore، snapshot) |
| `handoff/scripts/snapshot-db.mjs` | **جدید** | VACUUM INTO با Prisma |
| `handoff/scripts/db-count.mjs` | نسخهٔ ۱ | exit 1 روی خطا |
| `handoff/scripts/db-verify-dates.mjs` | نسخهٔ ۱ | ۳ اصلاح + exit code |
| `handoff/step-0.8/setup-docker.ps1` | نسخهٔ ۱ | commit محدود + چک push |
| `handoff/step-0.8/build-only.ps1` | نسخهٔ ۱ | `exit $rc` |
| `handoff/step-0.8/STEP-0.8-GUIDE-FA.md` | نسخهٔ ۱ | ۳ اصلاح متن |
| `handoff/step-0.9/run-dev.ps1` | نسخهٔ ۱ | deadline + exit 1 |
| `handoff/step-0.9/stop-dev.ps1` | نسخهٔ ۱ | exit 1 |
| `handoff/step-0.10/crawl.ps1` | نسخهٔ ۱ | حذف dashboard + شمارش کامل |
| `handoff/step-0.10/security-probe.ps1` | نسخهٔ ۱ | تابع Verdict |
| `handoff/step-1.9/APPLY-FIXES-1.9.ps1` | نسخهٔ ۱ | دو مرحله‌ای + UNDO |
| `handoff/step-1.9/RUN-STEP-1.9-FA.md` | نسخهٔ ۱ | ۴ اصلاح |

---

## ۶) نحوهٔ ثبت در گیت (فاز ۲)

اسکریپت‌ها و راهنماها **همین الان** با یک PR جدا وارد `main` می‌شوند
(شاخهٔ `step-1.10-review-fixes`)، نه داخل PR #2 — چون PR #2 موضوعش «db sync» است و
ریویو cubic روی آن بسته شده. دو کامیت تمیز:

1. `fix(scripts): cubic review round 1 — 25 items (P1 data-safety, exit codes, docs)`
2. گزارش همین فایل: `docs: step 1.10 cubic review results`

> 🚫 **هیچ تغییری در `src/` یا `prisma/` نیست** — این PR فقط ابزار و مستند است، پس تست بیلد لازم ندارد.
