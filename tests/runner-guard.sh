#!/usr/bin/env bash
# ═══════════════════════════════════════════════════════════
# runner-guard.sh — تست قالب مشترک پاسخ-همان-جا (گام ۱.۵ب)
# ═══════════════════════════════════════════════════════════
SRC="${1:-$(cd "$(dirname "$0")/.." && pwd)/src}"
R="$SRC/components/app/_runner"
# Convert MSYS paths only on Git Bash/Windows; on Linux/macOS keep POSIX paths.
# cygpath is optional and never required by the Linux test suite.
python_path() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else printf '%s\n' "$1"; fi
}
export G_R_CSS="$(python_path "$R/runner.css")"
export G_RLV="$(python_path "$SRC/components/app/rich-lesson-view.tsx")"
export G_SRC="$(python_path "$SRC")"
export G_R_ANSWER="$(python_path "$R/AnswerRunner.tsx")"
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
    allowed = (first.startswith('.ar-shell') or first.startswith('.ar-modal') or first.startswith('.xk ') or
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
chk "قواعد CSS زیر wrapperهای اختصاصی runner محصورند" "[ -z \"\$UNSCOPED\" ]"

echo ""
echo "═══ بخش ۳: CSS واقعاً بارگذاری می‌شود ═══"
chk "runner.css در layout.tsx import شده" "grep -q 'runner.css' '$SRC/app/layout.tsx'"

echo ""
echo "═══ بخش ۴: checkpoint flow فعلی ═══"
CP="$SRC/components/app/checkpoint-block.tsx"
chk "سؤال‌های checkpoint نوع‌بندی شده‌اند" "grep -q 'export type CpQuestion =' '$CP'"
chk "پاسخ‌های ذخیره‌شده به MCQ برمی‌گردند" "grep -Fq 'initialPick={answers[qi]?.pick}' '$CP'"
chk "پاسخ checkpoint با callback ثبت می‌شود" "grep -q 'const answerQ = useCallback' '$CP'"
chk "submit صحت پاسخ‌ها را به API می‌فرستد" "grep -Fq 'answers: ansRaw.map(a => a.ok)' '$CP'"
chk "دسته‌بندی و تطبیق handler دارند" "grep -q 'function CatQ' '$CP' && grep -q 'function MatchQ' '$CP'"
chk "صحیح/غلط و جای خالی handler دارند" "grep -q 'function TfQ' '$CP' && grep -q 'function FillQ' '$CP'"
chk "submit فقط یک بار در لحظه اجرا می‌شود" "grep -Fq 'if (submittingRef.current) return' '$CP' && grep -Fq 'submittingRef.current = true' '$CP'"


echo ""
echo "═══ بخش ۵: تمرین در ExamFrame ═══"
PP="$SRC/components/app/practice-player.tsx"
chk "قاب مشترک ExamFrame استفاده می‌شود" "grep -q 'import { ExamFrame }' '$PP'"
chk "practiceToRunner ایمپورت شده" "grep -q 'practiceToRunner' '$PP'"
chk "سؤال جاری به runner تبدیل می‌شود" "grep -q 'practiceToRunner(q, currentIndex)' '$PP'"
chk "همهٔ سؤال‌ها برای نقشه تبدیل می‌شوند" "grep -Fq 'questions.map((qq, i) => practiceToRunner(qq, i))' '$PP'"
chk "گزارش سؤال modal را باز می‌کند" "grep -q 'onReport={() => setShowReportModal(true)}' '$PP'"
chk "نتیجه فقط پس از پاسخ‌ها قابل ثبت است" "grep -q 'allDone' '$PP'"
chk "گزینهٔ ۰مبنا به answerQuestion با ۱مبنا می‌رود" "grep -Fq 'answerQuestion(q.id, choice, q.correctChoice)' '$PP' && grep -Fq 'handleAnswer(zeroBased + 1)' '$PP'"

echo ""
echo "═══ بخش ۶: پالت تاییدشده ═══"
CSS="$(python_path "$R/runner.css")"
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
import io, os
s = io.open(os.environ['G_R_ANSWER'], encoding='utf-8').read()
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
s = io.open('$CSS', encoding='utf-8').read()
i = s.find('.ar-shell .ar-card-head {')
frag = s[i:i+400] if i >= 0 else ''
import re
m = re.search(r'color:\s*var\((--ar-[a-z-]+)\)', frag)
print(m.group(1) if m else 'NOTFOUND')
")
chk "«پاسخ صحیح» مرجانی ماند (نه سبز)" "[ \"\$CARD_HEAD_COLOR\" = '--ar-brand' ]"
GREEN_CSS=$(python3 - "$CSS" <<'PY'
import io, re, sys
css = re.sub(r'/\*.*?\*/', '', io.open(sys.argv[1], encoding='utf-8').read(), flags=re.S)
def rule(selector):
    m = re.search(re.escape(selector) + r'\s*\{([^}]*)\}', css)
    return m.group(1) if m else ''
correct = rule('.ar-shell .ar-opt.is-correct')
correct_num = rule('.ar-shell .ar-opt.is-correct .ar-num')
wrong = rule('.ar-shell .ar-opt.is-wrong')
wrong_num = rule('.ar-shell .ar-opt.is-wrong .ar-num')
answer = ' '.join((correct, wrong))
checks = [
    'yes' if 'border-color: var(--ar-line-3)' in correct and 'border-color: var(--ar-ok)' not in correct else 'no',
    'yes' if 'background: var(--ar-surf-3)' in correct else 'no',
    'yes' if 'background: var(--ar-ok)' in correct_num and 'border-color: var(--ar-ok)' in correct_num else 'no',
    'yes' if 'color: #0A1512' in correct_num else 'no',
    'yes' if 'background: var(--ar-bad)' in wrong_num else 'no',
    'yes' if 'border-color: var(--ar-line-3)' in wrong and 'border-color: var(--ar-bad)' not in wrong else 'no',
    'yes' if 'color: var(--ar-fg)' in answer else 'no',
]
print(' '.join(checks))
PY
)
read -r OPT_FRAME OPT_BG NUM_GREEN NUM_BLACK WRONG_NUM WRONG_FRAME ANSWER_TEXT <<< "$GREEN_CSS"
chk "دور گزینهٔ درست سبز نیست" "[ \"\$OPT_FRAME\" = 'yes' ]"
chk "گزینهٔ درست روشن شده (surf-3)" "[ \"\$OPT_BG\" = 'yes' ]"
chk "مربع شمارهٔ درست سبز است" "[ \"\$NUM_GREEN\" = 'yes' ]"
chk "خود عدد تیره است" "[ \"\$NUM_BLACK\" = 'yes' ]"
chk "مربع شمارهٔ غلط قرمز است" "[ \"\$WRONG_NUM\" = 'yes' ]"
chk "دور گزینهٔ غلط قرمز نیست" "[ \"\$WRONG_FRAME\" = 'yes' ]"
chk "متن پاسخ رنگ پیش‌زمینه دارد" "[ \"\$ANSWER_TEXT\" = 'yes' ]"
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

chk "آزمون از قاب ExamFrame استفاده می‌کند" "grep -q 'import { ExamFrame }' '$EXAM'"
chk "سؤال‌های آزمون از آداپتر تبدیل می‌شوند" "grep -q 'import { examToRunner }' '$EXAM' && grep -q 'questions.map(examToRunner)' '$EXAM'"
chk "examToRunner در adapters هست" "grep -q 'export function examToRunner' '$ADP'"

# حالت آزمون جواب درست را تا ارسال نهایی آشکار نمی‌کند.
chk "ExamFrame فقط در تمرین جواب را آشکار می‌کند" "grep -Fq \"mode === 'practice' && answered\" '$SRC/components/app/_runner/ExamFrame.tsx'"
chk "پاسخ آزمون در پاسخ create ارسال نمی‌شود" "! grep -Fq 'correctChoice: q.correctChoice' '$SRC/app/api/exam/create/route.ts' && ! grep -Fq 'explanation: q.explanation' '$SRC/app/api/exam/create/route.ts'"
chk "آزمون correctMap نمی‌سازد" "! grep -q 'correctMap:' '$EXAM'"

# نقشه از وضعیت ایندکس‌محور ExamFrame می‌آید.
chk "نقشهٔ آزمون از runner state می‌آید" "grep -q 'answers={answersByIndex}' '$EXAM' && grep -q 'onJump={goToQuestion}' '$EXAM'"
chk "کاربرگ تکراری دسکتاپ حذف شده" "! grep -q 'کاربرگ پاسخ</h3>' '$EXAM'"
chk "گرید تکراری موبایل حذف شده" "! grep -q 'Mobile answer grid' '$EXAM'"

# callbackها وضعیت store را با مبنای صحیح به‌روز می‌کنند.
chk "انتخاب آزمون ۰مبنا را به setAnswer یک‌مبنا می‌کند" "grep -Fq 'setAnswer(q.id, zeroBased + 1)' '$EXAM'"
chk "نشان آزمون به store وصل است" "grep -Fq 'toggleFlag(q.id)' '$EXAM'"
chk "پرش نقشه به goToQuestion وصل است" "grep -q 'onJump={goToQuestion}' '$EXAM'"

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
