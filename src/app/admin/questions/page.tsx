'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { CrudTable, Pagination, Modal, SearchBar, Field } from '@/components/admin/crud';
import { Plus } from 'lucide-react';

interface Question {
  id: string;
  stem: string;
  difficulty: string;
  year: string | null;
  topic: { id: string; title: string; subject: { id: string; title: string; color: string } };
  totalAnswers: number;
  correctRate: number | null;
}

interface Subject { id: string; title: string; topics: { id: string; title: string }[] }

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

const DIFFICULTIES = [
  { value: 'easy', label: 'آسان' },
  { value: 'medium', label: 'متوسط' },
  { value: 'hard', label: 'دشوار' },
];

export default function AdminQuestionsPage() {
  const [items, setItems] = useState<Question[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editItem, setEditItem] = useState<Question | null>(null);
  const [form, setForm] = useState<any>({});
  const pageSize = 20;

  const loadData = () => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page), pageSize: String(pageSize), q: search,
    });
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (difficultyFilter) params.set('difficulty', difficultyFilter);
    fetch(`/api/admin/questions-crud?${params}`)
      .then(r => r.json())
      .then(d => { setItems(d.items || []); setTotal(d.total || 0); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch('/api/subjects').then(r => r.json()).then(d => setSubjects(d.subjects || []));
  }, []);
  useEffect(() => { loadData(); }, [page, search, subjectFilter, difficultyFilter]);

  const handleSave = async () => {
    const method = editItem ? 'PUT' : 'POST';
    const body = { ...form, id: editItem?.id };
    const r = await fetch('/api/admin/questions-crud', {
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

  const handleDelete = async (item: Question) => {
    if (!confirm('حذف سوال؟')) return;
    const r = await fetch('/api/admin/questions-crud', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id }),
    });
    if (r.ok) loadData();
  };

  const openCreate = () => {
    setEditItem(null);
    setForm({
      topicId: subjects[0]?.topics[0]?.id || '', stem: '',
      choice1: '', choice2: '', choice3: '', choice4: '',
      correctChoice: 1, explanation: '', hint: '',
      difficulty: 'medium', year: '', tags: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: Question) => {
    setEditItem(item);
    // Need to fetch full question to get choices
    fetch(`/api/practice/search?q=${encodeURIComponent(item.stem.slice(0, 20))}&limit=1`)
      .then(r => r.json())
      .then(d => {
        const q = d.questions?.[0];
        if (q) {
          setForm({
            topicId: q.topic?.id || '',
            stem: q.stem,
            choice1: q.choices[0], choice2: q.choices[1], choice3: q.choices[2], choice4: q.choices[3],
            correctChoice: q.correctChoice,
            explanation: q.explanation, hint: q.hint || '',
            difficulty: q.difficulty, year: q.year || '', tags: q.tags || '',
          });
        }
      });
    setModalOpen(true);
  };

  return (
    <AdminPage
      title="مدیریت سوالات"
      description="همه سوالات با آمار عملکرد"
      actions={<button className="admin-btn admin-btn-primary" onClick={openCreate}><Plus size={14} /> سوال جدید</button>}
    >
      <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="جستجوی متن سوال...">
        <select className="admin-select" style={{ width: '160px' }} value={subjectFilter} onChange={(e) => { setSubjectFilter(e.target.value); setPage(1); }}>
          <option value="">همه دروس</option>
          {subjects.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        <select className="admin-select" style={{ width: '120px' }} value={difficultyFilter} onChange={(e) => { setDifficultyFilter(e.target.value); setPage(1); }}>
          <option value="">همه سطوح</option>
          {DIFFICULTIES.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
        </select>
      </SearchBar>

      <CrudTable
        items={items}
        loading={loading}
        columns={[
          { key: 'stem', label: 'متن سوال', render: (i) => <span style={{ maxWidth: '300px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>{i.stem}</span> },
          { key: 'subject', label: 'درس', render: (i) => <span className="admin-badge admin-badge-info">{i.topic?.subject?.title || '—'}</span> },
          { key: 'difficulty', label: 'سختی', render: (i) => {
            const cls = i.difficulty === 'easy' ? 'admin-badge-success' : i.difficulty === 'hard' ? 'admin-badge-danger' : 'admin-badge-warning';
            const lbl = DIFFICULTIES.find(d => d.value === i.difficulty)?.label || i.difficulty;
            return <span className={`admin-badge ${cls}`}>{lbl}</span>;
          }},
          { key: 'year', label: 'سال', render: (i) => i.year ? toFa(i.year) : '—' },
          { key: 'answers', label: 'پاسخ‌ها', render: (i) => toFa(i.totalAnswers) },
          { key: 'correctRate', label: 'درصد درست', render: (i) => {
            if (i.correctRate === null) return <span style={{ color: 'var(--admin-muted)' }}>—</span>;
            const cls = i.correctRate >= 70 ? 'admin-badge-success' : i.correctRate >= 40 ? 'admin-badge-warning' : 'admin-badge-danger';
            return <span className={`admin-badge ${cls}`}>{toFa(i.correctRate)}٪</span>;
          }},
        ]}
        onEdit={openEdit}
        onDelete={handleDelete}
      />

      <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditItem(null); }}
        title={editItem ? 'ویرایش سوال' : 'سوال جدید'}
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setModalOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSave}>ذخیره</button>
          </>
        }
      >
        <Field label="مبحث">
          <select className="admin-select" value={form.topicId || ''} onChange={(e) => setForm({ ...form, topicId: e.target.value })}>
            {subjects.flatMap(s => s.topics?.map(t => <option key={t.id} value={t.id}>{s.title} - {t.title}</option>) || [])}
          </select>
        </Field>
        <Field label="متن سوال">
          <textarea className="admin-textarea" value={form.stem || ''} onChange={(e) => setForm({ ...form, stem: e.target.value })} />
        </Field>
        <div className="admin-form-row">
          <Field label="گزینه ۱"><input className="admin-input" value={form.choice1 || ''} onChange={(e) => setForm({ ...form, choice1: e.target.value })} /></Field>
          <Field label="گزینه ۲"><input className="admin-input" value={form.choice2 || ''} onChange={(e) => setForm({ ...form, choice2: e.target.value })} /></Field>
        </div>
        <div className="admin-form-row">
          <Field label="گزینه ۳"><input className="admin-input" value={form.choice3 || ''} onChange={(e) => setForm({ ...form, choice3: e.target.value })} /></Field>
          <Field label="گزینه ۴"><input className="admin-input" value={form.choice4 || ''} onChange={(e) => setForm({ ...form, choice4: e.target.value })} /></Field>
        </div>
        <div className="admin-form-row">
          <Field label="پاسخ درست">
            <select className="admin-select" value={form.correctChoice || 1} onChange={(e) => setForm({ ...form, correctChoice: parseInt(e.target.value, 10) })}>
              {[1,2,3,4].map(n => <option key={n} value={n}>گزینه {toFa(n)}</option>)}
            </select>
          </Field>
          <Field label="سختی">
            <select className="admin-select" value={form.difficulty || 'medium'} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
              {DIFFICULTIES.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </Field>
          <Field label="سال آزمون"><input className="admin-input" value={form.year || ''} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="۱۴۰۲" /></Field>
        </div>
        <Field label="تحلیل / تشریح پاسخ">
          <textarea className="admin-textarea" value={form.explanation || ''} onChange={(e) => setForm({ ...form, explanation: e.target.value })} />
        </Field>
        <Field label="راهنمایی (اختیاری)">
          <input className="admin-input" value={form.hint || ''} onChange={(e) => setForm({ ...form, hint: e.target.value })} />
        </Field>
        <Field label="برچسب‌ها (با کاما جدا کنید)">
          <input className="admin-input" value={form.tags || ''} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
        </Field>
      </Modal>
    </AdminPage>
  );
}
