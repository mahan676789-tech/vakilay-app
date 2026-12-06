'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination } from '@/components/admin/crud';
import { Check, X } from 'lucide-react';

interface Report {
  id: string;
  questionId: string;
  userId: string;
  reason: string;
  description: string | null;
  status: string;
  createdAt: string;
  question: { id: string; stem: string };
  user: { name: string } | null;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const REASON_LABELS: Record<string, string> = {
  typo: 'غلط املایی',
  wrong_answer: 'پاسخ غلط',
  duplicate: 'تکراری',
  unclear: 'نامفهوم',
  other: 'سایر',
};

const STATUS_BADGES: Record<string, string> = {
  open: 'admin-badge-warning',
  resolved: 'admin-badge-success',
  dismissed: 'admin-badge-muted',
};

export default function AdminReportsPage() {
  const [items, setItems] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('open');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    fetch(`/api/admin/reports-list?status=${statusFilter}&page=${page}&pageSize=${pageSize}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, statusFilter]);

  const handleAction = async (id: string, status: string) => {
    const r = await fetch('/api/admin/reports-list', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (r.ok) loadData();
  };

  return (
    <AdminPage title="گزارش‌های خطای سوالات" description="مدیریت گزارش‌های خطای کاربران">
      <div className="admin-search">
        <select className="admin-select" style={{ width: '200px' }} value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="open">باز</option>
          <option value="resolved">حل‌شده</option>
          <option value="dismissed">رد شده</option>
          <option value="">همه</option>
        </select>
      </div>

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'createdAt', label: 'زمان', render: (i) => new Date(i.createdAt).toLocaleString('fa-IR') },
          { key: 'question', label: 'سوال', render: (i) => (
            <span style={{ maxWidth: '250px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
              {i.question?.stem || '—'}
            </span>
          )},
          { key: 'reason', label: 'دلیل', render: (i) => <span className="admin-badge admin-badge-info">{REASON_LABELS[i.reason] || i.reason}</span> },
          { key: 'description', label: 'توضیح', render: (i) => i.description || '—' },
          { key: 'user', label: 'گزارش‌دهنده', render: (i) => i.user?.name || 'ناشناس' },
          { key: 'status', label: 'وضعیت', render: (i) => <span className={`admin-badge ${STATUS_BADGES[i.status]}`}>{i.status}</span> },
        ]}
        onEdit={(item) => null}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      {/* Action buttons below table */}
      <div style={{ marginTop: '1rem' }}>
        {items.map(item => (
          <div key={item.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 0', borderBottom: '1px solid var(--admin-border)' }}>
            <span style={{ flex: 1, fontSize: '12px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.question?.stem}
            </span>
            {item.status === 'open' && (
              <>
                <button className="admin-btn admin-btn-sm admin-btn-primary" onClick={() => handleAction(item.id, 'resolved')}>
                  <Check size={12} /> حل شد
                </button>
                <button className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => handleAction(item.id, 'dismissed')}>
                  <X size={12} /> رد
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </AdminPage>
  );
}
