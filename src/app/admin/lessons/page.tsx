'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, Modal, SearchBar, Field } from '@/components/admin/crud';
import { Plus } from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  description: string;
  order: number;
  subjectId: string;
  subject?: { title: string; color: string };
  lesson: { id: string; duration: number; updatedAt: string; contentLength: number; contentPreview: string } | null;
  questionCount: number;
}

interface Subject { id: string; title: string; }

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminLessonsPage() {
  const [items, setItems] = useState<Lesson[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Lesson | null>(null);
  const [lessonContent, setLessonContent] = useState('');
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page), pageSize: String(pageSize), q: search,
    });
    if (subjectFilter) params.set('subjectId', subjectFilter);
    fetch(`/api/admin/lessons-crud?${params}`)
      .then(r => r.json())
      .then(d => {
        setItems(d.items || []);
        setTotal(d.total || 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch('/api/subjects').then(r => r.json()).then(d => setSubjects(d.subjects || []));
  }, []);
  useEffect(() => { loadData(); }, [page, search, subjectFilter]);

  const handleSave = async (data: any) => {
    const method = editItem ? 'PUT' : 'POST';
    const body = { ...data, id: editItem?.id, lessonContent };
    const r = await fetch('/api/admin/lessons-crud', {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      setModalOpen(false);
      setEditItem(null);
      setLessonContent('');
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا');
    }
  };

  const handleDelete = async (item: Lesson) => {
    if (!confirm(`حذف "${item.title}"؟`)) return;
    const r = await fetch('/api/admin/lessons-crud', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (r.ok) loadData();
  };

  return (
    <AdminPage
      title="درس‌نامه‌ها"
      description="مدیریت مباحث و درس‌نامه‌ها"
      actions={
        <button className="admin-btn admin-btn-primary" onClick={() => { setEditItem(null); setLessonContent(''); setModalOpen(true); }}>
          <Plus size={14} /> مبحث جدید
        </button>
      }
    >
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="جستجو...">
        <select
          className="admin-select"
          style={{ width: '200px' }}
          value={subjectFilter}
          onChange={(e) => { setSubjectFilter(e.target.value); setPage(1); }}
        >
          <option value="">همه دروس</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </SearchBar>

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'subject', label: 'درس', render: (i) => <span className="admin-badge admin-badge-info">{i.subject?.title || '—'}</span> },
          { key: 'title', label: 'عنوان مبحث', render: (i) => <strong>{i.title}</strong> },
          { key: 'lesson', label: 'درس‌نامه', render: (i) => i.lesson ? (
            <span>
              <span className="admin-badge admin-badge-success">دارد</span>
              <span style={{ fontSize: '11px', color: 'var(--admin-muted)', marginRight: '0.5rem' }}>
                {toFa(i.lesson.contentLength)} نویسه · {toFa(i.lesson.duration)} دقیقه
              </span>
            </span>
          ) : <span className="admin-badge admin-badge-muted">ندارد</span> },
          { key: 'questions', label: 'سوالات', render: (i) => toFa(i.questionCount) },
          { key: 'updatedAt', label: 'آخرین ویرایش', render: (i) => i.lesson ? new Date(i.lesson.updatedAt).toLocaleDateString('fa-IR') : '—' },
        ]}
        onEdit={(item) => {
          setEditItem(item);
          setLessonContent(item.lesson?.contentPreview || '');
          setModalOpen(true);
        }}
        onDelete={handleDelete}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <LessonModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); setLessonContent(''); }}
        item={editItem}
        subjects={subjects}
        lessonContent={lessonContent}
        onLessonContentChange={setLessonContent}
        onSave={handleSave}
      />
    </AdminPage>
  );
}

function LessonModal({
  open, onClose, item, subjects, lessonContent, onLessonContentChange, onSave,
}: {
  open: boolean;
  onClose: () => void;
  item: Lesson | null;
  subjects: Subject[];
  lessonContent: string;
  onLessonContentChange: (v: string) => void;
  onSave: (data: any) => void;
}) {
  const [form, setForm] = useState<any>({});

  useEffect(() => {
    if (item) {
      setForm({
        subjectId: item.subjectId, title: item.title, description: item.description, order: item.order,
        lessonDuration: item.lesson?.duration || 10,
      });
      onLessonContentChange(item.lesson?.contentPreview || '');
    } else {
      setForm({ subjectId: subjects[0]?.id || '', title: '', description: '', order: 0, lessonDuration: 10 });
      onLessonContentChange('');
    }
  }, [item, open, subjects]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={item ? 'ویرایش مبحث' : 'مبحث جدید'}
      footer={
        <>
          <button className="admin-btn admin-btn-secondary" onClick={onClose}>انصراف</button>
          <button className="admin-btn admin-btn-primary" onClick={() => onSave(form)}>ذخیره</button>
        </>
      }
    >
      <div className="admin-form-row">
        <Field label="درس">
          <select className="admin-select" value={form.subjectId || ''} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
            {subjects.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </Field>
        <Field label="ترتیب">
          <input type="number" className="admin-input" value={form.order || 0} onChange={(e) => setForm({ ...form, order: parseInt(e.target.value, 10) })} />
        </Field>
      </div>
      <Field label="عنوان مبحث">
        <input className="admin-input" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} />
      </Field>
      <Field label="توضیح کوتاه">
        <input className="admin-input" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </Field>
      <Field label="مدت تخمینی (دقیقه)">
        <input type="number" className="admin-input" value={form.lessonDuration || 10} onChange={(e) => setForm({ ...form, lessonDuration: parseInt(e.target.value, 10) })} />
      </Field>
      <Field label="متن درس‌نامه (Markdown)">
        <textarea
          className="admin-textarea"
          style={{ minHeight: '200px', fontFamily: 'monospace', fontSize: '12px' }}
          value={lessonContent}
          onChange={(e) => onLessonContentChange(e.target.value)}
          placeholder="# سرتیتر...&#10;&#10;متن پاراگراف..."
        />
      </Field>
    </Modal>
  );
}
