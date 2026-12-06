'use client';

import { GenericCrud } from '@/components/admin/generic-crud';

const MISSION_TYPES = [
  { value: 'correct_count', label: 'تعداد پاسخ درست' },
  { value: 'quiz_count', label: 'تعداد سوال پاسخ‌داده‌شده' },
  { value: 'lesson_count', label: 'تعداد درس خوانده‌شده' },
  { value: 'flashcard_count', label: 'تعداد فلش‌کارت مرور شده' },
  { value: 'exam_count', label: 'تعداد آزمون' },
  { value: 'perfect_quiz', label: 'تمرین بی‌نقص' },
  { value: 'xp_today', label: 'امتیاز امروز' },
];

const ICONS = ['target', 'brain', 'book-open', 'zap', 'trophy', 'star', 'flame'];
const COLORS = ['emerald', 'rose', 'amber', 'violet', 'sky', 'teal', 'orange', 'fuchsia'];

export default function AdminMissionsPage() {
  return (
    <GenericCrud
      title="اهداف روزانه"
      description="استخر ماموریت‌های روزانه که ۳ مورد به‌صورت تصادفی انتخاب می‌شوند"
      apiPath="/api/admin/missions-crud"
      defaultForm={{
        slug: '', title: '', description: '', icon: 'target', color: 'amber',
        type: 'correct_count', target: 10, xpReward: 30, coinReward: 5,
      }}
      columns={[
        { key: 'title', label: 'عنوان', render: (i) => <strong>{i.title}</strong> },
        { key: 'type', label: 'نوع', render: (i) => <code style={{ fontSize: '11px' }}>{i.type}</code> },
        { key: 'target', label: 'هدف', render: (i) => i.target },
        { key: 'xpReward', label: 'پاداش XP', render: (i) => i.xpReward },
        { key: 'coinReward', label: 'پاداش سکه', render: (i) => i.coinReward },
        { key: 'slug', label: 'شناسه', render: (i) => <code style={{ fontSize: '10px' }}>{i.slug}</code> },
      ]}
      fields={[
        { key: 'title', label: 'عنوان', required: true },
        { key: 'slug', label: 'شناسه (slug)', required: true },
        { key: 'description', label: 'توضیح' },
        { key: 'type', label: 'نوع', type: 'select', options: MISSION_TYPES, required: true },
        { key: 'target', label: 'مقدار هدف', type: 'number', required: true },
        { key: 'xpReward', label: 'پاداش XP', type: 'number' },
        { key: 'coinReward', label: 'پاداش سکه', type: 'number' },
        { key: 'icon', label: 'آیکون', type: 'select', options: ICONS.map(i => ({ value: i, label: i })) },
        { key: 'color', label: 'رنگ', type: 'select', options: COLORS.map(c => ({ value: c, label: c })) },
      ]}
    />
  );
}
