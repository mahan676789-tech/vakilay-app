'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Pagination, Modal, Field } from '@/components/admin/crud';
import { Check, X, Eye } from 'lucide-react';

interface UserQuestion {
  id: string;
  stem: string;
  choice1: string; choice2: string; choice3: string; choice4: string;
  correctChoice: number;
  explanation: string;
  hint: string | null;
  difficulty: string;
  status: string;
  reviewNote: string | null;
  createdAt: string;
  isExpired: boolean;
  daysUntilExpiry: number;
  author: { name: string } | null;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminUserQuestionsPage() {
  const [items, setItems] = useState<UserQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [preview, setPreview] = useState<UserQuestion | null>(null);
  const [rejectModal, setRejectModal] = useState<UserQuestion | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    fetch(`/api/admin/user-questions-list?status=${status}&page=${page}&pageSize=${pageSize}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, status]);

  const handleApprove = async (id: string) => {
    if (!confirm('تایید این سوال؟ سوال به بانک اصلی منتقل می‌شود و به نویسنده پاداش داده می‌شود.')) return;
    const r = await fetch('/api/admin/user-questions-list', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action: 'approve' }),
    });
    if (r.ok) {
      alert('سوال تایید شد و به بانک اصلی اضافه شد.');
      loadData();
    }
  };

  const handleReject = async () => {
    if (!rejectModal) return;
    const r = await fetch('/api/admin/user-questions-list', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: rejectModal.id, action: 'reject', reason: rejectReason }),
    });
    if (r.ok) {
      setRejectModal(null);
      setRejectReason('');
      loadData();
    }
  };

  return (
    <AdminPage title="صف سوالات کاربران" description="تایید یا رد سوالات ساخته‌شده توسط کاربران (منقضی پس از ۷ روز)">
      <div className="admin-search">
        <select className="admin-select" style={{ width: '200px' }} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="pending">در انتظار</option>
          <option value="approved">تایید شده</option>
          <option value="rejected">رد شده</option>
        </select>
      </div>

      {loading ? (
        <div className="admin-empty">در حال بارگذاری...</div>
      ) : items.length === 0 ? (
        <div className="admin-empty">صف تایید خالی است</div>
      ) : (
        <div>
          {items.map(q => (
            <div key={q.id} className="admin-card" style={{ marginBottom: '0.75rem', borderColor: q.isExpired ? 'rgba(231, 76, 60, 0.3)' : undefined }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                    <span className="admin-badge admin-badge-info">{q.difficulty}</span>
                    {q.isExpired && <span className="admin-badge admin-badge-danger">منقضی شده</span>}
                    {q.status === 'pending' && (
                      <span className="admin-badge admin-badge-warning">
                        {q.daysUntilExpiry > 0 ? `${toFa(q.daysUntilExpiry)} روز تا انقضا` : 'در حال انقضا'}
                      </span>
                    )}
                    {q.status === 'approved' && <span className="admin-badge admin-badge-success">تایید شده</span>}
                    {q.status === 'rejected' && <span className="admin-badge admin-badge-danger">رد شده</span>}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '0.25rem' }}>{q.stem}</div>
                  <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>
                    {q.author?.name || 'ناشناس'} · {new Date(q.createdAt).toLocaleDateString('fa-IR')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <button className="admin-btn-icon" onClick={() => setPreview(q)} title="پیش‌نمایش">
                    <Eye size={14} />
                  </button>
                  {q.status === 'pending' && (
                    <>
                      <button className="admin-btn admin-btn-sm admin-btn-primary" onClick={() => handleApprove(q.id)}>
                        <Check size={12} /> تایید
                      </button>
                      <button className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => { setRejectModal(q); setRejectReason(''); }}>
                        <X size={12} /> رد
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {/* Preview modal */}
      {preview && (
        <Modal
          open={!!preview}
          onClose={() => setPreview(null)}
          title="پیش‌نمایش سوال"
          footer={<button className="admin-btn admin-btn-secondary" onClick={() => setPreview(null)}>بستن</button>}
        >
          <div style={{ marginBottom: '0.75rem' }}>
            <strong>متن سوال:</strong>
            <p style={{ marginTop: '0.25rem', padding: '0.5rem', background: 'var(--admin-bg)', borderRadius: '6px' }}>{preview.stem}</p>
          </div>
          {[preview.choice1, preview.choice2, preview.choice3, preview.choice4].map((choice, idx) => (
            <div key={idx} style={{
              padding: '0.5rem 0.75rem',
              marginBottom: '0.25rem',
              borderRadius: '6px',
              background: idx + 1 === preview.correctChoice ? 'rgba(46, 204, 113, 0.1)' : 'var(--admin-bg)',
              border: idx + 1 === preview.correctChoice ? '1px solid rgba(46, 204, 113, 0.3)' : '1px solid var(--admin-border)',
              display: 'flex', alignItems: 'center', gap: '0.5rem',
            }}>
              <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: idx + 1 === preview.correctChoice ? 'var(--admin-success)' : 'var(--admin-muted)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 700 }}>
                {toFa(idx + 1)}
              </span>
              <span>{choice}</span>
            </div>
          ))}
          {preview.explanation && (
            <div style={{ marginTop: '0.75rem' }}>
              <strong>تحلیل:</strong>
              <p style={{ marginTop: '0.25rem', padding: '0.5rem', background: 'var(--admin-bg)', borderRadius: '6px', fontSize: '13px' }}>{preview.explanation}</p>
            </div>
          )}
        </Modal>
      )}

      {/* Reject modal */}
      <Modal
        open={!!rejectModal}
        onClose={() => setRejectModal(null)}
        title="رد سوال"
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setRejectModal(null)}>انصراف</button>
            <button className="admin-btn admin-btn-danger" onClick={handleReject}>رد با دلیل</button>
          </>
        }
      >
        <Field label="دلیل رد (اختیاری)">
          <textarea
            className="admin-textarea"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="مثلاً: پاسخ درست اشتباه است / سوال نامفهوم است..."
          />
        </Field>
      </Modal>
    </AdminPage>
  );
}
