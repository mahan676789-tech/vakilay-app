'use client';

import { GenericCrud } from '@/components/admin/generic-crud';

const TYPES = [
  { value: 'background', label: 'پس‌زمینه' },
  { value: 'body', label: 'بدن (جغد)' },
  { value: 'outfit', label: 'لباس' },
  { value: 'accessory', label: 'اکسسوری' },
];

const RARITIES = [
  { value: 'common', label: 'معمولی' },
  { value: 'rare', label: 'کمیاب' },
  { value: 'epic', label: 'حماسی' },
  { value: 'legendary', label: 'افسانه‌ای' },
];

export default function AdminAvatarItemsPage() {
  return (
    <GenericCrud
      title="آیتم‌های فروشگاه آواتار"
      description="مدیریت آیتم‌های قابل خرید با سکه"
      apiPath="/api/admin/avatar-items-crud"
      defaultForm={{
        slug: '', name: '', type: 'background', price: 50, rarity: 'common',
        icon: '', color: '', shape: '', imageUrl: '', isSeasonal: false,
      }}
      columns={[
        { key: 'name', label: 'نام', render: (i) => <strong>{i.name}</strong> },
        { key: 'slug', label: 'شناسه', render: (i) => <code style={{ fontSize: '10px' }}>{i.slug}</code> },
        { key: 'type', label: 'نوع', render: (i) => <span className="admin-badge admin-badge-info">{i.type}</span> },
        { key: 'rarity', label: 'کمیابی', render: (i) => {
          const cls = i.rarity === 'legendary' ? 'admin-badge-warning' : i.rarity === 'epic' ? 'admin-badge-info' : i.rarity === 'rare' ? 'admin-badge-info' : 'admin-badge-muted';
          return <span className={`admin-badge ${cls}`}>{i.rarity}</span>;
        }},
        { key: 'price', label: 'قیمت (سکه)' },
        { key: 'isSeasonal', label: 'فصلی', render: (i) => i.isSeasonal ? <span className="admin-badge admin-badge-warning">بله</span> : <span className="admin-badge admin-badge-muted">خیر</span> },
      ]}
      fields={[
        { key: 'name', label: 'نام', required: true },
        { key: 'slug', label: 'شناسه', required: true },
        { key: 'type', label: 'نوع', type: 'select', options: TYPES, required: true },
        { key: 'rarity', label: 'کمیابی', type: 'select', options: RARITIES },
        { key: 'price', label: 'قیمت (سکه)', type: 'number' },
        { key: 'icon', label: 'آیکون (lucide name)' },
        { key: 'color', label: 'رنگ (hex)' },
        { key: 'shape', label: 'شکل' },
        { key: 'imageUrl', label: 'URL تصویر (اختیاری)' },
        { key: 'isSeasonal', label: 'آیتم فصلی', type: 'boolean' },
      ]}
    />
  );
}
