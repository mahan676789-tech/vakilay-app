#!/usr/bin/env bash
# verify-seed.sh — صحت‌سنجی گام ۰.۶ (بدون نیاز به Docker)
set -u
ok=0; fail=0
chk(){ if eval "$2"; then echo "  ✅ $1"; ok=$((ok+1)); else echo "  ❌ $1"; fail=$((fail+1)); fi; }

echo "═══ صحت‌سنجی پروژهٔ تمیز (Seed) ═══"

# 1) سورس
SRC_COUNT=$(find src -type f \( -name '*.tsx' -o -name '*.ts' \) | wc -l)
chk "src: $SRC_COUNT فایل TS/TSX (انتظار ≥۳۴۳)" '[ "$SRC_COUNT" -ge 343 ]'

# 2) prisma
MODELS=$(grep -c '^model ' prisma/schema.prisma 2>/dev/null || echo 0)
chk "prisma: $MODELS مدل (انتظار ۵۵)" '[ "$MODELS" -eq 55 ]'

# 3) دیتابیس
if [ -f db/vakilay.db ]; then
  DBSZ=$(stat -c%s db/vakilay.db)
  chk "db/vakilay.db موجود ($(( DBSZ / 1024 / 1024 ))MB)" '[ "$DBSZ" -gt 1000000 ]'
  TABLES=$(python3 -c "import sqlite3;c=sqlite3.connect('db/vakilay.db');print(c.execute(\"select count(*) from sqlite_master where type='table' and name not like 'sqlite_%'\").fetchone()[0])" 2>/dev/null || echo 0)
  chk "db: $TABLES جدول (انتظار ≥۶۵)" '[ "$TABLES" -ge 65 ]'
else
  chk "db/vakilay.db موجود" 'false'
fi

# 4) دارایی‌ها
LESSONS=$(ls public/vakilay-lessons/*.html 2>/dev/null | wc -l)
chk "public/vakilay-lessons: $LESSONS فایل HTML (انتظار ≥۱۶)" '[ "$LESSONS" -ge 16 ]'
FONTS=$(find public/fonts -name '*.woff2' 2>/dev/null | wc -l)
chk "public/fonts: $FONTS فونت woff2 (انتظار ≥۶)" '[ "$FONTS" -ge 6 ]'

# 5) فایل‌های کانفیگ
for f in package.json tsconfig.json next.config.ts postcss.config.mjs .gitignore .env.example; do
  chk "$f موجود" "[ -f $f ]"
done

# 6) ⚠️ مهم: هیچ فایل پچ v167 نباید در public باشد
PATCHES=$(ls public/vk-*.js public/vakilay-card-motion-*.css public/vakilay-edge-*.js public/vakilay-reference-*.css public/vakilay-fix-v166.css public/vakilay-light-fix-v166.js public/vakilay-palette-v1.css public/vakilay-polish-*.css public/vakilay-premium-*.css public/vakilay-ui-refine-*.{css,js} public/vakilay-headings-v1.css public/vk-smooth.* public/vk-a11y.js 2>/dev/null | wc -l)
chk "هیچ فایل پچ v167 در public نیست (یافت شد: $PATCHES)" '[ "$PATCHES" -eq 0 ]'

NO_ROOT=$(ls vk-*.js vakilo-*.js vakilay-*.js 2>/dev/null | wc -l)
chk "هیچ فایل bridge/overlay در روت نیست (یافت شد: $NO_ROOT)" '[ "$NO_ROOT" -eq 0 ]'

# 7) reference جدا و ایگنور
REF=$(ls reference/v167-patches/ 2>/dev/null | wc -l)
chk "reference/v167-patches: $REF فایل مرجع (انتظار ۳۹)" '[ "$REF" -eq 39 ]'
chk "reference در .gitignore هست" 'grep -q "^/reference/" .gitignore'

echo "════════════════════════════════"
echo "نتیجه: $ok موفق / $fail ناموفق"
[ "$fail" -eq 0 ] && echo "✅ سالم — آمادهٔ گام ۰.۷ (git init)" || echo "❌ مشکل دارد"
exit "$fail"
