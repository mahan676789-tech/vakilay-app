'use client';

import { GenericCrud } from '@/components/admin/generic-crud';

const REQUIREMENTS = [
  { value: 'read_lessons', label: 'تعداد درس خوانده‌شده' },
  { value: 'streak', label: 'طول استریک' },
  { value: 'total_questions', label: 'کل سوالات پاسخ‌داده‌شده' },
  { value: 'total_correct', label: 'کل پاسخ‌های درست' },
  { value: 'level', label: 'سطح کاربر' },
];

const TIERS = [
  { value: 'bronze', label: 'برنز' },
  { value: 'silver', label: 'نقره' },
  { value: 'gold', label: 'طلا' },
  { value: 'platinum', label: 'پلاتین' },
];

const ICONS = ['book-open', 'flame', 'zap', 'target', 'star', 'crown', 'medal'];

export default function AdminAchievementsPage() {
  return (
    <GenericCrud
      title="دستاوردها"
      description="تعریف دستاوردها با شرط‌های از پیش تعریف‌شده"
      apiPath="/api/admin/achievements-crud"
      defaultForm={{
        slug: '', title: '', description: '', icon: 'star', tier: 'bronze',
        requirement: 'streak', requirementValue: 7, xpReward: 100,
      }}
      columns={[
        { key: 'title', label: 'عنوان', render: (i) => <strong>{i.title}</strong> },
        { key: 'tier', label: 'سطح', render: (i) => <span className="admin-badge admin-badge-warning">{i.tier}</span> },
        { key: 'requirement', label: 'شرط', render: (i) => <code style={{ fontSize: '11px' }}>{i.requirement}</code> },
        { key: 'requirementValue', label: 'مقدار' },
        { key: 'xpReward', label: 'پاداش XP' },
      ]}
      fields={[
        { key: 'title', label: 'عنوان', required: true },
        { key: 'slug', label: 'شناسه', required: true },
        { key: 'description', label: 'توضیح', type: 'textarea' },
        { key: 'icon', label: 'آیکون', type: 'select', options: ICONS.map(i => ({ value: i, label: i })) },
        { key: 'tier', label: 'سطح', type: 'select', options: TIERS },
        { key: 'requirement', label: 'نوع شرط', type: 'select', options: REQUIREMENTS },
        { key: 'requirementValue', label: 'مقدار مورد نیاز', type: 'number' },
        { key: 'xpReward', label: 'پاداش XP', type: 'number' },
      ]}
    />
  );
}
