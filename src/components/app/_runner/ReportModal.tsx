'use client';

/**
 * ReportModal — گزارش سؤال — گام ۱.۵ب
 *
 * حل باگ ۲: «نقطهٔ کنترلی گزینهٔ گزارش ندارد (تمرین دارد)»
 *
 * قبلاً منطق گزارش داخل practice-player پیچیده شده بود و checkpoint-block
 * هیچ راهی برای گزارش نداشت. حالا یک کامپوننت مشترک است و هر دو جریان
 * با یک خط از آن استفاده می‌کنند.
 *
 * پالت: مرجانی #FF714D (پیش‌نمایش تاییدشده ۱.۵ح)
 */

import { useEffect, useState } from 'react';

export const REPORT_REASONS = [
  { value: 'typo', label: 'غلط املایی' },
  { value: 'wrong_answer', label: 'پاسخ صحیح اشتباه است' },
  { value: 'duplicate', label: 'سؤال تکراری است' },
  { value: 'unclear', label: 'سؤال نامفهوم است' },
  { value: 'other', label: 'سایر' },
] as const;

interface Props {
  open: boolean;
  questionId: string;
  onClose: () => void;
  /** پیش‌فرض: /api/practice/report — قابل جایگزینی برای آموزش */
  endpoint?: string;
  onDone?: () => void;
}

export function ReportModal({
  open,
  questionId,
  onClose,
  endpoint = '/api/practice/report',
  onDone,
}: Props) {
  const [reason, setReason] = useState('');
  const [desc, setDesc] = useState('');
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState(false);

  /* ═══ باگ ۱۷ — پیش‌نویس گزارش بین سؤال‌ها می‌ماند ═══
     بستن مودال فقط آن را پنهان می‌کرد؛ reason و desc دست‌نخورده
     می‌ماندند. اگر کاربر سؤال را عوض می‌کرد و مودال را باز می‌کرد،
     همان دلیل و توضیح قبلی روی شناسهٔ سؤال تازه ارسال می‌شد.
     حالا با هر بستن یا تغییر سؤال، پیش‌نویس پاک می‌شود. */
  useEffect(() => {
    if (!open) {
      setReason('');
      setDesc('');
      setErr('');
      setOk(false);
      setSending(false);
    }
  }, [open, questionId]);

  if (!open) return null;

  const submit = async () => {
    if (!reason) { setErr('دلیل گزارش را انتخاب کنید'); return; }
    setSending(true);
    setErr('');
    try {
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, reason, description: desc }),
      });
      if (r.ok) {
        setOk(true);
        onDone?.();
        setTimeout(() => { onClose(); setOk(false); setReason(''); setDesc(''); }, 1200);
      } else {
        setErr('ثبت نشد — دوباره تلاش کن');
      }
    } catch {
      setErr('خطا در ثبت گزارش');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="ar-modal-wrap"
      role="dialog"
      aria-modal="true"
      aria-label="گزارش سؤال"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="ar-modal">
        <div className="ar-modal-head">
          <h3>گزارش سؤال</h3>
          <button type="button" className="ar-modal-x" onClick={onClose} aria-label="بستن">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {ok ? (
          <p className="ar-modal-ok">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            گزارش ثبت شد. سپاس از همراهی‌ات
          </p>
        ) : (
          <>
            <div className="ar-reasons">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  className={`ar-reason ${reason === r.value ? 'is-on' : ''}`}
                  onClick={() => { setReason(r.value); setErr(''); }}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <textarea
              className="ar-ta"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="توضیحات بیشتر (اختیاری)"
              rows={2}
            />

            {err && <p className="ar-err">{err}</p>}

            <button
              type="button"
              className="ar-send"
              onClick={submit}
              disabled={sending || !reason}
            >
              {sending ? 'در حال ارسال…' : 'ارسال گزارش'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default ReportModal;
