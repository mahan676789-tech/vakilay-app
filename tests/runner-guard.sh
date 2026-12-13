#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════
# runner-guard.sh — تست قالب مشترک پاسخ-همان-جا (گام ۱.۵ب)
# ═══════════════════════════════════════════════════════════
SRC="${1:-$(cd "$(dirname "$0")/.." && pwd)/src}"
R="$SRC/components/app/_runner"
export G_R_CSS="$R/runner.css"
export G_RLV="$SRC/components/app/rich-lesson-view.tsx"
export G_SRC="$SRC"
PASS=0; FAIL=0
ok(){ PASS=$((PASS+1)); echo "  ✅ $1"; }
no(){ FAIL=$((FAIL+1)); echo "  ❌ $1"; }
chk(){ if eval "$2" >/dev/null 2>&1; then ok "$1"; else no "$1"; fi; }

echo "═══ بخش ۱: فایل‌های لایهٔ مشترک ═══"
for f in types.ts adapters.ts AnswerRunner.tsx PanelMap.tsx ReportModal.tsx useRunnerState.ts index.ts runner.css; do
  chk "$f موجود است" "[ -f '$R/$f' ]"
done

echo ""
echo "═══ بخش ۲: تداخل CSS با درس‌نامه ═══"
# کلاس‌های ar-* نباید با cp-* تداخل داشته باشند
CHK=$(python3 - << 'PY'
import io,re,sys
try:
    import os
    r=io.open(os.environ['G_R_CSS'],encoding='utf-8').read()
    l=io.open(os.environ['G_RLV'],encoding='utf-8').read()
except: sys.exit(1)
s=l.find('const CHECKPOINT_CSS = `')
if s<0: sys.exit(1)
s=l.find('`',s)+1; e=l.find('`;',s)
cp=l[s:e]
# فقط انتخابگرهای واقعی (نه کامنت)
defsel=re.sub(r'/\*.*?\*/','',r,flags=re.S)
rc=set(re.findall(r'\.(ar-[a-z0-9-]+)',defsel))
cc=set(re.findall(r'\.(cp-[a-z0-9-]+)',cp))
bad=rc&cc
if bad:
    print('OVERLAP:'+','.join(sorted(bad))); sys.exit(1)
sys.exit(0)
PY
)
chk "کلاس‌های ar-* با cp-* تداخل ندارند" "[ \"\$CHK\" = '' ]"

# همهٔ قواعد ar-* زیر .ar-shell یا .ar-modal-wrap
UNSCOPED=$(python3 - << 'PY'
import io,re,sys,os
r=io.open(os.environ['G_R_CSS'],encoding='utf-8').read()
r=re.sub(r'/\*.*?\*/','',r,flags=re.S)
bad=[]
# تجزیهٔ عمق‌دار — split('}') با @keyframes (بلوک تو در تو) می‌شکند
blocks=[]
depth=0; buf=''
for ch in r:
    if ch=='{':
        if depth==0: blocks.append(buf.strip())
        depth+=1
    elif ch=='}':
        depth-=1
        if depth==0: buf=''
    elif depth==0:
        buf+=ch

for sel in blocks:
    if not sel: continue
    if sel.startswith('@'): continue
    # قاعدهٔ بی‌محصور؟
    first=sel.split(',')[0].strip()
    allowed = (first.startswith('.ar-shell') or first.startswith('.ar-modal') or
               first.startswith(':where(html.light) .ar-shell') or
               first.startswith(':where(html.light) .ar-modal') or
               first.startswith(':where(html.light) .ar-qtable-wrap') or
               # منبع واحد متغیرها — محصور در :where() تا نشت نکند
               first.startswith(':where(.ar-wrap') or
               first.startswith('.cp-body-shared') or
               # هدر نقطهٔ کنترلی فقط وقتی قالب مشترک رندر شده — :has محصورش می‌کند
               first.startswith('.cp-block:has(.ar-shell)') or
               # wrapper container query — والد .ar-shell، بی‌خطر
               first.startswith('.ar-wrap') or
               first.startswith('.ar-progbar') or
               first.startswith('.ar-qtable') or
               first.startswith('.ar-qrow') or
               first.startswith('.ar-qgrid') or
               first.startswith('.ar-qcell') or
               first.startswith('.ar-qleg') or
               first.startswith('@container') or
               first.startswith('@keyframes'))
    if not allowed:
        bad.append(first)
print(';'.join(bad[:5]))
sys.exit(1 if bad else 0)
PY
)
chk "همهٔ قواعد CSS محصورند (زیر .ar-shell/.ar-modal/.cp-body-shared)" "[ -z \"\$UNSCOPED\" ]"

echo ""
echo "═══ بخش ۳: CSS واقعاً بارگذاری می‌شود ═══"
chk "runner.css در layout.tsx import شده" "grep -q 'runner.css' '$SRC/app/layout.tsx'"

echo ""
echo "═══ بخش ۴: اتصال checkpoint-block ═══"
CP="$SRC/components/app/checkpoint-block.tsx"
chk "AnswerRunner ایمپورت شده" "grep -q 'AnswerRunner' '$CP'"
chk "checkpointToRunner ایمپورت شده" "grep -q 'checkpointToRunner' '$CP'"
chk "ReportModal ایمپورت شده" "grep -q 'ReportModal' '$CP'"
chk "نقشه در نقطهٔ کنترلی (باگ ۱)" "grep -q 'map={{' '$CP'"
chk "گزارش در نقطهٔ کنترلی (باگ ۲)" "grep -q 'showReport' '$CP'"
chk "بلوک قدیمی فقط برای categorize/match" "grep -q '!supportsShared' '$CP'"
chk "بلوک جدید فقط برای mcq/tf/fill" "grep -q 'supportsShared &&' '$CP'"
chk "submit دست‌نخورده (ansRaw.map)" "grep -q 'ansRaw.map' '$CP'"
chk "answerQ دست‌نخورده" "grep -q 'const answerQ = useCallback' '$CP'"

echo ""
echo "═══ بخش ۵: اتصال practice-player ═══"
PP="$SRC/components/app/practice-player.tsx"
chk "AnswerRunner ایمپورت شده" "grep -q 'AnswerRunner' '$PP'"
chk "practiceToRunner ایمپورت شده" "grep -q 'practiceToRunner' '$PP'"
chk "نقشه در تمرین" "grep -q 'map={{' '$PP'"
chk "گزارش در تمرین" "grep -q 'setShowReportModal' '$PP'"
chk "«سؤال بعدی» حذف شد" "! grep -q 'سوال بعدی' '$PP'"
chk "«مشاهده نتیجه» از پنل می‌آید" "grep -q 'مشاهدهٔ نتیجه' '$PP'"
chk "handleAnswer دست‌نخورده" "grep -q 'answerQuestion(q.id, choice, q.correctChoice)' '$PP'"

echo ""
echo "═══ بخش ۶: پالت تاییدشده ═══"
CSS="$R/runner.css"
chk "مرجانی #FF714D" "grep -q '#FF714D' '$CSS'"
chk "مرجانی روشن #FF9C7E" "grep -q '#FF9C7E' '$CSS'"
chk "پس‌زمینه #101014 (کنتراست نرم‌تر)" "grep -q '#101014' '$CSS'"
# کامنت‌ها را حذف کن — ذکر بنفش در توضیح مجاز است
CLEAN=$(python3 -c "import io,re;print(re.sub(r'/\*.*?\*/','',io.open('$CSS',encoding='utf-8').read(),flags=re.S))")
chk "بدون بنفش منسوخ B7A6F6 (در کد)" "! echo \"\$CLEAN\" | grep -qi 'B7A6F6'"
chk "بدون زرد (در کد)" "! echo \"\$CLEAN\" | grep -qi '#FFD700\|#F7E193\|--gold'"

echo ""
echo "═══ بخش ۷: باگ ۳ — خروج موقت ═══"
chk "خروج موقت در پنل نیست (گام ۱.۵د)" "! grep -q 'خروج موقت' '$R/AnswerRunner.tsx'"

echo ""
echo "═══ بخش ۸: لایه‌بندی رفرنس (layout-a) ═══"
chk "دو کادر: .ar-qcard" "grep -q 'ar-qcard' '$R/runner.css'"
chk "هم‌ارتفاع: align-items stretch" "grep -q 'align-items: stretch' '$R/runner.css'"
chk "دکمهٔ قبلی بدون فلش" "! grep -A3 'ar-nav-prev' '$R/AnswerRunner.tsx' | grep -q 'svg'"
FOOT_HAS_SVG=$(python3 -c "
import io
s = io.open('$R/AnswerRunner.tsx', encoding='utf-8').read()
i = s.find('ar-pfoot')
j = s.find('</footer>', i)
frag = s[i:j] if i >= 0 and j > i else 'NOTFOUND'
print('YES' if '<svg' in frag else 'NO')
")
chk "هیچ فلشی در نوار ناوبری نیست" "[ \"\$FOOT_HAS_SVG\" = 'NO' ]"
chk "بخش نشان‌شده‌ها حذف شد" "! grep -q 'ar-bmsec' '$R/AnswerRunner.tsx'"
chk "آیکون نشان فقط در هدر" "grep -q 'onBookmark' '$R/AnswerRunner.tsx'"

echo ""
echo "═══ بخش ۹: انیمیشن فنر سایت ═══"
chk "cubic-bezier(.34,1.56,.64,1)" "grep -q 'cubic-bezier(.34, 1.56, .64, 1)' '$R/runner.css'"
chk "hover translateY(-2px)" "grep -q 'translateY(-2px)' '$R/runner.css'"
chk "active scale(.96)" "grep -q 'scale(.96)' '$R/runner.css'"
chk "prefers-reduced-motion" "grep -q 'prefers-reduced-motion' '$R/runner.css'"


echo ""
echo "═══ بخش ۱۰: فونت مدام + سبز + فنر ═══"
chk "فونت مدام روی shell" "grep -q 'var(--font-modam' '$R/runner.css'"
chk "سبز پاسخ درست --ar-ok" "grep -q -- '--ar-ok:' '$R/runner.css'"
CARD_HEAD_COLOR=$(python3 -c "
import io
s = io.open('$R/runner.css', encoding='utf-8').read()
i = s.find('.ar-shell .ar-card-head {')
frag = s[i:i+400] if i >= 0 else ''
import re
m = re.search(r'color:\s*var\((--ar-[a-z-]+)\)', frag)
print(m.group(1) if m else 'NOTFOUND')
")
chk "«پاسخ صحیح» مرجانی ماند (نه سبز)" "[ \"\$CARD_HEAD_COLOR\" = '--ar-brand' ]"
chk "دور گزینهٔ درست سبز نیست" "bash "$(dirname "$0")/check-green.sh" opt-frame"
chk "گزینهٔ درست روشن شده (surf-3)" "bash "$(dirname "$0")/check-green.sh" opt-bg"
chk "مربع شمارهٔ درست سبز است" "bash "$(dirname "$0")/check-green.sh" num-green"
chk "خود عدد سیاه است (هگز)" "bash "$(dirname "$0")/check-green.sh" num-black"
chk "مربع شمارهٔ غلط قرمز است" "bash "$(dirname "$0")/check-green.sh" wrong-num"
chk "دور گزینهٔ غلط قرمز نیست" "bash "$(dirname "$0")/check-green.sh" wrong-frame"
chk "متن پاسخ سفید است (نه سبز)" "bash "$(dirname "$0")/check-green.sh" answer-text"
chk "keyframes فنری ar-card-in" "grep -q '@keyframes ar-card-in' '$R/runner.css'"
chk "keyframes ar-ok-pulse" "grep -q '@keyframes ar-ok-pulse' '$R/runner.css'"
chk "keyframes ar-cell-in" "grep -q '@keyframes ar-cell-in' '$R/runner.css'"
chk "keyframes ar-sheet-spring" "grep -q '@keyframes ar-sheet-spring' '$R/runner.css'"
chk "احترام به reduced-motion در فنرها" "grep -A12 'prefers-reduced-motion' '$R/runner.css' | grep -q 'ar-card'"

# ══════════ گام ۱.۵ج — قالب مشترک آزمون ══════════
echo ""
echo "── آزمون (۱.۵ج) ──"

EXAM="$SRC/components/app/exam-player.tsx"
ADP="$SRC/components/app/_runner/adapters.ts"

chk "آزمون از AnswerRunner استفاده می‌کند" "grep -q 'AnswerRunner' '$EXAM'"
chk "آزمون از examToRunner استفاده می‌کند" "grep -q 'examToRunner' '$EXAM'"
chk "examToRunner در adapters هست" "grep -q 'export function examToRunner' '$ADP'"

# پاسخ درست در آزمون نباید فاش شود
chk "آزمون revealCorrect: false دارد" "grep -q 'revealCorrect: false' '$EXAM'"
chk "آزمون correctMap نمی‌سازد" "! grep -q 'correctMap:' '$EXAM'"

# نقشه و نشان از runner می‌آید، نه پیاده‌سازی جدا
chk "نقشهٔ آزمون از runner می‌آید (map=)" "grep -q 'map={{' '$EXAM'"
chk "کاربرگ تکراری دسکتاپ حذف شد" "! grep -q 'کاربرگ پاسخ</h3>' '$EXAM'"
chk "گرید تکراری موبایل حذف شد" "! grep -q 'Mobile answer grid' '$EXAM'"

# منطق ثبت دست‌نخورده
chk "setAnswer دست‌نخورده است" "grep -q 'setAnswer(q.id, one)' '$EXAM'"
chk "toggleFlag دست‌نخورده است" "grep -q 'toggleFlag(q.id)' '$EXAM'"
chk "goToQuestion دست‌نخورده است" "grep -q 'goToQuestion(i)' '$EXAM'"

# ══════════ باگ دکمهٔ ناوبری (کشف ۲۰۲۶-۱۲-۰۹) ══════════
echo ""
echo "── دکمهٔ ناوبری (باگ .ar-btn) ──"

# AnswerRunner از <Button> shadcn استفاده می‌کند → کلاس .btn، نه .ar-btn
# پس استایل باید روی .ar-nav-next/.ar-nav-prev باشد، نه فقط .ar-btn-primary
chk "ar-nav-next پس‌زمینهٔ برند دارد" \
    "grep -A3 '^\.ar-shell \.ar-nav-next {' '$R/runner.css' | grep -q 'background: var(--ar-brand)'"
chk "ar-nav-prev پس‌زمینهٔ شفاف دارد" \
    "grep -A3 '^\.ar-shell \.ar-nav-prev {' '$R/runner.css' | grep -q 'background: transparent'"
chk "ar-nav-next حالت is-soft دارد" \
    "grep -q '\.ar-nav-next\.is-soft' '$R/runner.css'"
chk "AnswerRunner از Button shadcn استفاده می‌کند (نه ar-btn)" \
    "grep -q '<Button' '$SRC/components/app/_runner/AnswerRunner.tsx'"

# ══════════ بازبینی ۲۰۲۶-۱۲-۰۹ — ۳ باگ مالک ══════════
echo ""
echo "── پنل موبایل + جدول خوانا ──"

# ═══ پنل پاسخ موبایل — بازبینی سوم مالک ۲۰۲۶-۱۲-۰۹ ═══
# مالک: «چرا توی بی‌پاسخ پاسخ سؤال می‌بینیم؟»
# ریشه: به is-empty وصل بودم که در آزمون همیشه true است.
# رفع: مشتق از prop «answered» → کلاس .is-blank / .is-answered.

chk "پاسخ به وضعیت کاربر وصل است، نه is-empty" \
    "grep -q 'answered ? .is-answered. : .is-blank.' '$SRC/components/app/_runner/AnswerRunner.tsx'"
# ⚠️ کل .ar-panel را نمی‌شود پنهان کرد: pfoot داخل aside است (خط ۳۰۰ vs ۳۲۳)
chk "بی‌پاسخ: هر سه بخش پاسخ (هدر/نقشه/بدنه) غایب" \
    "grep -q 'is-blank .ar-phead' '$R/runner.css' && grep -q 'is-blank .ar-mapsec' '$R/runner.css' && grep -q 'is-blank .ar-pbody' '$R/runner.css'"
chk "پاسخ‌داده: پنل با فنر باز می‌شود" \
    "grep -q 'is-answered .ar-panel {' '$R/runner.css'"
chk "پاسخ‌داده: انیمیشن ar-reveal دارد" \
    "grep -A3 'is-answered .ar-panel {' '$R/runner.css' | grep -q 'ar-reveal'"
# ناوبری باید همیشه بماند — هرگز داخل is-blank نرود
# pfoot فقط border-top:0 می‌گیرد (مجاز) — ولی هرگز display:none (ممنوع)
chk "بی‌پاسخ: pfoot (ناوبری) پنهان نمی‌شود" \
    "[ \$(grep -A3 'is-blank .ar-pfoot' '$R/runner.css' | grep -c 'display: none') -eq 0 ]"
chk "پنل موبایل: انیمیشن ar-reveal وجود دارد" \
    "grep -q '@keyframes ar-reveal' '$R/runner.css'"
chk "پنل موبایل: پنل پاسخ‌داده انیمیشن می‌گیرد" \
    "grep -q 'is-answered .ar-panel' '$R/runner.css'"

chk "جدول: پس‌زمینهٔ عینی روی شبکه (نه شفاف)" \
    "grep -A20 '^\.ar-qgrid {' '$R/runner.css' | grep -q 'background: var(--ar-bg)'"
chk "جدول: سلول پس‌زمینهٔ عینی دارد" \
    "grep -A20 '^\.ar-qcell {' '$R/runner.css' | grep -q 'background: var(--ar-surf-2)'"
# min-height:44px روی grid item با aspect-ratio → همپوشانی ۱۸px هر ردیف
# باید خط فعال (نه کامنت) چک شود
chk "جدول: min-height فعال روی سلول نیست (باگ همپوشانی)" \
    "! grep -A22 '^\.ar-qcell {' '$R/runner.css' | grep -v '^\s*/\*' | grep -qE '^\s*min-height:'"

chk "متغیرها منبع واحد دارند (:where محصور، نه نشت سراسری)" \
    "grep -q '^:where(.ar-wrap, .ar-shell) {' '$R/runner.css'"
chk "هیچ :root سراسری در runner.css نیست (نشت ممنوع)" \
    "! grep -q '^:root {' '$R/runner.css'"
chk "بلوک تکراری متغیرهای مودال حذف شده" \
    "[ \$(grep -c '\.ar-wrap \.ar-qtable-wrap {' '$R/runner.css') -eq 0 ]"
chk "تم روشن مودال تعریف شده" \
    "grep -q 'html.light) .ar-qtable-wrap' '$R/runner.css'"
chk "کنتراست عدد سلول: --ar-fg استفاده شده" \
    "grep -A20 '^\.ar-qcell {' '$R/runner.css' | grep -q 'color: var(--ar-fg)'"

echo ""
echo "════════════════════════════════════"
if [ $FAIL -eq 0 ]; then
  echo "✅ همهٔ بررسی‌ها پاس — قالب مشترک سالم است"
  echo "   $PASS پاس · صفر خطا"
  exit 0
else
  echo "❌ $FAIL خطا از $((PASS+FAIL)) بررسی"
  exit 1
fi
