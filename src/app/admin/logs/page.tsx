'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, SearchBar } from '@/components/admin/crud';

interface LogEntry {
  id: string;
  adminId: string;
  adminName: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const ACTION_LABELS: Record<string, string> = {
  create: 'ایجاد',
  update: 'ویرایش',
  delete: 'حذف',
  bulk_update: 'ویرایش انبوه',
  backup: 'پشتیبان‌گیری',
  restore: 'بازگردانی',
  approve: 'تایید',
  reject: 'رد',
};

const ACTION_BADGES: Record<string, string> = {
  create: 'admin-badge-success',
  update: 'admin-badge-info',
  delete: 'admin-badge-danger',
  bulk_update: 'admin-badge-warning',
  backup: 'admin-badge-muted',
  restore: 'admin-badge-warning',
  approve: 'admin-badge-success',
  reject: 'admin-badge-danger',
};

export default function AdminLogsPage() {
  const [items, setItems] = useState<LogEntry[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 50;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: search });
    if (actionFilter) params.set('action', actionFilter);
    fetch(`/api/admin/logs?${params}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setTotal(d.total || 0); setActions(d.actions || []); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, search, actionFilter]);

  return (
    <AdminPage
      title="لاگ تغییرات"
      description="هر تغییر مدیریتی: چه چیزی، چه زمانی، توسط چه کسی"
    >
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="جستجوی نام ادمین، نوع موجودیت...">
        <select
          className="admin-select"
          style={{ width: '160px' }}
          value={actionFilter}
          onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
        >
          <option value="">همه عملیات</option>
          {actions.map(a => <option key={a} value={a}>{ACTION_LABELS[a] || a}</option>)}
        </select>
      </SearchBar>

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'createdAt', label: 'زمان', render: (i) => new Date(i.createdAt).toLocaleString('fa-IR') },
          { key: 'adminName', label: 'ادمین', render: (i) => <strong>{i.adminName}</strong> },
          { key: 'action', label: 'عملیات', render: (i) => (
            <span className={`admin-badge ${ACTION_BADGES[i.action] || 'admin-badge-muted'}`}>
              {ACTION_LABELS[i.action] || i.action}
            </span>
          )},
          { key: 'entityType', label: 'نوع', render: (i) => <code style={{ fontSize: '11px' }}>{i.entityType}</code> },
          { key: 'entityId', label: 'شناسه', render: (i) => i.entityId ? <code style={{ fontSize: '10px' }}>{i.entityId.slice(0, 8)}...</code> : '—' },
          { key: 'details', label: 'جزئیات', render: (i) => i.details ? (
            <span style={{ fontSize: '11px', color: 'var(--admin-muted)', maxWidth: '300px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>
              {i.details}
            </span>
          ) : '—' },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
    </AdminPage>
  );
}
