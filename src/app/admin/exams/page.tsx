'use client';

import { GenericCrud } from '@/components/admin/generic-crud';

const SCORING_RULES = [
  { value: 'standard', label: 'استاندارد (۱:۳)' },
  { value: 'lenient', label: 'آسان‌گیر (۱:۴)' },
  { value: 'strict', label: 'سخت‌گیر (۱:۲)' },
];

export default function AdminExamsPage() {
  return (
    <GenericCrud
      title="آزمون‌ها و آزمون‌های گذشته"
      description="قالب‌های آزمون شبیه‌ساز و آزمون‌های گذشته سال‌ها"
      apiPath="/api/admin/exam-templates"
      defaultForm={{
        title: '', description: '', questionCount: 30, durationMin: 60,
        scoringRule: 'standard', isPublished: false, examYear: '', examSession: '',
      }}
      columns={[
        { key: 'title', label: 'عنوان', render: (i) => <strong>{i.title}</strong> },
        { key: 'examYear', label: 'سال', render: (i) => i.examYear || '—' },
        { key: 'questionCount', label: 'تعداد سوال' },
        { key: 'durationMin', label: 'مدت (دقیقه)' },
        { key: 'scoringRule', label: 'قاعده نمره', render: (i) => <span className="admin-badge admin-badge-info">{i.scoringRule}</span> },
        { key: 'isPublished', label: 'منتشر شده', render: (i) => i.isPublished ? <span className="admin-badge admin-badge-success">بله</span> : <span className="admin-badge admin-badge-muted">خیر</span> },
      ]}
      fields={[
        { key: 'title', label: 'عنوان', required: true },
        { key: 'description', label: 'توضیح', type: 'textarea' },
        { key: 'questionCount', label: 'تعداد سوال', type: 'number' },
        { key: 'durationMin', label: 'مدت (دقیقه)', type: 'number' },
        { key: 'scoringRule', label: 'قاعده نمره‌دهی', type: 'select', options: SCORING_RULES },
        { key: 'examYear', label: 'سال آزمون (اختیاری)' },
        { key: 'examSession', label: 'ماه آزمون (اختیاری)' },
        { key: 'isPublished', label: 'منتشر شده', type: 'boolean' },
      ]}
    />
  );
}
