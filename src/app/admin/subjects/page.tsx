'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, Modal, SearchBar, Field } from '@/components/admin/crud';
import { Plus } from 'lucide-react';

interface Subject {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  createdAt: string;
  _count?: { topics: number };
}

const ICONS = ['scale', 'gavel', 'scroll-text', 'shield-alert', 'briefcase', 'landmark', 'book-open', 'globe', 'brain', 'target'];
const COLORS = ['emerald', 'rose', 'amber', 'violet', 'sky', 'teal', 'orange', 'fuchsia', 'slate'];

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminSubjectsPage() {
  const [items, setItems] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Subject | null>(null);
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      q: search,
    });
    fetch(`/api/admin/subjects?${params}`)
      .then(r => r.json())
      .then(d => {
        setItems(d.items || []);
        setTotal(d.total || 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, search]);

  const handleSave = async (data: Partial<Subject>) => {
    const method = editItem ? 'PUT' : 'POST';
    const body = editItem ? { ...data, id: editItem.id } : data;
    const r = await fetch('/api/admin/subjects', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      setModalOpen(false);
      setEditItem(null);
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا در ذخیره‌سازی');
    }
  };

  const handleDelete = async (item: Subject) => {
    const r = await fetch('/api/admin/subjects', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (r.ok) loadData();
    else alert('خطا در حذف');
  };

  return (
    <AdminPage
      title="مدیریت دروس"
      description="دروس اصلی آزمون وکالت"
      actions={
        <button
          className="admin-btn admin-btn-primary"
          onClick={() => { setEditItem(null); setModalOpen(true); }}
        >
          <Plus size={14} /> درس جدید
        </button>
      }
    >
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="جستجوی درس..." />

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'order', label: 'ترتیب', render: (i) => <span style={{ fontFamily: 'monospace' }}>{toFa(i.order)}</span> },
          { key: 'title', label: 'عنوان', render: (i) => <strong>{i.title}</strong> },
          { key: 'slug', label: 'شناسه', render: (i) => <code style={{ fontSize: '11px' }}>{i.slug}</code> },
          { key: 'icon', label: 'آیکون', render: (i) => <span className="admin-badge admin-badge-info">{i.icon}</span> },
          { key: 'color', label: 'رنگ', render: (i) => <span className="admin-badge admin-badge-info">{i.color}</span> },
          { key: 'topics', label: 'مباحث', render: (i) => toFa(i._count?.topics || 0) },
        ]}
        onEdit={(item) => { setEditItem(item); setModalOpen(true); }}
        onDelete={handleDelete}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <SubjectModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); }}
        item={editItem}
        onSave={handleSave}
      />
    </AdminPage>
  );
}

function SubjectModal({
  open, onClose, item, onSave,
}: {
  open: boolean;
  onClose: () => void;
  item: Subject | null;
  onSave: (data: Partial<Subject>) => void;
}) {
  const [form, setForm] = useState<Partial<Subject>>({});

  useEffect(() => {
    if (item) setForm(item);
    else setForm({ slug: '', title: '', description: '', icon: 'scale', color: 'emerald', order: 0 });
  }, [item, open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item ? 'ویرایش درس' : 'درس جدید'}
      footer={
        <>
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>انصراف</button>
          <button className="admin-btn admin-btn-primary" onClick={() => onSave(form)}>ذخیره</button>
        </>
      }
    >
      <div className="admin-form-row">
        <Field label="عنوان">
          <input
            className="admin-input"
            value={form.title || ''}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
        </Field>
        <Field label="شناسه (slug)">
          <input
            className="admin-input"
            value={form.slug || ''}
            onChange={(e) => setForm({ ...form, slug: e.target.value })}
            placeholder="civil-law"
            dir="ltr"
          />
        </Field>
      </div>
      <Field label="توضیحات">
        <textarea
          className="admin-textarea"
          value={form.description || ''}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
      </Field>
      <div className="admin-form-row">
        <Field label="آیکون">
          <select
            className="admin-select"
            value={form.icon || ''}
            onChange={(e) => setForm({ ...form, icon: e.target.value })}
          >
            {ICONS.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
        </Field>
        <Field label="رنگ">
          <select
            className="admin-select"
            value={form.color || ''}
            onChange={(e) => setForm({ ...form, color: e.target.value })}
          >
            {COLORS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="ترتیب">
          <input
            type="number"
            className="admin-input"
            value={form.order || 0}
            onChange={(e) => setForm({ ...form, order: parseInt(e.target.value, 10) })}
          />
        </Field>
      </div>
    </Modal>
  );
}
