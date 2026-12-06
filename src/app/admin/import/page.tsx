'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminPage } from '@/components/admin/admin-page';
import { Pagination } from '@/components/admin/crud';
import { ImportModal } from '@/components/admin/import-modal';
import { Download, Upload, FileText, CheckCircle, XCircle, Clock } from 'lucide-react';

interface HistoryItem {
  id: string;
  adminName: string;
  dataType: string;
  filename: string;
  fileType: string;
  totalRows: number;
  successCount: number;
  errorCount: number;
  status: string;
  createdAt: string;
  errors: Array<{ row: number; reason: string }>;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  question: { label: 'سوالات', icon: 'help' },
  legal: { label: 'مواد قانون', icon: 'scale' },
  flashcard: { label: 'فلش‌کارت‌ها', icon: 'cards' },
  lesson: { label: 'درس‌نامه‌ها', icon: 'book' },
};

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  completed: { label: 'موفق', cls: 'admin-badge-success' },
  partial: { label: 'ناقص', cls: 'admin-badge-warning' },
  failed: { label: 'ناموفق', cls: 'admin-badge-danger' },
};

export default function AdminImportPage() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [typeFilter, setTypeFilter] = useState('');
  const [modalType, setModalType] = useState<'question' | 'legal' | 'flashcard' | 'lesson' | null>(null);
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    fetch(`/api/admin/import/history?page=${page}&pageSize=${pageSize}${typeFilter ? `&type=${typeFilter}` : ''}`)
      .then(r => r.json())
      .then(d => { setHistory(d.items || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, typeFilter]);

  const downloadErrors = async (historyId: string) => {
    const r = await fetch('/api/admin/import/history', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: historyId }),
    });
    if (r.ok) {
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `errors-${historyId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <AdminPage
      title="ایمپورت اکسل و مدیریت داده‌ها"
      description="قالب، آپلود، اعتبارسنجی، پیش‌نمایش، درج، و تاریخچه ایمپورت"
    >
      {/* Import cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        {(['question', 'legal', 'flashcard', 'lesson'] as const).map(type => {
          const config = TYPE_LABELS[type];
          return (
            <div key={type} className="admin-card" style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '32px', marginBottom: '0.5rem' }}>{config.icon}</div>
              <h3 style={{ fontSize: '15px', marginBottom: '0.5rem' }}>{config.label}</h3>
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                <a
                  href={`/api/admin/import/template?type=${type}`}
                  className="admin-btn admin-btn-sm admin-btn-secondary"
                >
                  <Download size={12} /> قالب
                </a>
                <button
                  className="admin-btn admin-btn-sm admin-btn-primary"
                  onClick={() => setModalType(type)}
                >
                  <Upload size={12} /> ایمپورت
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* History */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">تاریخچه ایمپورت‌ها</div>
          <select
            className="admin-select"
            style={{ width: '160px' }}
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
          >
            <option value="">همه نوع‌ها</option>
            <option value="question">سوالات</option>
            <option value="legal">مواد قانون</option>
            <option value="flashcard">فلش‌کارت‌ها</option>
            <option value="lesson">درس‌نامه‌ها</option>
          </select>
        </div>

        {loading ? (
          <div className="admin-empty">در حال بارگذاری...</div>
        ) : history.length === 0 ? (
          <div className="admin-empty">هنوز ایمپورتی انجام نشده</div>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>زمان</th>
                  <th>نوع</th>
                  <th>فایل</th>
                  <th>توسط</th>
                  <th>کل</th>
                  <th>موفق</th>
                  <th>خطا</th>
                  <th>وضعیت</th>
                  <th>عملیات</th>
                </tr>
              </thead>
              <tbody>
                {history.map(h => {
                  const typeInfo = TYPE_LABELS[h.dataType] || { label: h.dataType, icon: 'file' };
                  const statusInfo = STATUS_LABELS[h.status] || STATUS_LABELS.completed;
                  return (
                    <tr key={h.id}>
                      <td style={{ fontSize: '11px' }}>{new Date(h.createdAt).toLocaleString('fa-IR')}</td>
                      <td>
                        <span style={{ marginLeft: '0.25rem' }}>{typeInfo.icon}</span>
                        {typeInfo.label}
                      </td>
                      <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <FileText size={12} style={{ display: 'inline', marginLeft: '4px', color: 'var(--admin-muted)' }} />
                        {h.filename}
                      </td>
                      <td style={{ fontSize: '12px' }}>{h.adminName}</td>
                      <td>{toFa(h.totalRows)}</td>
                      <td>
                        <span style={{ color: 'var(--admin-success)', fontWeight: 600 }}>
                          <CheckCircle size={12} style={{ display: 'inline', marginLeft: '2px' }} />
                          {toFa(h.successCount)}
                        </span>
                      </td>
                      <td>
                        {h.errorCount > 0 ? (
                          <span style={{ color: 'var(--admin-danger)', fontWeight: 600 }}>
                            <XCircle size={12} style={{ display: 'inline', marginLeft: '2px' }} />
                            {toFa(h.errorCount)}
                          </span>
                        ) : '—'}
                      </td>
                      <td><span className={`admin-badge ${statusInfo.cls}`}>{statusInfo.label}</span></td>
                      <td>
                        {h.errorCount > 0 && (
                          <button
                            className="admin-btn admin-btn-sm admin-btn-secondary"
                            onClick={() => downloadErrors(h.id)}
                            title="دانلود فایل خطاها"
                          >
                            <Download size={12} /> خطاها
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
      </div>

      {/* Import modal */}
      {modalType && (
        <ImportModal
          open={!!modalType}
          onClose={() => setModalType(null)}
          type={modalType}
          title={TYPE_LABELS[modalType].label}
          onImported={loadData}
        />
      )}
    </AdminPage>
  );
}
