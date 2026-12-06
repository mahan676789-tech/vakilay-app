'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, Modal, Field } from '@/components/admin/crud';
import { Send, Bell } from 'lucide-react';

interface Notification {
  id: string;
  userId: string | null;
  title: string;
  message: string;
  type: string;
  readAt: string | null;
  createdAt: string;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const TYPE_LABELS: Record<string, { label: string; cls: string }> = {
  info: { label: 'اطلاع', cls: 'admin-badge-info' },
  success: { label: 'موفقیت', cls: 'admin-badge-success' },
  warning: { label: 'هشدار', cls: 'admin-badge-warning' },
  error: { label: 'خطا', cls: 'admin-badge-danger' },
};

export default function AdminNotificationsPage() {
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ title: '', message: '', type: 'info', userId: '' });
  const [sending, setSending] = useState(false);
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    fetch(`/api/admin/notifications?page=${page}&pageSize=${pageSize}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page]);

  const handleSend = async () => {
    if (!form.title || !form.message) { alert('عنوان و متن الزامی است'); return; }
    setSending(true);
    const r = await fetch('/api/admin/notifications', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (r.ok) {
      const result = await r.json();
      alert(result.sentTo === 'all'
        ? `نوتیفیکیشن به همه ${toFa(result.count)} کاربر ارسال شد`
        : 'نوتیفیکیشن ارسال شد'
      );
      setModalOpen(false);
      setForm({ title: '', message: '', type: 'info', userId: '' });
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا در ارسال');
    }
    setSending(false);
  };

  return (
    <AdminPage
      title="نوتیفیکیشن"
      description="ارسال پیام دستی به همه کاربران یا یک کاربر مشخص"
      actions={
        <button className="admin-btn admin-btn-primary" onClick={() => setModalOpen(true)}>
          <Send size={14} /> نوتیفیکیشن جدید
        </button>
      }
    >
      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'createdAt', label: 'زمان', render: (i) => new Date(i.createdAt).toLocaleString('fa-IR') },
          { key: 'title', label: 'عنوان', render: (i) => <strong>{i.title}</strong> },
          { key: 'message', label: 'متن', render: (i) => (
            <span style={{ maxWidth: '300px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{i.message}</span>
          )},
          { key: 'type', label: 'نوع', render: (i) => {
            const t = TYPE_LABELS[i.type] || TYPE_LABELS.info;
            return <span className={`admin-badge ${t.cls}`}>{t.label}</span>;
          }},
          { key: 'userId', label: 'گیرنده', render: (i) => i.userId ? <code style={{ fontSize: '10px' }}>{i.userId.slice(0, 8)}...</code> : <span className="admin-badge admin-badge-info">همه</span> },
          { key: 'readAt', label: 'وضعیت', render: (i) => i.readAt ? <span className="admin-badge admin-badge-success">خوانده شده</span> : <span className="admin-badge admin-badge-muted">جدید</span> },
        ]}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="ارسال نوتیفیکیشن"
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSend} disabled={sending}>
              {sending ? 'در حال ارسال...' : <><Bell size={14} /> ارسال</>}
            </button>
          </>
        }
      >
        <Field label="عنوان">
          <input className="admin-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="متن پیام">
          <textarea className="admin-textarea" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        </Field>
        <div className="admin-form-row">
          <Field label="نوع">
            <select className="admin-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="info">اطلاع</option>
              <option value="success">موفقیت</option>
              <option value="warning">هشدار</option>
              <option value="error">خطا</option>
            </select>
          </Field>
          <Field label="گیرنده (خالی = همه)">
            <input
              className="admin-input"
              value={form.userId}
              onChange={(e) => setForm({ ...form, userId: e.target.value })}
              placeholder="شناسه کاربر — خالی = همه"
              dir="ltr"
            />
          </Field>
        </div>
      </Modal>
    </AdminPage>
  );
}
