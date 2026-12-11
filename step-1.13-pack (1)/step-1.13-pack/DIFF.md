# گام ۱.۱۳ — چه چیزی عوض شد

## ۱۱ فایل، ۳۹ خط افزوده، ۳۴ خط حذف‌شده

| فایل | + | − | چه چیزی |
|---|---|---|---|
| `practice-player.tsx` | ۱۴ | ۵ | دکمهٔ «قبلی» + حذف برچسب + `prevQuestion` از store |
| `checkpoint-block.tsx` | ۱۰ | ۰ | دکمهٔ «قبلی» (state محلی) |
| `rich-lesson-view.tsx` | ۹ | ۰ | CSS کلاس `.cp-prev` |
| `exam-player.tsx` | ۱ | ۲ | حذف برچسب |
| `bookmarks-view.tsx` | ۱ | ۴ | حذف برچسب |
| `my-questions-view.tsx` | ۱ | ۲ | حذف برچسب |
| `quiz-view.tsx` | ۱ | ۷ | حذف برچسب + رفع تگ ناقص |
| `quiz-result-view.tsx` | ۱ | ۶ | حذف برچسب |
| `review-view.tsx` | ۱ | ۴ | حذف برچسب |
| `battle-view.tsx` | ۰ | ۳ | حذف بلوک شرطی |
| `legal-library-view.tsx` | ۰ | ۱ | حذف span |

---

## تغییر اصلی ۱ — دکمهٔ «سؤال قبلی» در تمرین

```diff
-    nextQuestion, finishSession, reset,
+    nextQuestion, prevQuestion, finishSession, reset,
```

```diff
+                  {/* Previous button — v2.24 (step 1.13) */}
+                  <Button
+                    variant="outline"
+                    onClick={prevQuestion}
+                    disabled={currentIndex === 0}
+                    aria-label="سؤال قبلی"
+                    className="w-full mt-4 h-12 border-2 border-border glass-card
+                               hover:border-[var(--gold)]/40 font-bold btn-press
+                               disabled:opacity-40"
+                  >
+                    <ChevronLeft className="w-5 h-5 mr-1 rotate-180" />
+                    سؤال قبلی
+                  </Button>
+
```
> `prevQuestion` **از قبل در `src/store/practice.ts` بود** — فقط import نشده بود. نیازی به تغییر store نبود.

---

## تغییر اصلی ۲ — دکمهٔ «سؤال قبلی» در نقطهٔ کنترلی

```diff
+              {/* دکمهٔ قبلی — v2.24 (گام ۱.۱۳): ناوبری واقعی، نه اسکرول */}
+              {qi > 0 && (
+                <button type="button" className="cp-prev mt-4" onClick={() => {
+                  holdSteady();
+                  setQi(qi - 1);
+                }} disabled={submitting}>
+                  <ArrowLeft className="w-4 h-4 rotate-180" />
+                  سؤال قبلی
+                </button>
+              )}
```

**چرا `setQi` نه `prevQuestion`؟** چون نقطهٔ کنترلی از store استفاده نمی‌کند — state محلی `useState(0)` دارد.

**چرا امن است؟** بازگشت به سؤال قبلی پاسخ‌ها را پاک نمی‌کند:
```ts
// line 429 checkpoint-block.tsx
if (a.length > qi) return a;  // پاسخ این سؤال قبلاً ثبت شده — نادیده
```

---

## تغییر اصلی ۳ — استایل `.cp-prev`

در `rich-lesson-view.tsx` (جایی که کل CSS نقطهٔ کنترلی هست):

```css
.cp-prev{
  display:flex;align-items:center;justify-content:center;gap:8px;
  width:100%;padding:12px;border-radius:14px;
  font-size:.9rem;font-weight:800;cursor:pointer;transition:all .18s;
  background:transparent;color:var(--fg2,#C9C9D1);
  border:2px solid var(--line,rgba(255,255,255,.10));
}
.cp-prev:hover:not(:disabled){border-color:var(--goldline,rgba(183,166,246,.4));
  color:var(--gold2,#DACEFC);transform:translateY(-1px)}
.cp-prev:disabled{opacity:.4;cursor:default;transform:none}
```

---

## تغییر ۴ — حذف برچسب دشواری (۸ فایل)

الگو در همه یکی است:
```diff
-                <Badge variant="secondary" className={`text-[10px] ${DIFFICULTY_LABELS[q.difficulty]?.class || ''}`}>
-                  {DIFFICULTY_LABELS[q.difficulty]?.label || q.difficulty}
-                </Badge>
```
و اگر `DIFFICULTY_LABELS` دیگر استفاده نمی‌شد، از import هم برداشته شد.

---

## 🐞 باگی که در حین کار پیدا و رفع شد

در `quiz-view.tsx`، حذف اولیه تگ `<Badge` را نیمه‌کاره رها کرد:
```diff
-                <Badge
-                  variant="secondary"
-                  className={`text-[10px] ${DIFFICULTY_LABELS[q.difficulty]?.class || ''}`}
-                >
-                  {DIFFICULTY_LABELS[q.difficulty]?.label || q.difficulty}
                 {isExam && q.subjectTitle && (
```
تگ باز بدون بستن → `'...' expected` و `Identifier expected` → بیلد می‌شکست.
**پیدا شد با پارس TypeScript قبل از تحویل.** رفع شد.

---

## ✅ چه چیزی **دست نخورد**

| مورد | چرا |
|---|---|
| `prisma/schema.prisma` | ستون `difficulty` لازم است |
| `api/analytics/route.ts` | `difficultyStats` برای نمودار |
| `analytics-view.tsx` | نمودار «دقت بر اساس درجه سختی» می‌ماند |
| `api/bookmarks/route.ts` + `api/past-exams/route.ts` | فیلد در پاسخ API |
| `builder-view.tsx` | ورودی import — مالک محتوا دشواری را وارد می‌کند |
| `lib/icons.tsx` | تعریف `DIFFICULTY_LABELS` می‌ماند (ارزان، شاید بعداً لازم) |
| `src/store/practice.ts` | `prevQuestion` از قبل بود — صفر تغییر |

---

## ⚠️ آنچه در سندباکس **نتوانستم** تست کنم

| مورد | وضعیت |
|---|---|
| پارس TypeScript همهٔ ۳۴۳ فایل | ✅ **صفر خطای پارس** |
| بررسی importهای بی‌استفاده در ۱۱ فایل | ✅ صفر |
| بررسی تگ‌های JSX نامتوازن | ✅ صفر |
| `next build` کامل | ❌ **حافظه کافی نبود** (سندباکس ۲GB RAM) |
| `tsc --noEmit` کامل | ❌ کندی محیط (۶۰ ثانیه بدون CPU) |
| دیدن صفحه با چشم | ❌ فقط مالک می‌بیند (قانون تقسیم کار) |

**پس آخرین قدم مالک است:** `npm run build` بزند. اگر سبز شد، کامیت کند.
