'use client';

import { useState, useRef } from 'react';
import { Modal, Field } from '@/components/admin/crud';
import { Upload, Download, FileText, CheckCircle, AlertCircle, XCircle, Loader2, AlertTriangle } from 'lucide-react';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  type: 'question' | 'legal' | 'flashcard' | 'lesson';
  title: string;
  onImported?: () => void;
}

type Phase = 'upload' | 'preview' | 'committing' | 'done';

interface PreviewData {
  type: string;
  filename: string;
  fileType: string;
  totalRows: number;
  validCount: number;
  errorCount: number;
  headerRow: string[];
  preview: Array<{
    rowIndex: number;
    valid: boolean;
    errors: string[];
    raw: string[];
  }>;
  allValidations: Array<any>;
}

interface CommitResult {
  success: boolean;
  historyId: string;
  totalRows: number;
  successCount: number;
  errorCount: number;
  insertedCount: number;
  errors: Array<{ row: number; reason: string }>;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export function ImportModal({ open, onClose, type, title, onImported }: ImportModalProps) {
  const [phase, setPhase] = useState<Phase>('upload');
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [commitResult, setCommitResult] = useState<CommitResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setPhase('upload');
    setPreview(null);
    setCommitResult(null);
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const downloadTemplate = () => {
    window.location.href = `/api/admin/import/template?type=${type}`;
  };

  const handleFile = async (file: File) => {
    setError(null);
    setPhase('upload');
    setPreview(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    try {
      const r = await fetch('/api/admin/import/preview', {
        method: 'POST',
        body: formData,
      });
      const result = await r.json();
      if (!r.ok) {
        setError(result.error || 'خطا در پردازش فایل');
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
      const r = await fetch('/api/admin/import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: preview.type,
          filename: preview.filename,
          fileType: preview.fileType,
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
      onImported?.();
    } catch (e: any) {
      setError(e.message || 'خطا در ارتباط با سرور');
      setPhase('preview');
    }
  };

  const downloadErrors = () => {
    if (!commitResult?.historyId) return;
    // Use PUT to get error file
    fetch('/api/admin/import/history', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: commitResult.historyId }),
    }).then(r => {
      if (r.ok) {
        // Trigger download
        const blob = r.blob();
        const url = URL.createObjectURL(new Blob([blob as any]));
        const a = document.createElement('a');
        a.href = url;
        a.download = `errors-${commitResult.historyId}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
    });
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={`ایمپورت ${title}`}
      footer={
        phase === 'upload' ? (
          <>
            <button className="admin-btn admin-btn-secondary" onClick={handleClose}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={downloadTemplate}>
              <Download size={14} /> دانلود قالب
            </button>
          </>
        ) : phase === 'preview' ? (
          <>
            <button className="admin-btn admin-btn-secondary" onClick={reset}>شروع دوباره</button>
            <button
              className="admin-btn admin-btn-primary"
              onClick={handleCommit}
              disabled={!preview || preview.validCount === 0}
            >
              {preview ? `درج ${toFa(preview.validCount)} سطر معتبر` : 'درج'}
            </button>
          </>
        ) : phase === 'done' ? (
          <button className="admin-btn admin-btn-primary" onClick={handleClose}>بستن</button>
        ) : null
      }
    >
      {/* Upload phase */}
      {phase === 'upload' && (
        <div>
          <div style={{ marginBottom: '1rem', padding: '0.75rem', background: 'rgba(156, 139, 240, 0.1)', borderRadius: '6px', fontSize: '12px' }}>
            <strong>راهنما:</strong> ابتدا قالب اکسل را دانلود کنید، ستون‌ها را با داده‌های خود پر کنید، سپس فایل CSV را آپلود کنید.
          </div>

          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            style={{
              border: `2px dashed ${dragging ? 'var(--admin-primary)' : 'var(--admin-border)'}`,
              borderRadius: '8px',
              padding: '2rem',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'border-color 0.2s',
              background: dragging ? 'rgba(183, 166, 246, 0.05)' : 'transparent',
            }}
          >
            <Upload size={32} style={{ color: 'var(--admin-muted)', margin: '0 auto 0.75rem', display: 'block' }} />
            <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '0.25rem' }}>
              فایل CSV را اینجا رها کنید یا کلیک کنید
            </div>
            <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>
              فرمت‌های پشتیبانی‌شده: CSV
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = '';
              }}
            />
          </div>

          {error && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(231, 76, 60, 0.1)', border: '1px solid rgba(231, 76, 60, 0.3)', borderRadius: '6px', fontSize: '12px', color: 'var(--admin-danger)' }}>
              {error}
            </div>
          )}

          <div style={{ marginTop: '1rem', fontSize: '11px', color: 'var(--admin-muted)' }}>
            <FileText size={12} style={{ display: 'inline', marginLeft: '4px' }} />
            قالب CSV شامل یک شیت داده با ستون‌های استاندارد + یک بخش راهنمای فارسی است.
          </div>
        </div>
      )}

      {/* Preview phase */}
      {phase === 'preview' && preview && (
        <div>
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
            <Stat label="کل سطرها" value={preview.totalRows} color="var(--admin-muted)" />
            <Stat label="معتبر" value={preview.validCount} color="var(--admin-success)" />
            <Stat label="خطا" value={preview.errorCount} color="var(--admin-danger)" />
          </div>

          <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '0.5rem' }}>
            پیش‌نمایش ۱۰ سطر اول:
          </div>

          <div style={{ maxHeight: '300px', overflow: 'auto', border: '1px solid var(--admin-border)', borderRadius: '6px' }}>
            <table className="admin-table" style={{ fontSize: '11px' }}>
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>#</th>
                  <th style={{ width: '60px' }}>وضعیت</th>
                  {preview.headerRow.slice(0, 4).map((h, i) => (
                    <th key={i}>{h}</th>
                  ))}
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
                    {row.raw.slice(0, 4).map((cell, i) => (
                      <td key={i} style={{
                        maxWidth: '120px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        textDecoration: row.valid ? 'none' : 'line-through',
                        color: row.valid ? 'var(--admin-fg)' : 'var(--admin-danger)',
                      }}>
                        {cell}
                      </td>
                    ))}
                    <td style={{ fontSize: '10px', color: 'var(--admin-danger)' }}>
                      {row.errors.join('؛ ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.errorCount > 0 && (
            <div style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', background: 'rgba(245, 158, 11, 0.1)', borderRadius: '6px', fontSize: '11px', color: 'var(--admin-warning)' }}>
              <AlertTriangle className="w-4 h-4 inline align-middle" /> {toFa(preview.errorCount)} سطر نامعتبر وجود دارد. می‌توانید فقط سطرهای معتبر را درج کنید یا لغو کنید.
            </div>
          )}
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
        <div style={{ textAlign: 'center', padding: '1rem' }}>
          <CheckCircle size={48} style={{ color: 'var(--admin-success)', margin: '0 auto 1rem', display: 'block' }} />
          <h3 style={{ fontSize: '18px', marginBottom: '1rem' }}>ایمپورت کامل شد!</h3>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginBottom: '1.5rem' }}>
            <Stat label="کل" value={commitResult.totalRows} color="var(--admin-muted)" />
            <Stat label="موفق" value={commitResult.insertedCount} color="var(--admin-success)" />
            <Stat label="خطا" value={commitResult.errorCount} color="var(--admin-danger)" />
          </div>

          {commitResult.errorCount > 0 && (
            <div>
              <button className="admin-btn admin-btn-secondary" onClick={downloadErrors}>
                <Download size={14} /> دانلود فایل خطاها
              </button>
            </div>
          )}
        </div>
      )}

      {error && phase !== 'upload' && (
        <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(231, 76, 60, 0.1)', border: '1px solid rgba(231, 76, 60, 0.3)', borderRadius: '6px', fontSize: '12px', color: 'var(--admin-danger)' }}>
          {error}
        </div>
      )}

      <style jsx>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </Modal>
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
