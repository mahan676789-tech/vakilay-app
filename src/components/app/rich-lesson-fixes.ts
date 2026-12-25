/**
 * RL_FIX_CSS — لایه‌ی ترمیم v9 درسنامه‌ها (بعد از CSS خود درسنامه تزریق می‌شود)
 *
 * هدف: رفع ۱۱ مشکل گزارش‌شده کاربر بدون دست‌زدن به محتوای دیتابیس:
 *  ۱) حذف کامل قرمز/سبز خام از درسنامه → پالت سرمه‌ای/سبز/فولادی وکیلای (v22)
 *  ۲) باگ فلش‌کارت سه‌بعدی: hover روی flip غلبه می‌کرد (دسکتاپ و استیک hover موبایل)
 *  ۳) هم‌خانواده‌کردن ظاهر آزمون درسنامه با آزمون خود سایت
 *  ۴) شکل‌های SVG در لایت‌مود: متن‌های روشن → جوهر تیره، پنل‌های سرمه‌ای → پنل روشن
 *  ۵) حذف دکمه شناور «بازگشت به بالا»
 *  ۶) پالیش مایندمپ (فلش‌های کم‌سروصدا + سایه نود)
 *  ۷) کیفیت رندر فونت (text-rendering:auto)
 *  ۸) استایل دکمه/فیلتر «نشان کردن» فلش‌کارت‌ها و سوالات
 */
export const RL_FIX_CSS = `
/* ===== ۰) کیفیت رندر متن ===== */
.rl-root{text-rendering:auto}

/* ===== ۱) بدون قرمز/سبز خام — بازنگری متغیرها (درست=سبز برند، نادرست=فولادی خنثی) ===== */
:where(html.dark) .rl-root{
  --green:#E86747; --greensoft:rgba(232,103,71,.13);
  --red:#8B8B93; --redsoft:rgba(138,147,168,.13);
  --rl-ok-ink:var(--gold2); --rl-no-ink:var(--ink3);
}
:where(html.light) .rl-root{
  --green:#C14E33; --greensoft:rgba(193,78,51,.11);
  --red:#55555C; --redsoft:rgba(90,100,120,.10);
  --rl-ok-ink:#C14E33; --rl-no-ink:#55555C;
}
/* کال‌اوت هشدار → طلایی؛ کال‌اوت مثبت → فولادی اطلاعاتی */
.rl-root .co-warn{background:var(--ambersoft);border-color:var(--goldline)}
.rl-root .co-warn .ct{color:var(--gold2)}
:where(html.light) .rl-root .co-warn .ct{color:#C14E33}
.rl-root .co-green{background:var(--bluesoft);border-color:rgba(93,115,158,.28)}
.rl-root .co-green .ct{color:var(--blue)}
:where(html.light) .rl-root .co-green .ct{color:#55555C}
/* چیپ شماره گزینه‌ها */
.rl-root .opt.ok .ob{background:var(--gold);border-color:var(--gold);color:#141416}
.rl-root .opt.no .ob{background:var(--red);border-color:var(--red);color:#141416}
:where(html.light) .rl-root .opt.no .ob{color:#FAF8F3}
/* حاشیه verdictها */
.rl-root .verdict.v-ok{border-color:var(--goldline)}
.rl-root .verdict.v-no{border-color:rgba(138,147,168,.4)}
/* استایل‌های inline قرمز داخل HTML درسنامه → خانواده طلایی */
.rl-root [style*="F87171"],.rl-root [style*="f87171"],.rl-root [style*="248,113,113"]{
  background:var(--goldsoft)!important;border-color:var(--goldline)!important;color:var(--gold)!important;
}
/* شکل‌های SVG: قرمز/سبز → طلایی (هر دو تم) */
.rl-root svg [fill="#F87171"]{fill:var(--gold)}
.rl-root svg [stroke="#F87171"]{stroke:var(--gold)}
.rl-root svg [fill="#FFB4B4"]{fill:var(--gold2)}
.rl-root svg [stroke^="rgba(248,113,113,"]{stroke:var(--goldline)}
.rl-root svg [fill^="rgba(248,113,113,"]{fill:var(--goldsoft)}
.rl-root svg [fill="#8FF0C8"]{fill:var(--green)}
.rl-root svg [stroke="#8FF0C8"]{stroke:var(--green)}
/* طلایی‌های محتوای درسنامه → خانوادهٔ سبز پالت v22 (دارک؛ لایت پایین‌تر بازنویسی می‌کند) */
.rl-root svg [fill="#D9C77A"]{fill:var(--green)}
.rl-root svg [fill="#B8A15E"]{fill:#E86747}
.rl-root svg text[fill="#F0D875"]{fill:var(--green-light)}
.rl-root svg text[fill="#FFD98A"]{fill:var(--green-light)}

/* ===== ۲) فلش‌کارت سه‌بعدی — hover هیچ‌وقت flip را نمی‌شکند =====
 * باگ: قانون قدیمی «.fcwrap:hover .fcard» با specificity بالاتر از «.fcard.flip»
 * باعث می‌شد هنگام کلیک با ماوس (که همیشه hover فعال دارد) کارت نچرخد؛
 * در موبایل هم Chrome بعد از tap وضعیت hover را نگه می‌دارد → همان باگ. */
.rl-root .fcwrap{position:relative}
.rl-root .fcwrap:hover .fcard{transform:none}
.rl-root .fcwrap:hover .fcard.flip{transform:rotateY(180deg)}
.rl-root .fcwrap:hover .fcard:not(.flip){transform:translateY(-4px)}
.rl-root .fcard{touch-action:manipulation;-webkit-tap-highlight-color:transparent}

/* ===== ۳) آزمون درسنامه — هم‌خانواده با آزمون خود سایت ===== */
.rl-root .opts{gap:10px}
.rl-root .opt{border-radius:14px;padding:12px 14px;border-width:1.5px}
.rl-root .opt:hover{transform:none}
.rl-root .opt .ob{border-radius:999px;width:27px;height:27px}
.rl-root .q{position:relative}

/* ===== ۴) دکمه شناور «بازگشت به بالا» → حذف ===== */
.rl-root #toTop{display:none!important}

/* ===== ۵) شکل‌های SVG در لایت‌مود — بازنگری دو-تمه =====
 * متن‌های روشن (طراحی‌شده برای زمینه سرمه‌ای) → جوهر تیره؛
 * پنل‌های سرمه‌ای → پنل‌های روشن کرم/سفید؛
 * اورلی‌های سفید ظریف → اورلی سرمه‌ای ظریف. */
:where(html.light) .rl-root svg [fill="#F4F4F5"]{fill:#232327}
:where(html.light) .rl-root svg [fill="#F0F0F2"]{fill:#2B2B31}
:where(html.light) .rl-root svg [fill="#D4D4D8"]{fill:#46464E}
:where(html.light) .rl-root svg [fill="#C9C9D1"]{fill:#46464E}
:where(html.light) .rl-root svg [fill="#9A9AA2"]{fill:#55555C}
:where(html.light) .rl-root svg [fill="#8B8B93"]{fill:#78787F}
:where(html.light) .rl-root svg [fill="#A3A3AB"]{fill:#52525B}
:where(html.light) .rl-root svg [fill="#F08050"]{fill:#55555C}
:where(html.light) .rl-root svg [fill="#FCD0BD"]{fill:#A8735C}
:where(html.light) .rl-root svg [fill="#CDBDFC"]{fill:#A8735C}
:where(html.light) .rl-root svg [fill="#D9C77A"]{fill:#C14E33}
:where(html.light) .rl-root svg [fill="#B8A15E"]{fill:#C14E33}
:where(html.light) .rl-root svg text[fill="#F0D875"]{fill:#C14E33}
:where(html.light) .rl-root svg text[fill="#FFD98A"]{fill:#C14E33}
:where(html.light) .rl-root svg [fill="#78787F"]{fill:#55555C}
:where(html.light) .rl-root svg [fill="#6B6B75"]{fill:#55555C}
:where(html.light) .rl-root svg rect[fill="#151314"]{fill:#FFFFFF}
:where(html.light) .rl-root svg rect[fill="#1D1D21"]{fill:#FFFFFF}
:where(html.light) .rl-root svg rect[fill="#17171A"]{fill:#FFFFFF}
:where(html.light) .rl-root svg rect[fill="#111113"]{fill:#F4F4F5;stroke:rgba(193,78,51,.40)}
:where(html.light) .rl-root svg rect[fill="#141417"]{fill:#F4F4F5;stroke:rgba(193,78,51,.32)}
:where(html.light) .rl-root svg rect[fill="#191920"]{fill:#EFEFF1}
:where(html.light) .rl-root svg rect[fill="#131316"]{fill:#F4F4F5}
:where(html.light) .rl-root svg rect[fill="#2A2A30"]{fill:#EFEFF1}
:where(html.light) .rl-root svg rect[fill="#141416"]{fill:#FFFFFF}
:where(html.light) .rl-root svg [fill^="rgba(255,255,255,"]{fill:rgba(24, 24, 27,.85)}
:where(html.light) .rl-root svg [stroke^="rgba(255, 255, 255,"]{stroke:rgba(24, 24, 27,.20)}
:where(html.light) .rl-root svg [stroke^="rgba(255,255,255,"]{stroke:rgba(24, 24, 27,.22)}
:where(html.light) .rl-root svg [stroke="#F4F4F5"]{stroke:#33333A}
:where(html.light) .rl-root svg [stroke="#78787F"]{stroke:#78787F}

/* ===== ۶) پالیش مایندمپ ===== */
.rl-root #mmSvg .mm-arrow{stroke-width:1.7;opacity:.55}
.rl-root #mmSvg .mm-node{filter:drop-shadow(0 4px 10px rgba(0,0,0,.16))}
:where(html.light) .rl-root #mmSvg .mm-node{filter:drop-shadow(0 3px 8px rgba(24, 24, 27,.10))}
.rl-root .mm-caption{border:1px solid var(--line);border-radius:var(--r-sm);background:var(--card)}
.rl-root #mmSvg .mm-branch{outline:none}

/* ===== ۷) نشان کردن (Bookmark) — فلش‌کارت و سوال ===== */
.rl-bm{
  position:absolute;top:10px;inset-inline-end:10px;width:30px;height:30px;
  border-radius:999px;display:grid;place-items:center;z-index:6;cursor:pointer;
  background:var(--card2);border:1px solid var(--line2);color:var(--ink3);
  opacity:.8;transition:all .25s cubic-bezier(.34,1.56,.64,1);padding:0;
}
.rl-bm:hover{color:var(--gold2);border-color:var(--goldline);opacity:1;transform:scale(1.1)}
.rl-bm.on{color:var(--gold2);border-color:var(--goldline);background:var(--goldsoft);opacity:1}
.rl-bm.on svg{fill:currentColor}
.rl-bm svg{width:15px;height:15px;pointer-events:none}
:where(html.light) .rl-bm.on{color:#C14E33}
.rl-root .q.bm-on{border-color:var(--goldline)}
.rl-bm-filter{
  display:inline-flex;align-items:center;gap:6px;cursor:pointer;
  background:var(--card2);border:1px solid var(--line2);color:var(--ink2);
  border-radius:999px;padding:5px 13px;font:inherit;font-size:.78rem;font-weight:700;
  transition:all .25s;vertical-align:middle;
}
.rl-bm-filter:hover{border-color:var(--goldline);color:var(--gold2)}
.rl-bm-filter.on{background:var(--goldsoft);border-color:var(--goldline);color:var(--gold2)}
:where(html.light) .rl-bm-filter.on{color:#C14E33}
.rl-bm-filter svg{width:13px;height:13px}
.rl-bm-filter .n{font-size:.7rem;opacity:.75;font-variant-numeric:tabular-nums}
section.bm-only .q:not(.bm-on){display:none}
section.bm-only .fcwrap:not(.bm-on){display:none}
.rl-bm-hint{font-size:.75rem;color:var(--ink3);background:var(--card2);border:1px dashed var(--line2);border-radius:10px;padding:4px 12px;display:inline-flex;align-items:center}

/* ===== ۸) v10 — کپشن مایندمپ فقط بعد از انتخاب شاخه + مواد قانونی جمع‌شده ===== */
.rl-root .mm-caption{display:none!important}
.rl-root .mm-caption.show{display:flex!important}
/* مواد قانونی (v10.2: کل درسنامه) — فقط لاباکسِ دارای سربرگ (lb-collapsible توسط موتور اضافه می‌شود) جمع می‌شود؛
   ماده‌های داخل بدنه‌ی آکاردئون (بدون lb-h) نباید خالی شوند */
.rl-root .lawbox.lb-collapsible .lb-b{display:none}
.rl-root .lawbox.lb-collapsible.open .lb-b{display:block}
.rl-root .lawbox .lb-h{cursor:pointer;user-select:none;-webkit-user-select:none;transition:background .2s}
.rl-root .lawbox .lb-h:hover{background:rgba(232,103,71,.09)}
.rl-root .lawbox .lb-chev{width:20px;height:20px;flex-shrink:0;color:var(--ink3);margin-inline-start:auto;transition:transform .25s ease}
:where(html.light) .rl-root .lawbox .lb-chev{color:#71717A}
.rl-root .lawbox.open .lb-h .lb-chev{transform:rotate(180deg);color:var(--gold2)}
.rl-root .lawbox.open .lb-h{border-bottom-color:var(--goldline)}
:where(html.dark) .rl-root .lawbox .lb-h:hover{background:rgba(232,103,71,.07)}
/* ===== ۹) v10.2 — عناصر تعاملی فصل ۸ (fx-player / fx-btns / clGame / fx-steps) — در منبع بدون استایل ===== */
/* پلیر مراحل: دکمه‌ها + نقاط + کپشن */
.rl-root .fx-controls{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem}
.rl-root .fx-btn{appearance:none;border:1px solid var(--goldline);background:transparent;color:var(--ink2);border-radius:999px;padding:.42rem .95rem;font:inherit;font-size:.8rem;cursor:pointer;transition:background .18s,color .18s,border-color .18s}
.rl-root .fx-btn:hover{background:var(--goldsoft);color:var(--gold2)}
.rl-root .fx-btn.on{background:var(--grad-gold,var(--gold));color:#231A02;font-weight:700;border-color:transparent}
:where(html.light) .rl-root .fx-btn.on{color:#1F1602}
.rl-root .fx-dots2{display:inline-flex;gap:.3rem;margin-inline-start:.35rem}
.rl-root .fx-dots2 i{width:.42rem;height:.42rem;border-radius:50%;background:var(--ink3);opacity:.4;transition:all .2s}
.rl-root .fx-dots2 i.on{background:var(--gold2);opacity:1}
.rl-root .fx-cap{margin-top:.8rem;padding:.75rem .95rem;border:1px solid var(--goldline);border-radius:12px;background:var(--card2);font-size:.82rem;line-height:2;color:var(--ink2)}
.rl-root .fx-cap b{color:var(--gold2)}
/* کلیدهای حالت شکل (fx-mode) — ظاهر مشترک با fx-btn */
.rl-root .fx-btns{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.6rem}
/* بازی دسته‌بندی */
.rl-root .cl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.55rem;margin-top:.35rem}
.rl-root .cl-card{appearance:none;text-align:start;border:1px solid var(--line);background:var(--card2);color:var(--ink);border-radius:12px;padding:.7rem .85rem;font:inherit;font-size:.82rem;line-height:1.9;cursor:pointer;transition:border-color .18s,background .18s,opacity .18s,transform .18s}
.rl-root .cl-card:hover{border-color:var(--goldline);transform:translateY(-1px)}
.rl-root .cl-card.sel{border-color:var(--gold2);background:var(--goldsoft);box-shadow:0 0 0 2px var(--goldsoft)}
.rl-root .cl-card.ok{border-color:var(--gold2);background:var(--goldsoft);color:var(--gold2);font-weight:600}
.rl-root .cl-card.no{border-color:var(--line2);background:transparent;color:var(--ink3);opacity:.78}
.rl-root .cl-card.dis{cursor:default}
.rl-root .cl-card.dis:hover{transform:none;border-color:var(--line)}
/* نوار امتیاز + شروع دوباره */
.rl-root .cl-score{display:flex;align-items:center;justify-content:space-between;gap:.7rem;margin-top:.8rem;padding-top:.75rem;border-top:1px dashed var(--goldline);font-size:.8rem;color:var(--ink3);line-height:1.9}
.rl-root .cl-reset{appearance:none;border:1px solid var(--goldline);background:transparent;color:var(--gold2);border-radius:999px;padding:.32rem .85rem;font:inherit;font-size:.75rem;cursor:pointer;transition:background .18s;flex-shrink:0}
.rl-root .cl-reset:hover{background:var(--goldsoft)}
@media(max-width:640px){.rl-root .cl-grid{grid-template-columns:1fr}}
/* انیمیشن خودکار گام‌ها */
.rl-root .fx-steps .stp{opacity:.25;transform:translateY(6px);transition:opacity .5s ease,transform .5s ease}
.rl-root .fx-steps .stp.on{opacity:1;transform:none}

/* ============================================================
   v11 — تایپوگرافی فارسی، کارایی رندر و انیمیشن اسکرول‌محور
   (بر پایهٔ سند راهنمای کیفیت وکیلای)
   ============================================================ */

/* ─── ارتفاع خط بدنهٔ فارسی ۲٫۰ — فارسی با اعراب و حروف چسبان فضای بیشتری می‌خواهد ─── */
.rl-root .sec p,.rl-root .sec li{line-height:2}
.rl-root .card p,.rl-root .callout p{line-height:2}

/* ─── ممنوعیت letter-spacing روی متن فارسی درسنامه — پیوند حروف را نمی‌شکنیم ─── */
.rl-root :where(p,li,h1,h2,h3,h4,td,th,.sec-head,.ct,.lb-h,.fig-cap,.sec-sub){letter-spacing:0!important}

/* ─── تیترهای سیال با clamp — نسبت تایپ از موبایل تا دسکتاپ حفظ می‌شود ─── */
.rl-root h1{font-size:clamp(1.4rem,1.05rem + 1.9vw,2.1rem)}
.rl-root h2{font-size:clamp(1.15rem,.98rem + 1.15vw,1.55rem)}

/* ─── تأکید بدنه (strong) جوهری، نه طلایی — طلای برند فقط برای عناصر فعال و CTA ─── */
.rl-root .sec p strong,.rl-root .sec li strong{color:var(--ink,#F4F4F5)}
:where(html.light) .rl-root .sec p strong,:where(html.light) .rl-root .sec li strong{color:#232327}

/* ─── کارایی: رندر بخش‌های خارج از دید عقب می‌افتد — درس‌های بلند سریع‌تر باز می‌شوند ───
   contain-intrinsic-size با auto: بعد از اولین رندر اندازهٔ واقعی به‌خاطر سپرده می‌شود (ضد پرش) */
.rl-root section{content-visibility:auto;contain-intrinsic-size:auto 640px;scroll-margin-top:118px}

/* ─── ظهور تدریجی سکشن‌ها هنگام اسکرول — CSS خالص با animation-timeline: view()
   صفر کیلوبایت جاوااسکریپت؛ مرورگرهای قدیمی و کاربران reduced-motion ساده می‌بینند ─── */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .rl-root section{
      animation:vk-fade-up linear both;
      animation-timeline:view();
      animation-range:entry 0% entry 42%;
    }
  }
}

/* ─── کارت‌های درسنامه با ارتفاع، نه خط — جایگزینی بوردر با سایهٔ نرم ─── */
.rl-root .card{box-shadow:var(--elev-1,0 1px 2px rgba(0,0,0,.28),0 10px 28px -14px rgba(0,0,0,.5));border-color:transparent}
:where(html.light) .rl-root .card{box-shadow:0 1px 2px rgba(24, 24, 27,.06),0 10px 26px -16px rgba(24, 24, 27,.18)}

/* ============================================================
   v13 — پیشنهادهای تأییدشدهٔ سند مراجع v2 (Every Layout + Refactoring UI + Utopia)
   ============================================================ */

/* ─── Stack: ریتم عمودی یکدست سکشن‌ها — جای padding/margin پراکندهٔ دستی ───
   سلکتور L4: سکشن‌های تو در تو مستثنا؛ specificity بالاتر از قاعدهٔ .sec لایهٔ نقطهٔ کنترلی */
.rl-root section:not(section section){
  padding-top:0;
  margin-block-start:var(--space-section,2.5rem);
}
.rl-root section:first-child{margin-block-start:0!important}

/* ─── Center/خوانایی: سنجش خط فارسی ۶۰–۷۵ کاراکتر ───
   ۶۸ch در مدَم ≈ ۷۰۰ پیکسل؛ .wrap از ۹۸۰px به این سنجش می‌رسد تا در مانیتور عریض خط کشیده نشود */
.rl-root .wrap{max-width:calc(68ch + 48px)}

/* ============================================================
   v14 — درسنامه‌های بدون .wrap (خروجی v6 مثل «سقوط تعهدات»): ستون وسط‌چین
   خروجی v6 کانتینر wrap ندارد → سکشن‌ها تمام‌عرض می‌شدند (متن +۱۴۰۰px و
   کارت‌ها/فیگورها چسبیده به لبهٔ راست با حفرهٔ بزرگ سمت چپ).
   سنجش از CSS خودِ درس: .wrap{max-width:980px;margin:0 auto}
   :has → فقط درس‌های بدون wrap؛ درس‌های قدیمی دست‌نخورده می‌مانند.
   ============================================================ */
@supports selector(:has(*)) {
  .rl-root section:not(:has(.wrap)){
    max-width:980px;
    margin-inline:auto;
  }
}

/* فیگورهای max-width دار در همهٔ درس‌ها وسط ستون شوند، نه چسبیده به استارت —
   فیگورهای خروجی v6 اغلب بیرون از سکشن و فرزند مستقیم .rl-root هستند؛
   CSS خود درس margin دستی می‌دهد (.rl-root .fig{margin:20px 0}) → important لازم است */
.rl-root :where(figure.fig,.fig){margin-inline:auto!important}

/* اسلات نقطهٔ کنترلی هم در همهٔ درس‌ها هم‌عرض ستون محتوا و وسط‌چین */
.rl-root .rl-cp-slot{max-width:980px;margin-inline:auto}

/* ─── ضد پرش اسکرول هنگام کار با نقطهٔ کنترلی ───
   لنگرِ اسکرول مرورگر نباید داخل بلوکِ در حال تغییر (تعویض سؤال/تحلیل/نتیجه)
   انتخاب شود — وگرنه با unmount شدن گزینهٔ کلیک‌شده، لنگر می‌میرد و
   ویوپورت به محتوای پایین‌دستی پرت می‌شود (همان «میبرده به آخر درسنامه»).
   جبران دقیق در CheckpointBlock با scroll stabilization انجام می‌شود. */
.rl-root .rl-cp-slot,.rl-root .cp-block{overflow-anchor:none}

/* ─── کال‌اوت‌ها: خط طلایی تک‌سویه به‌جای کادر کامل (Refactoring UI — بوردر اکسنت) ─── */
.rl-root .callout{
  border-color:transparent;
  border-inline-start:3px solid var(--gold2,var(--gold,#E86747));
}
:where(html.light) .rl-root .callout{border-inline-start-color:#C14E33}
/* نقل‌قول هم‌خانوادهٔ کال‌اوت */
.rl-root blockquote{border-inline-start:3px solid var(--gold2,var(--gold,#E86747))}

/* ─── Reel: ردیف چیپ‌های مواد قانونی — اسکرول افقی نرم به‌جای شکستن چندردیفی ─── */
.rl-root .rl-law-refline{
  flex-wrap:nowrap;
  overflow-x:auto;
  overscroll-behavior-x:contain;
  scrollbar-width:none;
  scroll-snap-type:x proximity;
}
.rl-root .rl-law-refline::-webkit-scrollbar{display:none}
.rl-root .rl-law-refline > *{flex:0 0 auto;scroll-snap-align:start}
`;