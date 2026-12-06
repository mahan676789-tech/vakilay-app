'use client';

import { useState, useRef } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Database, Download, Upload, AlertTriangle } from 'lucide-react';

export default function AdminBackupPage() {
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleBackup = () => {
    // Direct download
    window.location.href = '/api/admin/backup';
  };

  const handleRestore = async (file: File) => {
    if (!confirm(`بازگردانی از فایل "${file.name}"؟ این عملیات تمام داده‌های فعلی را بازنویسی می‌کند!`)) return;
    setRestoring(true);
    setRestoreResult(null);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const r = await fetch('/api/admin/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: data.data || data }),
      });
      const result = await r.json();
      setRestoreResult(result);
    } catch (e: any) {
      setRestoreResult({ error: e.message || 'خطا در بازگردانی' });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <AdminPage
      title="پشتیبان‌گیری و بازگردانی"
      description="خروجی JSON از کل داده‌ها — فقط برای مدیر"
    >
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        {/* Backup */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Download size={16} /> پشتیبان‌گیری
            </div>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--admin-muted)', marginBottom: '1rem', lineHeight: 1.7 }}>
            با یک کلیک، تمام داده‌های دیتابیس (کاربران، سوالات، درس‌ها، تنظیمات و...) به‌صورت یک فایل JSON دانلود می‌شود.
          </p>
          <button className="admin-btn admin-btn-primary" onClick={handleBackup} style={{ width: '100%', justifyContent: 'center' }}>
            <Database size={14} /> دانلود فایل پشتیبان
          </button>
        </div>

        {/* Restore */}
        <div className="admin-card" style={{ borderColor: 'rgba(245, 158, 11, 0.3)' }}>
          <div className="admin-card-header">
            <div className="admin-card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--admin-warning)' }}>
              <Upload size={16} /> بازگردانی
            </div>
          </div>
          <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '6px', padding: '0.75rem', marginBottom: '1rem' }}>
            <div style={{ fontSize: '12px', display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>هشدار:</strong> این عملیات تمام داده‌های فعلی را بازنویسی می‌کند. قبل از بازگردانی، حتماً یک پشتیبان از وضعیت فعلی بگیرید.
              </span>
            </div>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleRestore(f);
              e.target.value = '';
            }}
          />
          <button
            className="admin-btn admin-btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={restoring}
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {restoring ? 'در حال بازگردانی...' : 'انتخاب فایل پشتیبان'}
          </button>

          {restoreResult && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'var(--admin-bg)', borderRadius: '6px', fontSize: '12px' }}>
              {restoreResult.error ? (
                <div style={{ color: 'var(--admin-danger)' }}>{restoreResult.error}</div>
              ) : (
                <>
                  <div style={{ color: 'var(--admin-success)', marginBottom: '0.5rem' }}>
                    بازگردانی انجام شد — مجموع: {restoreResult.totalRestored} رکورد
                  </div>
                  <div style={{ maxHeight: '200px', overflow: 'auto', fontFamily: 'monospace', fontSize: '11px' }}>
                    {Object.entries(restoreResult.restored || {}).map(([table, count]) => (
                      <div key={table}>
                        {table}: {count === -1 ? 'خطا' : String(count)}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </AdminPage>
  );
}
