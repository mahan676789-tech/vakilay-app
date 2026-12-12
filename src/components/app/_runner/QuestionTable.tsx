'use client';

/**
 * QuestionTable — شبکهٔ انتخاب سؤال — تصمیم مالک ۲۰۲۶-۱۲-۰۹
 *
 * «این جدولش به صورت لیست نباشه به صورت جدولی باشه و بلوک‌های مربعی
 *  تا فضا کمتری اشغال بکنه»
 *
 * پس: شبکهٔ مربع‌های شماره‌دار (۶ ستون) — نه لیست ردیفی.
 * ۱۰۰ سؤال در ~۱۷ ردیفِ کوتاه جا می‌شود و کل مودال حدود یک‌سوم
 * ارتفاعِ حالت لیستی را می‌گیرد.
 *
 * فقط موبایل: نقشهٔ همیشه‌باز پنل وجود ندارد؛ این مودال جای آن است.
 * دسکتاپ دست‌نخورده — نقشه همان‌جای خودش می‌ماند.
 */

import { useEffect, useRef } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
  total: number;
  current: number;
  answers: Record<number, number>;     // index → گزینهٔ انتخابی
  correctMap?: Record<number, number>;
  bookmarked?: ReadonlySet<number>;
  onJump: (i: number) => void;
}

type CellState = 'cur' | 'ok' | 'no' | 'done' | 'idle';

export function QuestionTable({
  open,
  onClose,
  total,
  current,
  answers,
  correctMap,
  bookmarked,
  onJump,
}: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  /* Escape ببندد + قفل اسکرول بدنه */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const cells = Array.from({ length: total }, (_, i) => {
    const picked = answers[i];
    const correct = correctMap?.[i];
    let state: CellState = 'idle';
    if (picked !== undefined && correct !== undefined) {
      state = picked === correct ? 'ok' : 'no';
    } else if (picked !== undefined) {
      state = 'done';
    }
    return {
      index: i,
      state: (i === current ? 'cur' : state) as CellState,
      bookmarked: bookmarked?.has(i) ?? false,
    };
  });

  /* ═══ باگ ۱۵ — شمارنده‌ها یک عدد کم می‌زدند ═══
     خانهٔ سؤال جاری با state='cur' بازنویسی می‌شد، پس اگر آن سؤال
     پاسخ داشت هم از شمارش حذف می‌شد. آمار باید از داده باشد،
     نه از ظاهرِ خانه. */
  let answeredCount = 0;
  let okCount = 0;
  let noCount = 0;
  for (let i = 0; i < total; i++) {
    if (answers[i] === undefined) continue;
    answeredCount++;
    const c = correctMap?.[i];
    if (c === undefined) continue;
    if (answers[i] === c) okCount++;
    else noCount++;
  }

  /* دسترسی‌پذیری: متن حالت برای صفحه‌خوان */
  const stateLabel = (s: CellState) =>
    s === 'ok' ? 'درست' :
    s === 'no' ? 'غلط' :
    s === 'done' ? 'پاسخ داده' :
    s === 'cur' ? 'سؤال جاری' : 'بی‌پاسخ';

  return (
    <div
      /* ═══ باگ ۱۶ — جدول هرگز دیده نمی‌شد ═══
         CSS: .ar-qtable-wrap { display:none } و فقط .is-open { display:grid }.
         بدون این کلاس، مودال با open=true هم رندر می‌شد ولی display:none بود. */
      className="ar-qtable-wrap is-open"
      role="dialog"
      aria-modal="true"
      aria-label="جدول سؤالات"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ar-qtable">
        <header className="ar-qtable-head">
          <div>
            <h2 className="ar-qtable-title">جدول سؤالات</h2>
            <p className="ar-qtable-sub">
              {fa(total)} سؤال · {fa(answeredCount)} پاسخ داده
              {okCount > 0 && <> · <b className="is-ok">{fa(okCount)} درست</b></>}
              {noCount > 0 && <> · <b className="is-no">{fa(noCount)} غلط</b></>}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="ar-qtable-x"
            onClick={onClose}
            aria-label="بستن"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        {/* شبکهٔ مربعی — ۶ ستون، فشرده */}
        <div className="ar-qgrid" role="group" aria-label="انتخاب سؤال">
          {cells.map((c) => {
            let cls = 'ar-qcell';
            if (c.state === 'cur') cls += ' is-cur';
            else if (c.state === 'ok') cls += ' is-ok';
            else if (c.state === 'no') cls += ' is-no';
            else if (c.state === 'done') cls += ' is-done';
            if (c.bookmarked) cls += ' is-bm';

            return (
              <button
                key={c.index}
                type="button"
                className={cls}
                onClick={() => {
                  onJump(c.index);
                  onClose();
                }}
                aria-current={c.state === 'cur' ? 'step' : undefined}
                aria-label={`سؤال ${c.index + 1} — ${stateLabel(c.state)}${c.bookmarked ? ' — نشان‌شده' : ''}`}
              >
                {fa(c.index + 1)}
              </button>
            );
          })}
        </div>

        {/* راهنمای کوچک رنگ‌ها — یک خط، نه لیست */}
        <footer className="ar-qtable-legend" aria-hidden="true">
          <span className="ar-qleg is-ok">درست</span>
          <span className="ar-qleg is-no">غلط</span>
          <span className="ar-qleg is-cur">جاری</span>
          <span className="ar-qleg is-idle">بی‌پاسخ</span>
        </footer>
      </div>
    </div>
  );
}

function fa(n: number): string {
  return String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
}
