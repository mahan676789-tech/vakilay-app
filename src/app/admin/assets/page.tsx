'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Upload, RefreshCw } from 'lucide-react';

interface MediaAsset {
  id: string;
  slug: string;
  filename: string;
  category: string;
  description: string | null;
  updatedAt: string;
}

// Known asset slugs and where they're used
const KNOWN_ASSETS = [
  { slug: 'logo', filename: 'logo.png', category: 'image', description: 'لوگوی اصلی اپ (هدر، نوار ناوبری)' },
  { slug: 'owl-mascot', filename: 'owl-mascot.svg', category: 'image', description: 'ماسکوت جغد (آواتار پیش‌فرض)' },
  { slug: 'favicon', filename: 'favicon.png', category: 'image', description: 'آیکون مرورگر (tab)' },
  { slug: 'splash-video', filename: 'splash.mp4', category: 'video', description: 'ویدیوی اسپلش (اولین بار ورود)' },
  { slug: 'event-video-win', filename: 'event-win.mp4', category: 'video', description: 'ویدیوی رویداد پیروزی (سطح بالا)' },
  { slug: 'sound-correct', filename: 'correct.wav', category: 'audio', description: 'صدای پاسخ درست (public/sounds/)' },
  { slug: 'sound-wrong', filename: 'wrong.wav', category: 'audio', description: 'صدای پاسخ غلط (public/sounds/)' },
  { slug: 'sound-level-up', filename: 'level-up.wav', category: 'audio', description: 'صدای ارتقا سطح (public/sounds/)' },
  { slug: 'sound-heart-loss', filename: 'heart-loss.wav', category: 'audio', description: 'صدای از دست دادن قلب (public/sounds/)' },
  { slug: 'bg-pattern', filename: 'bg-pattern.png', category: 'image', description: 'پس‌زمینه پترن کارت پروفایل' },
];

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminAssetsPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    fetch('/api/admin/media-assets')
      .then(r => r.json())
      .then(d => {
        // Merge known assets with DB assets
        const dbAssets = d.items || [];
        const merged = KNOWN_ASSETS.map(known => {
          const db = dbAssets.find((a: MediaAsset) => a.slug === known.slug);
          return db || { id: '', slug: known.slug, filename: known.filename, category: known.category, description: known.description, updatedAt: '' };
        });
        setAssets(merged);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleUpload = async (slug: string, file: File) => {
    setUploading(slug);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('slug', slug);
    formData.append('filename', file.name);

    const r = await fetch('/api/admin/media-assets', {
      method: 'POST',
      body: formData,
    });
    if (r.ok) {
      alert('فایل آپلود شد. اپ در بارگذاری بعدی از فایل جدید استفاده می‌کند.');
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا در آپلود');
    }
    setUploading(null);
  };

  return (
    <AdminPage
      title="دارایی‌های چندرسانه‌ای"
      description="آپلود و جایگزینی فایل‌های تصویری، ویدیویی و صوتی"
    >
      {loading ? (
        <div className="admin-empty">در حال بارگذاری...</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>اسلاگ</th>
                <th>نام فایل فعلی</th>
                <th>دسته</th>
                <th>محل استفاده در اپ</th>
                <th>آخرین تغییر</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {assets.map(a => (
                <tr key={a.slug}>
                  <td><code style={{ fontSize: '11px' }}>{a.slug}</code></td>
                  <td><code style={{ fontSize: '11px' }}>{a.filename}</code></td>
                  <td><span className="admin-badge admin-badge-info">{a.category}</span></td>
                  <td style={{ fontSize: '12px', color: 'var(--admin-muted)' }}>{a.description}</td>
                  <td style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{a.updatedAt ? new Date(a.updatedAt).toLocaleDateString('fa-IR') : '—'}</td>
                  <td>
                    <label className="admin-btn admin-btn-sm admin-btn-primary" style={{ cursor: 'pointer' }}>
                      {uploading === a.slug ? 'در حال آپلود...' : <><Upload size={12} /> جایگزینی</>}
                      <input
                        type="file"
                        style={{ display: 'none' }}
                        accept={a.category === 'image' ? 'image/*' : a.category === 'video' ? 'video/*' : 'audio/*'}
                        disabled={uploading === a.slug}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUpload(a.slug, f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="admin-card" style={{ marginTop: '1rem' }}>
        <div className="admin-card-header">
          <div className="admin-card-title">راهنما</div>
        </div>
        <ul style={{ fontSize: '12px', lineHeight: 1.8, color: 'var(--admin-muted)', paddingRight: '1.5rem' }}>
          <li>نام فایل‌ها استاندارد بماند تا کد بدون تغییر، فایل جدید را نشان دهد.</li>
          <li>تصاویر در <code>/public/assets/</code>، صداها در <code>/public/sounds/</code> آپلود می‌شوند.</li>
          <li>بعد از آپلود، اپ در اولین بارگذاری بعدی فایل جدید را استفاده می‌کند (نیازی به ری‌استارت نیست).</li>
          <li>برای ویدیوی اسپلش، فرمت MP4 با حجم کمتر از ۵ مگابایت توصیه می‌شود.</li>
        </ul>
      </div>
    </AdminPage>
  );
}
