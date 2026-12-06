'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, Modal, SearchBar, Field } from '@/components/admin/crud';
import { Plus } from 'lucide-react';

interface LegalDoc {
  id: string;
  lawSlug: string;
  lawTitle: string;
  articleNumber: string;
  title: string | null;
  content: string;
  category: string | null;
  tags: string | null;
  createdAt: string;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const KNOWN_LAWS = [
  { slug: 'civil-code', title: 'قانون مدنی' },
  { slug: 'penal-code', title: 'قانون مجازات اسلامی' },
  { slug: 'commercial-code', title: 'قانون تجارت' },
  { slug: 'civil-procedure', title: 'آیین دادرسی مدنی' },
  { slug: 'criminal-procedure', title: 'آیین دادرسی کیفری' },
  { slug: 'constitution', title: 'قانون اساسی' },
];

export default function AdminLegalPage() {
  const [items, setItems] = useState<LegalDoc[]>([]);
  const [laws, setLaws] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [lawFilter, setLawFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<LegalDoc | null>(null);
  const [form, setForm] = useState<any>({});
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: search });
    if (lawFilter) params.set('lawSlug', lawFilter);
    fetch(`/api/admin/legal-crud?${params}`)
      .then(r => r.json())
      .then(d => {
        setItems(d.items || []);
        setTotal(d.total || 0);
        setLaws(d.laws || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, search, lawFilter]);

  const handleSave = async () => {
    const method = editItem ? 'PUT' : 'POST';
    const body = { ...form, id: editItem?.id };
    const r = await fetch('/api/admin/legal-crud', {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      setModalOpen(false);
      setEditItem(null);
      setForm({});
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا');
    }
  };

  const handleDelete = async (item: LegalDoc) => {
    if (!confirm(`حذف ماده ${item.articleNumber} از ${item.lawTitle}؟`)) return;
    const r = await fetch('/api/admin/legal-crud', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (r.ok) loadData();
  };

  return (
    <AdminPage
      title="مواد قانون"
      description="متن مواد قانونی مرجع"
      actions={
        <button className="admin-btn admin-btn-primary" onClick={() => {
          setEditItem(null);
          setForm({ lawSlug: KNOWN_LAWS[0].slug, lawTitle: KNOWN_LAWS[0].title, articleNumber: '', title: '', content: '', category: '', tags: '' });
          setModalOpen(true);
        }}>
          <Plus size={14} /> ماده جدید
        </button>
      }
    >
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="جستجوی متن ماده...">
        <select className="admin-select" style={{ width: '200px' }} value={lawFilter} onChange={(e) => { setLawFilter(e.target.value); setPage(1); }}>
          <option value="">همه قوانین</option>
          {laws.map(l => <option key={l.slug} value={l.slug}>{l.title} ({toFa(l.count)})</option>)}
        </select>
      </SearchBar>

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'lawTitle', label: 'قانون', render: (i) => <span className="admin-badge admin-badge-info">{i.lawTitle}</span> },
          { key: 'articleNumber', label: 'ماده', render: (i) => <strong>ماده {toFa(i.articleNumber)}</strong> },
          { key: 'title', label: 'عنوان', render: (i) => i.title || '—' },
          { key: 'category', label: 'دسته', render: (i) => i.category ? <span className="admin-badge admin-badge-muted">{i.category}</span> : '—' },
          { key: 'content', label: 'متن', render: (i) => <span style={{ maxWidth: '300px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{i.content}</span> },
        ]}
        onEdit={(item) => {
          setEditItem(item);
          setForm({ ...item });
          setModalOpen(true);
        }}
        onDelete={handleDelete}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); }}
        title={editItem ? 'ویرایش ماده' : 'ماده جدید'}
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSave}>ذخیره</button>
          </>
        }
      >
        <div className="admin-form-row">
          <Field label="قانون">
            <select
              className="admin-select"
              value={form.lawSlug || ''}
              onChange={(e) => {
                const law = KNOWN_LAWS.find(l => l.slug === e.target.value);
                setForm({ ...form, lawSlug: e.target.value, lawTitle: law?.title || form.lawTitle });
              }}
            >
              {KNOWN_LAWS.map(l => <option key={l.slug} value={l.slug}>{l.title}</option>)}
            </select>
          </Field>
          <Field label="شماره ماده">
            <input className="admin-input" value={form.articleNumber || ''} onChange={(e) => setForm({ ...form, articleNumber: e.target.value })} placeholder="۱۹۰" />
          </Field>
        </div>
        <Field label="عنوان (اختیاری)">
          <input className="admin-input" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="متن کامل ماده">
          <textarea className="admin-textarea" style={{ minHeight: '150px' }} value={form.content || ''} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        </Field>
        <div className="admin-form-row">
          <Field label="دسته (اختیاری)">
            <input className="admin-input" value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          </Field>
          <Field label="برچسب‌ها (با کاما)">
            <input className="admin-input" value={form.tags || ''} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </AdminPage>
  );
}
