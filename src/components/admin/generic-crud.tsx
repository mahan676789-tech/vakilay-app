'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Modal, Field } from '@/components/admin/crud';
import { Plus } from 'lucide-react';

export interface GenericField {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'select' | 'boolean';
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
}

export interface GenericColumn {
  key: string;
  label: string;
  render?: (item: any) => React.ReactNode;
}

interface GenericCrudProps {
  title: string;
  description: string;
  apiPath: string; // e.g. '/api/admin/missions-crud'
  columns: GenericColumn[];
  fields: GenericField[];
  defaultForm?: Record<string, any>;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export function GenericCrud({ title, description, apiPath, columns, fields, defaultForm }: GenericCrudProps) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<any | null>(null);
  const [form, setForm] = useState<any>(defaultForm || {});

  const loadData = () => {
    setLoading(true);
    fetch(apiPath)
      .then(r => r.json())
      .then(d => setItems(d.items || d))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleSave = async () => {
    // Validate required fields
    for (const f of fields) {
      if (f.required && !form[f.key]) {
        alert(`فیلد "${f.label}" الزامی است`);
        return;
      }
    }
    const method = editItem ? 'PUT' : 'POST';
    const body = editItem ? { ...form, id: editItem.id } : form;
    const r = await fetch(apiPath, {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      setModalOpen(false);
      setEditItem(null);
      setForm(defaultForm || {});
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا');
    }
  };

  const handleDelete = async (item: any) => {
    if (!confirm('حذف این مورد؟')) return;
    const r = await fetch(apiPath, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (r.ok) loadData();
  };

  return (
    <AdminPage
      title={title}
      description={description}
      actions={
        <button
          className="admin-btn admin-btn-primary"
          onClick={() => { setEditItem(null); setForm(defaultForm || {}); setModalOpen(true); }}
        >
          <Plus size={14} /> مورد جدید
        </button>
      }
    >
      <CrudTable
        items={items}
        loading={loading}
        columns={columns}
        onEdit={(item) => {
          setEditItem(item);
          const formFromItem = { ...defaultForm, ...item };
          setForm(formFromItem);
          setModalOpen(true);
        }}
        onDelete={handleDelete}
      />

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); }}
        title={editItem ? 'ویرایش' : 'مورد جدید'}
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSave}>ذخیره</button>
          </>
        }
      >
        <div className="admin-form-row">
          {fields.map(f => (
            <div key={f.key} className="admin-field">
              <label className="admin-label">
                {f.label}{f.required && <span style={{ color: 'var(--admin-danger)' }}> *</span>}
              </label>
              {f.type === 'textarea' ? (
                <textarea className="admin-textarea" value={form[f.key] || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
              ) : f.type === 'select' ? (
                <select className="admin-select" value={form[f.key] || ''} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}>
                  {f.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'boolean' ? (
                <select className="admin-select" value={form[f.key] ? 'true' : 'false'} onChange={(e) => setForm({ ...form, [f.key]: e.target.value === 'true' })}>
                  <option value="false">خیر</option>
                  <option value="true">بله</option>
                </select>
              ) : (
                <input
                  type={f.type === 'number' ? 'number' : 'text'}
                  className="admin-input"
                  value={form[f.key] || ''}
                  onChange={(e) => setForm({ ...form, [f.key]: f.type === 'number' ? parseInt(e.target.value, 10) || 0 : e.target.value })}
                />
              )}
            </div>
          ))}
        </div>
      </Modal>
    </AdminPage>
  );
}
