'use client';

import { GenericCrud } from '@/components/admin/generic-crud';

const CATEGORIES = [
  { value: 'morning', label: 'صبح' },
  { value: 'exam', label: 'آزمون' },
  { value: 'streak', label: 'استریک' },
  { value: 'general', label: 'عمومی' },
];

export default function AdminQuotesPage() {
  return (
    <GenericCrud
      title="جمله‌های انگیزشی"
      description="جمله‌هایی که در داشبورد کاربر نمایش داده می‌شوند"
      apiPath="/api/admin/quotes-crud"
      defaultForm={{ text: '', author: '', isActive: true, category: 'general' }}
      columns={[
        { key: 'text', label: 'متن', render: (i) => <span style={{ maxWidth: '300px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'middle' }}>"{i.text}"</span> },
        { key: 'author', label: 'نویسنده', render: (i) => i.author || '—' },
        { key: 'category', label: 'دسته', render: (i) => i.category ? <span className="admin-badge admin-badge-info">{i.category}</span> : '—' },
        { key: 'isActive', label: 'فعال', render: (i) => i.isActive ? <span className="admin-badge admin-badge-success">بله</span> : <span className="admin-badge admin-badge-muted">خیر</span> },
      ]}
      fields={[
        { key: 'text', label: 'متن جمله', type: 'textarea', required: true },
        { key: 'author', label: 'نویسنده (اختیاری)' },
        { key: 'category', label: 'دسته', type: 'select', options: CATEGORIES },
        { key: 'isActive', label: 'فعال', type: 'boolean' },
      ]}
    />
  );
}
