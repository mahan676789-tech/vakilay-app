'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, SearchBar, Modal, Field } from '@/components/admin/crud';
import { Edit } from 'lucide-react';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  isBuilder: boolean;
  xp: number;
  level: number;
  coins: number;
  hearts: number;
  maxHearts: number;
  streak: number;
  freezeCount: number;
  lastActiveDate: string | null;
  createdAt: string;
  totalQuizzes: number;
  totalCorrect: number;
  totalQuestions: number;
  totalLessons: number;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminUsersPage() {
  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [editItem, setEditItem] = useState<User | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<any>({});
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), q: search });
    if (roleFilter) params.set('role', roleFilter);
    fetch(`/api/admin/users-list?${params}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, [page, search, roleFilter]);

  const handleSave = async () => {
    const r = await fetch('/api/admin/users-list', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editItem?.id, ...form }),
    });
    if (r.ok) {
      setModalOpen(false);
      setEditItem(null);
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا');
    }
  };

  return (
    <AdminPage title="مدیریت کاربران" description="فهرست کاربران، نقش‌ها، سکه، قلب، استریک">
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="جستجوی نام یا ایمیل...">
        <select className="admin-select" style={{ width: '140px' }} value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}>
          <option value="">همه نقش‌ها</option>
          <option value="USER">کاربر</option>
          <option value="ADMIN">ادمین</option>
        </select>
      </SearchBar>

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'name', label: 'نام', render: (i) => (
            <div>
              <strong>{i.name}</strong>
              <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{i.email}</div>
            </div>
          )},
          { key: 'role', label: 'نقش', render: (i) => (
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
              <span className={`admin-badge ${i.role === 'ADMIN' ? 'admin-badge-warning' : 'admin-badge-muted'}`}>
                {i.role === 'ADMIN' ? 'ادمین' : 'کاربر'}
              </span>
              {i.isBuilder && <span className="admin-badge admin-badge-info">سازنده</span>}
            </div>
          )},
          { key: 'level', label: 'سطح/XP', render: (i) => (
            <div>
              <div>سطح {toFa(i.level)}</div>
              <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{toFa(i.xp)} XP</div>
            </div>
          )},
          { key: 'coins', label: 'سکه', render: (i) => toFa(i.coins) },
          { key: 'hearts', label: 'قلب', render: (i) => `${toFa(i.hearts)}/${toFa(i.maxHearts)}` },
          { key: 'streak', label: 'استریک', render: (i) => toFa(i.streak) },
          { key: 'lastActive', label: 'آخرین فعالیت', render: (i) => i.lastActiveDate ? new Date(i.lastActiveDate).toLocaleDateString('fa-IR') : '—' },
        ]}
        onEdit={(item) => {
          setEditItem(item);
          setForm({
            role: item.role, isBuilder: item.isBuilder,
            coins: item.coins, hearts: item.hearts, maxHearts: item.maxHearts,
            streak: item.streak, freezeCount: item.freezeCount,
            xp: item.xp, level: item.level,
          });
          setModalOpen(true);
        }}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); }}
        title={`ویرایش: ${editItem?.name}`}
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSave}>ذخیره</button>
          </>
        }
      >
        <div className="admin-form-row">
          <Field label="نقش">
            <select className="admin-select" value={form.role || 'USER'} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="USER">کاربر</option>
              <option value="ADMIN">ادمین</option>
            </select>
          </Field>
          <Field label="سازنده (Builder)">
            <select className="admin-select" value={form.isBuilder ? 'true' : 'false'} onChange={(e) => setForm({ ...form, isBuilder: e.target.value === 'true' })}>
              <option value="false">خیر</option>
              <option value="true">بله</option>
            </select>
          </Field>
        </div>
        <div className="admin-form-row">
          <Field label="سکه"><input type="number" className="admin-input" value={form.coins || 0} onChange={(e) => setForm({ ...form, coins: parseInt(e.target.value, 10) })} /></Field>
          <Field label="قلب"><input type="number" className="admin-input" value={form.hearts || 0} onChange={(e) => setForm({ ...form, hearts: parseInt(e.target.value, 10) })} /></Field>
          <Field label="حداکثر قلب"><input type="number" className="admin-input" value={form.maxHearts || 5} onChange={(e) => setForm({ ...form, maxHearts: parseInt(e.target.value, 10) })} /></Field>
        </div>
        <div className="admin-form-row">
          <Field label="استریک (روز)"><input type="number" className="admin-input" value={form.streak || 0} onChange={(e) => setForm({ ...form, streak: parseInt(e.target.value, 10) })} /></Field>
          <Field label="فریز استریک"><input type="number" className="admin-input" value={form.freezeCount || 0} onChange={(e) => setForm({ ...form, freezeCount: parseInt(e.target.value, 10) })} /></Field>
          <Field label="XP"><input type="number" className="admin-input" value={form.xp || 0} onChange={(e) => setForm({ ...form, xp: parseInt(e.target.value, 10) })} /></Field>
          <Field label="سطح"><input type="number" className="admin-input" value={form.level || 1} onChange={(e) => setForm({ ...form, level: parseInt(e.target.value, 10) })} /></Field>
        </div>
      </Modal>
    </AdminPage>
  );
}
