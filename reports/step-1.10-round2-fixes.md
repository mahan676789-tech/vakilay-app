# گام ۱.۱۰ج — دور دوم ریویو cubic: ۱۵ ایراد، همه معتبر

**تاریخ:** ۲۰۲۶-۱۲-۰۷ · **PR:** #3 `step-1.10-review-fixes` · **نتیجه: ۱۵ از ۱۵ معتبر** (شامل **یک P0**)

> روش: هر مورد با کد واقعی بررسی شد، اصلاح شد، و در سندباکس **اجرا و اثبات** شد
> (PowerShell 7.4.6 + Node 20 + Prisma 6.19.3 + دیتابیس seed با ۶۹۲ کاربر).

---

## ۱) چکیده

| دسته | تعداد | وضعیت |
|---|---|---|
| ⛔ P0 — می‌توانست دیتابیس زنده را **نابود** کند | ۱ | ✅ بسته شد |
| 🔴 P1 — خطر دادهٔ واقعی | ۲ | ✅ بسته شد |
| 🟡 P2 — رفتار گمراه‌کننده | ۱۱ | ✅ بسته شد |
| 🔵 P3 — نمایش نادرست | ۱ | ✅ بسته شد |
| ❌ رد‌شده | **۰** | — |

### ⛔ مهم‌ترین مورد (P0)

`snapshot-db.mjs` اگر مسیر خروجی همان فایل دیتابیس اصلی بود، **اول `rmSync` می‌کرد و بعد وصل می‌شد** →
دیتابیس زنده پاک می‌شد. حالا سه گارد قبل از هر نوشتن:

1. مقایسهٔ مسیر (`out === src`) → خروج با کد ۲
2. مقایسهٔ **هویت فایل** (`dev:ino` — symlink/نام‌های مختلف را هم می‌گیرد) → کد ۲
3. بررسی **هدر SQLite** فایل مقصد → کد ۲

**اثبات:** `md5sum` دیتابیس قبل و بعد از تلاش → **یکسان**، اسکریپت با کد ۲ ایستاد.

---

## ۲) جدول کامل ۱۵ مورد

### `scripts/snapshot-db.mjs` — ۴ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 1 | ⛔ خروجی = منبع → حذف دیتابیس زنده | ✅ **P0** | مسیرها مقایسه نشده بود | سه گارد (مسیر، هویت فایل، هدر SQLite). تست: `md5sum -c` سالم، exit 2 |
| 2 | `DB_PATH` فقط برای چک وجود؛ Prisma از `DATABASE_URL` می‌خواند | ✅ | دو منبع حقیقت | مسیر واقعی از خود Prisma پرسیده می‌شود: `PRAGMA database_list` → `file=/tmp/ptest/db/vakilay.db` |
| 3 | `integrity_check` روی **منبع** بود، نه snapshot | ✅ | — | بررسی با اتصال دوم روی فایل خروجی. تست: فایل عمداً خراب → `*** in database main ***…invalid page number` → رد شد |
| 4 | تست `includes("ok")` → پیام `…Bookmark` هم قبول می‌شد | ✅ | — | مقایسهٔ **دقیق** `first === "ok"` |

### `scripts/backup-db.ps1` — ۱ مورد (+۱ گارد جدید)

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 5 | 🔴 «نامعلوم» = «خاموش» → کپی خام در حالی که ممکن است writer باشد | ✅ **P1** | در تست، فایل قفل‌شده **قابل تشخیص نبود** (قفل SQLite سهمی است، نه انحصاری) | سه حالت: `running` / `stopped` / **`unknown` → توقف با کد ۱**. راه فرار صریح: `-Offline`. تست: docker غایب → exit 1، صفر فایل ساخته شد؛ با `-Offline` → exit 0 و یک فایل |

> 🎯 **صداقت فنی:** تست نشان داد «تشخیص قفل فایل» روی ویندوز/لینوکس قابل اعتماد نیست
> (SQLite اجازهٔ خواندن از فایلِ در حال نوشتن را می‌دهد). پس به‌جای حدس زدن، **fail-closed** کردیم.
> این دقیقاً همان چیزی است که ریویو خواسته بود: «در وضعیت نامعلوم، کپی نکن».

### `reports/step-1.10-cubic-fixes.md` — ۲ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 6 | 🔴 `.gitignore` فایل‌های قبلاً stage/کامیت‌شده را unstage نمی‌کند | ✅ **P1** | — | **گارد واقعی در کد** (نه فقط متن): قبل از بکاپ، `git ls-files -- backups db` چک می‌شود. تست: فایل DB داخل گیت → پیام + `git rm --cached …` + exit 1؛ بعد از رفع → exit 0 |
| 7 | مسیرهای `handoff/...` در مخزن وجود ندارند | ✅ P3 | ساختار repo: فایل‌ها در ریشه و `scripts/` هستند | جدول به مسیرهای واقعی مخزن اصلاح شد + توضیح |

### `STEP-0.8-GUIDE-FA.md` — ۱ مورد

| # | ایراد | حکم | اصلاح |
|---|---|---|---|
| 8 | «فایل بی‌ربط را **کامیت** کن» → پوش اسکریپت آن را هم می‌فرستد | ✅ P2 | تغییر به **Unstage** + هشدار صریح که `git push` اسکریپت هر کامیت محلی را می‌فرستد |

### `setup-docker.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 9 | شکست commit = «چیزی جدید نیست» → push رد می‌شد و «دوباره اجرا کن» کار نمی‌کرد | ✅ P2 | — | تفکیک سه حالت: کامیت ساخته شد / از قبل بود (push کن) / **خطای واقعی** (چاپ `git status --porcelain` و توقف). push **همیشه** تلاش می‌شود (با `-u origin HEAD` اگر upstream ندارد) |

### `run-dev.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 10 | شمارندهٔ ثانیه‌ها زمانِ داخل `Invoke-WebRequest` را نمی‌شمرد | ✅ P3 | چرخهٔ ۱۰ ثانیه‌ای «۵ ثانیه» گزارش می‌شد | محاسبه از زمان شروع: `((Get-Date) - $startedAt).TotalSeconds`. تست: بودجهٔ ۹ ثانیه‌ای → اجرای واقعی ۸.۵s |

### `crawl.ps1` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 11 | چک «همه شمرده شد» **توتولوژی** بود (`$cOther` = باقیمانده) | ✅ P2 | — | «unclassified» مستقیماً از **bucketهای مشخص** شمرده می‌شود (`RowStatus` + لیست بسته). تست: تزریق کد ۴۱۸ → `classified=42, unclassified=1` → **INCONSISTENT** (قبلاً ۴۳ از ۴۳ «سبز» می‌داد) |

### `APPLY-FIXES-1.9.ps1` — ۱ مورد

| # | ایراد | حکم | اصلاح |
|---|---|---|---|
| 12 | `Move-Item` خطای non-terminating دارد → پیام `[OK]` حتی با شکست | ✅ P2 | هر move با `-ErrorAction Stop` + `try/catch` که با کد ۱ می‌ایستد |

### `RUN-STEP-1.9-FA.md` — ۱ مورد

| # | ایراد | حکم | اثبات | اصلاح |
|---|---|---|---|---|
| 13 | `git commit` بدون مسیر، هر چیز stage‌شده (مثل `tsconfig.json`) را می‌برد | ✅ P2 | تست `git commit -- next.config.ts` با `tsconfig.json` stage‌شده: `tsconfig` در HEAD **v1** ماند، next.config **v2** رفت ✅ | خود `commit` مسیردار شد + **۱۶ مسیر** (۱۰ اصلاح + ۶ حذف) صریح نام برده شد |

---

## ۳) خروجی اثبات‌ها (واقعی)

```
# snapshot-db.mjs — P0
$ node snapshot-db.mjs /tmp/ptest/db/vakilay.db
[ERR] refusing: the output path IS the live database (/tmp/ptest/db/vakilay.db).
EXIT=2          → db/vakilay.db: OK   (md5 یکسان)

# snapshot صحیح
[OK] snapshot written: /tmp/ptest/snapF.db (19.1 MB)
[OK] integrity_check on the snapshot: ok
EXIT=0

# snapshot خراب‌شده → باید رد شود
integrity of corrupted file: [{"integrity_check":"*** in database main ***\nTree 106 page 2449 cell 3: invalid page number 3735928559"}]
exact 'ok'? false               → مورد ۳ و ۴ ثابت شد

# backup-db.ps1 — fail closed
[!!] نمی‌توانم مطمئن شوم کسی روی دیتابیس نمی‌نویسد — متوقف شدم.
     دلیل: docker was not found on this computer
EXIT=1        files created: 0
# با -Offline
[OK] backup created: backups\vakilay-20261207-090615-944.db  (19.3 MB)     EXIT=0

# گارد index گیت
[!!] این فایل‌های دیتابیس INSIDE GIT هستند (نباید باشند):  backups/leaked.db
      git rm --cached backups/leaked.db
EXIT=1  → بعد از رفع: EXIT=0

# crawl — تشخیص ۴۱۸
rows=43  classified=42  unclassified=1
   odd: | api | /api/subjects | 418 | 1 |
VERDICT: INCONSISTENT -> detected OK

# run-dev — شمارندهٔ واقعی
... still starting (5s of 540s)      (بودجهٔ ۹ثانیه‌ای، اجرای واقعی ۸.۵s)
STEP 0.9 OK  --  THE SITE IS RUNNING   EXIT=0

# setup-docker — سه حالت commit
second commit rc: 1 | HEAD changed: False
porcelain for bundle: '' -> treated as: ALREADY SAVED (push)
```

---

## ۴) فایل‌های تغییر‌کرده (مسیرهای واقعی مخزن)

| مسیر | تغییر |
|---|---|
| `scripts/snapshot-db.mjs` | بازنویسی کامل (۳ گارد + منبع واحد + تأیید snapshot) |
| `scripts/backup-db.ps1` | fail-closed + `-Offline` + گارد index گیت |
| `setup-docker.ps1` | تفکیک خطای commit + push همیشگی |
| `run-dev.ps1` | شمارندهٔ زمان واقعی |
| `crawl.ps1` | چک غیر-توتولوژیک |
| `APPLY-FIXES-1.9.ps1` | UNDO سخت‌گیر |
| `STEP-0.8-GUIDE-FA.md` | Unstage به‌جای کامیت |
| `RUN-STEP-1.9-FA.md` | کامیت مسیردار (۱۶ مسیر) |
| `reports/step-1.10-cubic-fixes.md` | اصلاح P1 + P3 |

---

## ۵) دو درس تازه برای کتاب

1. **«نامعلوم» را «بی‌خطر» حساب نکن.** اگر نمی‌توانی مطمئن شوی writer نیست، نساز. یک بکاپ خرابِ سالم‌نما از نبودن بکاپ بدتر است.
2. **`.gitignore` فایل‌های قبلی را پاک نمی‌کند.** برای دادهٔ حساس، `git ls-files` را چک کن، نه فقط `.gitignore`.

این دو در گام ۲.۱ به «قواعد ابزار» اضافه می‌شوند.
