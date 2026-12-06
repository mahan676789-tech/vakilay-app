'use client';

import { useEffect, useState, useRef } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Pagination } from '@/components/admin/crud';
import {
  FileText, Copy, Trash2, CheckCircle, XCircle, Loader2,
  HelpCircle, Layers, Upload, Download, Sparkles,
  AlertTriangle } from 'lucide-react';
import { VakiloScaleIcon } from '@/components/app/vakilo-scale-icon';

type TabType = 'question' | 'flashcard' | 'legal';

interface PreviewData {
  type: string;
  totalRows: number;
  validCount: number;
  errorCount: number;
  preview: Array<{
    rowIndex: number;
    valid: boolean;
    errors: string[];
    raw: string[];
  }>;
  allValidations: any[];
}

interface CommitResult {
  success: boolean;
  historyId: string;
  typeLabel: string;
  totalRows: number;
  successCount: number;
  errorCount: number;
  insertedCount: number;
  message: string;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const TABS: Array<{ id: TabType; label: string; icon: any }> = [
  { id: 'question', label: 'سوال', icon: HelpCircle },
  { id: 'flashcard', label: 'فلش‌کارت', icon: Layers },
  { id: 'legal', label: 'ماده قانون', icon: VakiloScaleIcon },
];

// Default templates for each tab
const TEMPLATES: Record<TabType, string> = {
  question: `سوال: متن سوال اینجا نوشته شود
الف) گزینه اول
ب) گزینه دوم
ج) گزینه سوم
د) گزینه چهارم
پاسخ: ب
تحلیل: توضیح پاسخ درست
درس: حقوق مدنی
سطح: متوسط
---
سوال: سوال دوم
الف) گزینه اول
ب) گزینه دوم
ج) گزینه سوم
د) گزینه چهارم
پاسخ: 1
تحلیل: توضیح پاسخ
درس: حقوق کیفری
سطح: آسان`,
  flashcard: `رو: اصطلاح یا سوال
پشت: تعریف یا جواب
درس: حقوق مدنی
---
رو: اصطلاح دوم
پشت: تعریف دوم
درس: حقوق مدنی`,
  legal: `قانون: قانون مدنی
ماده: 190
عنوان: تعریف عقد
متن: عقد آن است که یکی طرف در مقابل دفع مالکیتی که به طرف دیگر می‌دهد، مالی از او اخذ کند.
دسته: عقود
برچسب: عقد, تعریف
---
قانون: قانون مدنی
ماده: 191
عنوان: عقد لازم
متن: عقد بر دو قسم است: لازم و جایز. عقد لازم عقدی است که هیچ یک از طرفین نمی‌تواند آن را فسخ کند.
دسته: عقود`,
};

// Storage key for drafts
const DRAFT_KEY = 'vakilo:quick-import:draft';

export default function AdminQuickImportPage() {
  const [tab, setTab] = useState<TabType>('question');
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<'edit' | 'preview' | 'committing' | 'done'>('edit');
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [commitResult, setCommitResult] = useState<CommitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Load draft from localStorage on mount and when tab changes
  useEffect(() => {
    try {
      const allDrafts = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
      const draft = allDrafts[tab];
      if (draft) {
        setText(draft);
      } else {
        setText(TEMPLATES[tab]);
      }
    } catch {
      setText(TEMPLATES[tab]);
    }
  }, [tab]);

  // Auto-save draft to localStorage (debounced)
  useEffect(() => {
    if (text === TEMPLATES[tab]) return; // Don't save default template
    const timeout = setTimeout(() => {
      try {
        const allDrafts = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
        allDrafts[tab] = text;
        localStorage.setItem(DRAFT_KEY, JSON.stringify(allDrafts));
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      } catch {}
    }, 800);
    return () => clearTimeout(timeout);
  }, [text, tab]);

  const handleTabChange = (newTab: TabType) => {
    setTab(newTab);
    setPhase('edit');
    setPreview(null);
    setCommitResult(null);
    setError(null);
  };

  const handleCopyTemplate = () => {
    setText(TEMPLATES[tab]);
    textareaRef.current?.focus();
  };

  const handleClear = () => {
    if (confirm('پاک کردن کل متن؟')) {
      setText('');
      // Also clear the draft for this tab
      try {
        const allDrafts = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}');
        delete allDrafts[tab];
        localStorage.setItem(DRAFT_KEY, JSON.stringify(allDrafts));
      } catch {}
    }
  };

  const handlePreview = async () => {
    if (!text.trim()) {
      setError('متن خالی است');
      return;
    }
    setPhase('edit');
    setError(null);

    try {
      const r = await fetch('/api/admin/quick-import/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, type: tab }),
      });
      const result = await r.json();
      if (!r.ok) {
        setError(result.error || 'خطا در پردازش');
        return;
      }
      setPreview(result);
      setPhase('preview');
    } catch (e: any) {
      setError(e.message || 'خطا در ارتباط با سرور');
    }
  };

  const handleCommit = async () => {
    if (!preview) return;
    setPhase('committing');
    setError(null);

    try {
      const r = await fetch('/api/admin/quick-import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: preview.type,
          filename: `quick-import-${tab}`,
          fileType: 'text',
          validations: preview.allValidations,
        }),
      });
      const result = await r.json();
      if (!r.ok) {
        setError(result.error || 'خطا در درج');
        setPhase('preview');
        return;
      }
      setCommitResult(result);
      setPhase('done');
    } catch (e: any) {
      setError(e.message || 'خطا در ارتباط با سرور');
      setPhase('preview');
    }
  };

  const handleReset = () => {
    setPhase('edit');
    setPreview(null);
    setCommitResult(null);
    setError(null);
  };

  return (
    <AdminPage
      title="ایمپورت سریع"
      description="بدون فایل — متن را بچسبانید، اعتبارسنجی کنید، درج کنید"
      actions={
        phase === 'edit' && (
          <>
            {saved && (
              <span style={{ fontSize: '11px', color: 'var(--admin-success)' }}>
                <CheckCircle size={12} style={{ display: 'inline', marginLeft: '4px' }} />
                پیش‌نویس ذخیره شد
              </span>
            )}
            <button className="admin-btn admin-btn-primary" onClick={handlePreview}>
              <Sparkles size={14} /> اعتبارسنجی و پیش‌نمایش
            </button>
          </>
        )
      }
    >
      {/* Tabs */}
      <div className="admin-search" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {TABS.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                className={`admin-btn ${tab === t.id ? 'admin-btn-primary' : 'admin-btn-secondary'}`}
                onClick={() => handleTabChange(t.id)}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Edit phase */}
      {phase === 'edit' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: '1rem' }}>
          {/* Textarea */}
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <button className="admin-btn admin-btn-sm admin-btn-secondary" onClick={handleCopyTemplate}>
                <Copy size={12} /> قالب خالی
              </button>
              <button className="admin-btn admin-btn-sm admin-btn-secondary" onClick={handleClear}>
                <Trash2 size={12} /> پاک کردن
              </button>
            </div>
            <textarea
              ref={textareaRef}
              className="admin-textarea"
              style={{
                minHeight: '400px',
                fontFamily: 'inherit',
                fontSize: '14px',
                lineHeight: 1.8,
                direction: 'rtl',
              }}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={TEMPLATES[tab]}
            />
            {error && (
              <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'rgba(231, 76, 60, 0.1)', border: '1px solid rgba(231, 76, 60, 0.3)', borderRadius: '6px', fontSize: '12px', color: 'var(--admin-danger)' }}>
                {error}
              </div>
            )}
          </div>

          {/* Help panel */}
          <HelpPanel tab={tab} />
        </div>
      )}

      {/* Preview phase */}
      {phase === 'preview' && preview && (
        <div>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
            <Stat label="کل" value={preview.totalRows} color="var(--admin-muted)" />
            <Stat label="معتبر" value={preview.validCount} color="var(--admin-success)" />
            <Stat label="خطا" value={preview.errorCount} color="var(--admin-danger)" />
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table" style={{ fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th style={{ width: '60px' }}>وضعیت</th>
                  <th>محتوا</th>
                  <th>خطا</th>
                </tr>
              </thead>
              <tbody>
                {preview.preview.map(row => (
                  <tr key={row.rowIndex} style={{
                    background: row.valid ? 'rgba(46, 204, 113, 0.05)' : 'rgba(231, 76, 60, 0.05)',
                  }}>
                    <td>{toFa(row.rowIndex)}</td>
                    <td>
                      {row.valid ? (
                        <CheckCircle size={14} style={{ color: 'var(--admin-success)' }} />
                      ) : (
                        <XCircle size={14} style={{ color: 'var(--admin-danger)' }} />
                      )}
                    </td>
                    <td style={{
                      maxWidth: '400px',
                      textDecoration: row.valid ? 'none' : 'line-through',
                      color: row.valid ? 'var(--admin-fg)' : 'var(--admin-danger)',
                    }}>
                      {row.raw.slice(0, 3).join(' | ').slice(0, 100)}...
                    </td>
                    <td style={{ fontSize: '11px', color: 'var(--admin-danger)' }}>
                      {row.errors.join('؛ ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.errorCount > 0 && (
            <div style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '6px', fontSize: '12px', color: 'var(--admin-warning)' }}>
              <AlertTriangle className="w-4 h-4 inline align-middle" /> {toFa(preview.errorCount)} سطر نامعتبر وجود دارد. می‌توانید فقط سطرهای معتبر را درج کنید یا لغو کنید.
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
            <button className="admin-btn admin-btn-secondary" onClick={handleReset}>لغو</button>
            <button
              className="admin-btn admin-btn-primary"
              onClick={handleCommit}
              disabled={preview.validCount === 0}
            >
              درج {toFa(preview.validCount)} سطر معتبر
            </button>
          </div>
        </div>
      )}

      {/* Committing phase */}
      {phase === 'committing' && (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <Loader2 size={32} style={{ color: 'var(--admin-primary)', margin: '0 auto 1rem', display: 'block', animation: 'spin 1s linear infinite' }} />
          <div>در حال درج داده‌ها...</div>
        </div>
      )}

      {/* Done phase */}
      {phase === 'done' && commitResult && (
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <CheckCircle size={48} style={{ color: 'var(--admin-success)', margin: '0 auto 1rem', display: 'block' }} />
          <h3 style={{ fontSize: '18px', marginBottom: '0.5rem' }}>ایمپورت کامل شد!</h3>
          <p style={{ fontSize: '16px', marginBottom: '1.5rem', color: 'var(--admin-success)' }}>
            {commitResult.message}
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginBottom: '1.5rem' }}>
            <Stat label="کل" value={commitResult.totalRows} color="var(--admin-muted)" />
            <Stat label="موفق" value={commitResult.insertedCount} color="var(--admin-success)" />
            <Stat label="خطا" value={commitResult.errorCount} color="var(--admin-danger)" />
          </div>
          <button className="admin-btn admin-btn-primary" onClick={handleReset}>ایمپورت بیشتر</button>
        </div>
      )}

      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </AdminPage>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ textAlign: 'center', flex: 1 }}>
      <div style={{ fontSize: '24px', fontWeight: 700, color }}>{toFa(value)}</div>
      <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{label}</div>
    </div>
  );
}

function HelpPanel({ tab }: { tab: TabType }) {
  return (
    <div className="admin-card" style={{ padding: '1rem', fontSize: '12px', lineHeight: 1.8, maxHeight: '500px', overflowY: 'auto' }}>
      <div style={{ fontWeight: 700, marginBottom: '0.5rem', color: 'var(--admin-primary)' }}>
        <HelpCircle size={14} style={{ display: 'inline', marginLeft: '4px' }} />
        راهنمای قالب
      </div>

      {tab === 'question' && (
        <div>
          <p>هر سوال یک بلوک است. بلوک‌ها با خط <code>---</code> جدا می‌شوند.</p>
          <p>اگر <code>---</code> فراموش شود، هر بار دیدن «سوال:» شروع بلوک جدید تلقی می‌شود.</p>
          <div style={{ background: 'var(--admin-bg)', padding: '0.75rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '11px', whiteSpace: 'pre-wrap', marginTop: '0.5rem' }}>
{`سوال: متن کامل سوال
الف) گزینه اول
ب) گزینه دوم
ج) گزینه سوم
د) گزینه چهارم
پاسخ: ب
تحلیل: توضیح پاسخ
درس: حقوق مدنی
سطح: متوسط
ماده: قانون مدنی ۲۲۰ (اختیاری)`}
          </div>
          <p style={{ marginTop: '0.75rem' }}><strong>فیلدهای اجباری:</strong> سوال، چهار گزینه، پاسخ، تحلیل، درس</p>
          <p><strong>اختیاری:</strong> سطح (پیش‌فرض: متوسط)، سال، برچسب، ماده</p>
          <p><strong>پاسخ:</strong> می‌توانید از حروف (الف/ب/ج/د) یا اعداد (۱/۲/۳/۴) استفاده کنید.</p>
          <p><strong>تحمل خطا:</strong></p>
          <ul style={{ paddingRight: '1.5rem' }}>
            <li>فاصله‌های اضافی نادیده گرفته می‌شوند</li>
            <li>نیم‌فاصله (ال‌ف) به الف تبدیل می‌شود</li>
            <li>«سوال :» و «سوال:» هر دو پذیرفته می‌شوند</li>
            <li>گزینه‌ها با «الف)»، «(الف)»، «الف:»، «1)»، «۱:» همگی کار می‌کنند</li>
          </ul>
        </div>
      )}

      {tab === 'flashcard' && (
        <div>
          <p>هر فلش‌کارت یک بلوک با «رو:» و «پشت:» است.</p>
          <div style={{ background: 'var(--admin-bg)', padding: '0.75rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '11px', whiteSpace: 'pre-wrap', marginTop: '0.5rem' }}>
{`رو: اصطلاح یا سوال
پشت: تعریف یا جواب
درس: حقوق مدنی (اختیاری)
---
رو: اصطلاح دوم
پشت: تعریف دوم`}
          </div>
          <p style={{ marginTop: '0.75rem' }}><strong>اجباری:</strong> رو، پشت</p>
          <p><strong>اختیاری:</strong> درس</p>
        </div>
      )}

      {tab === 'legal' && (
        <div>
          <p>هر ماده قانون یک بلوک است.</p>
          <div style={{ background: 'var(--admin-bg)', padding: '0.75rem', borderRadius: '6px', fontFamily: 'monospace', fontSize: '11px', whiteSpace: 'pre-wrap', marginTop: '0.5rem' }}>
{`قانون: قانون مدنی
ماده: 190
عنوان: تعریف عقد (اختیاری)
متن: عقد آن است که...
دسته: عقود (اختیاری)
برچسب: عقد, تعریف (اختیاری)`}
          </div>
          <p style={{ marginTop: '0.75rem' }}><strong>اجباری:</strong> قانون، ماده، متن</p>
          <p><strong>اختیاری:</strong> عنوان، دسته، برچسب</p>
          <p>قوانین شناخته‌شده: قانون مدنی، قانون مجازات اسلامی، قانون تجارت، آیین دادرسی مدنی، آیین دادرسی کیفری، قانون اساسی</p>
        </div>
      )}
    </div>
  );
}
