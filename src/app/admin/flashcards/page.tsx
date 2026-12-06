'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Modal, Field, SearchBar } from '@/components/admin/crud';
import { Plus } from 'lucide-react';

interface Flashcard {
  id: string;
  front: string;
  back: string;
  subjectId: string | null;
  isGlobal: boolean;
  ease: number;
  interval: number;
  repetitions: number;
  createdAt: string;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminFlashcardsPage() {
  const [items, setItems] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Flashcard | null>(null);
  const [form, setForm] = useState<any>({});

  const loadData = () => {
    setLoading(true);
    fetch(`/api/admin/flashcards-crud?q=${search}`)
      .then(r => r.json())
      .then(d => setItems(d.items || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [search]);

  const handleSave = async () => {
    const method = editItem ? 'PUT' : 'POST';
    const body = { ...form, id: editItem?.id };
    const r = await fetch('/api/admin/flashcards-crud', {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) { setModalOpen(false); setEditItem(null); setForm({}); loadData(); }
    else { const err = await r.json(); alert(err.error || 'خطا'); }
  };

  const handleDelete = async (item: Flashcard) => {
    if (!confirm('حذف فلش‌کارت؟')) return;
    const r = await fetch('/api/admin/flashcards-crud', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (r.ok) loadData();
  };

  return (
    <AdminPage
      title="فلش‌کارت‌های سراسری"
      description="فلش‌کارت‌های آماده برای همه کاربران"
      actions={
        <button className="admin-btn admin-btn-primary" onClick={() => { setEditItem(null); setForm({ front: '', back: '', isGlobal: true }); setModalOpen(true); }}>
          <Plus size={14} /> فلش‌کارت جدید
        </button>
      }
    >
      <SearchBar value={search} onChange={setSearch} placeholder="جستجوی فلش‌کارت..." />

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'front', label: 'روی کارت', render: (i) => <span style={{ maxWidth: '200px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{i.front}</span> },
          { key: 'back', label: 'پشت کارت', render: (i) => <span style={{ maxWidth: '200px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{i.back}</span> },
          { key: 'isGlobal', label: 'سراسری', render: (i) => i.isGlobal ? <span className="admin-badge admin-badge-success">بله</span> : <span className="admin-badge admin-badge-muted">خیر</span> },
          { key: 'repetitions', label: 'تکرار', render: (i) => toFa(i.repetitions) },
          { key: 'createdAt', label: 'ساخته‌شده', render: (i) => new Date(i.createdAt).toLocaleDateString('fa-IR') },
        ]}
        onEdit={(item) => { setEditItem(item); setForm(item); setModalOpen(true); }}
        onDelete={handleDelete}
      />

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); }}
        title={editItem ? 'ویرایش فلش‌کارت' : 'فلش‌کارت جدید'}
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSave}>ذخیره</button>
          </>
        }
      >
        <Field label="روی کارت (سوال)">
          <textarea className="admin-textarea" value={form.front || ''} onChange={(e) => setForm({ ...form, front: e.target.value })} />
        </Field>
        <Field label="پشت کارت (جواب)">
          <textarea className="admin-textarea" value={form.back || ''} onChange={(e) => setForm({ ...form, back: e.target.value })} />
        </Field>
        <Field label="سراسری (برای همه کاربران)">
          <select className="admin-select" value={form.isGlobal ? 'true' : 'false'} onChange={(e) => setForm({ ...form, isGlobal: e.target.value === 'true' })}>
            <option value="true">بله</option>
            <option value="false">خیر</option>
          </select>
        </Field>
      </Modal>
    </AdminPage>
  );
}
