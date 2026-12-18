'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Modal } from '@/components/admin/crud';
import { Plus, Check, Trash2, Eye } from 'lucide-react';

interface ThemePreset {
  id: string;
  slug: string;
  name: string;
  tokens: Record<string, string>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

const DEFAULT_TOKENS: Record<string, string> = {
  '--background': '#09090B',
  '--foreground': '#F4F4F5',
  '--card': '#0F0F12',
  '--primary': '#B7A6F6',
  '--accent': '#DACEFC',
  '--owl-blue': '#9C8BF0',
  '--muted-foreground': '#8B8B93',
  '--destructive': '#E74C3C',
  '--success': '#2ECC71',
};

const TOKEN_LABELS: Record<string, string> = {
  '--background': 'پس‌زمینه اپ',
  '--foreground': 'متن اصلی',
  '--card': 'پس‌زمینه کارت‌ها',
  '--primary': 'رنگ لهجه اصلی (سبز)',
  '--accent': 'رنگ لهجه روشن‌تر',
  '--owl-blue': 'رنگ جغد (آبی)',
  '--muted-foreground': 'متن کم‌رنگ',
  '--destructive': 'رنگ خطا / خطر',
  '--success': 'رنگ موفقیت',
};

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminThemePage() {
  const [presets, setPresets] = useState<ThemePreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editItem, setEditItem] = useState<ThemePreset | null>(null);
  const [tokens, setTokens] = useState<Record<string, string>>(DEFAULT_TOKENS);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const loadData = () => {
    setLoading(true);
    fetch('/api/admin/theme')
      .then(r => r.json())
      .then(d => { setPresets(d.presets || []); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleActivate = async (preset: ThemePreset) => {
    const r = await fetch('/api/admin/theme', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: preset.id, isActive: true, tokens: preset.tokens }),
    });
    if (r.ok) {
      loadData();
      alert('مت فعال شد! در اولین بارگذاری بعدی اپ از این مت استفاده می‌شود.');
    }
  };

  const handleSave = async () => {
    if (!name || !slug) { alert('نام و شناسه الزامی است'); return; }
    const method = editItem ? 'PUT' : 'POST';
    const body = editItem
      ? { id: editItem.id, name, tokens }
      : { slug, name, tokens };
    const r = await fetch('/api/admin/theme', {
      method, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      setEditOpen(false);
      setEditItem(null);
      setName(''); setSlug(''); setTokens(DEFAULT_TOKENS);
      loadData();
    } else {
      const err = await r.json();
      alert(err.error || 'خطا');
    }
  };

  const handleDelete = async (preset: ThemePreset) => {
    if (!confirm(`حذف مت "${preset.name}"؟`)) return;
    const r = await fetch('/api/admin/theme', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: preset.id }),
    });
    if (r.ok) loadData();
    else {
      const err = await r.json();
      alert(err.error || 'خطا در حذف');
    }
  };

  return (
    <AdminPage
      title="تم‌ساز"
      description="ویرایش توکن‌های رنگ دیزاین‌سیستم + پیش‌نمایش زنده"
      actions={
        <>
          <button className="admin-btn admin-btn-secondary" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> پیش‌نمایش زنده
          </button>
          <button
            className="admin-btn admin-btn-primary"
            onClick={() => {
              setEditItem(null);
              setName(''); setSlug(''); setTokens(DEFAULT_TOKENS);
              setEditOpen(true);
            }}
          >
            <Plus size={14} /> مت جدید
          </button>
        </>
      }
    >
      {loading ? (
        <div className="admin-empty">در حال بارگذاری...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
          {presets.map(preset => (
            <div
              key={preset.id}
              className="admin-card"
              style={{
                border: preset.isActive ? '2px solid var(--admin-primary)' : '1px solid var(--admin-border)',
                position: 'relative',
              }}
            >
              {preset.isActive && (
                <div style={{ position: 'absolute', top: '-8px', right: '12px', background: 'var(--admin-primary)', color: 'var(--admin-bg)', padding: '2px 8px', borderRadius: '999px', fontSize: '10px', fontWeight: 700 }}>
                  فعال
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <strong style={{ fontSize: '14px' }}>{preset.name}</strong>
                {preset.slug !== 'dark-luxury-gold' && (
                  <button className="admin-btn-icon" onClick={() => handleDelete(preset)} title="حذف">
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '4px', marginBottom: '0.75rem' }}>
                {Object.entries(preset.tokens).slice(0, 6).map(([k, v]) => (
                  <div key={k} style={{ width: '24px', height: '24px', borderRadius: '4px', background: v, border: '1px solid var(--admin-border)' }} title={k} />
                ))}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--admin-muted)', marginBottom: '0.75rem' }}>
                {toFa(Object.keys(preset.tokens).length)} توکن · به‌روزشده: {new Date(preset.updatedAt).toLocaleDateString('fa-IR')}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {!preset.isActive && (
                  <button className="admin-btn admin-btn-sm admin-btn-primary" onClick={() => handleActivate(preset)}>
                    <Check size={12} /> فعال‌سازی
                  </button>
                )}
                <button
                  className="admin-btn admin-btn-sm admin-btn-secondary"
                  onClick={() => {
                    setEditItem(preset);
                    setName(preset.name);
                    setSlug(preset.slug);
                    setTokens(preset.tokens);
                    setEditOpen(true);
                  }}
                >
                  ویرایش
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit/Create modal */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={editItem ? 'ویرایش مت' : 'مت جدید'}
        footer={
          <>
            <button className="admin-btn admin-btn-secondary" onClick={() => setEditOpen(false)}>انصراف</button>
            <button className="admin-btn admin-btn-primary" onClick={handleSave}>ذخیره</button>
          </>
        }
      >
        <div className="admin-form-row">
          <div className="admin-field">
            <label className="admin-label">نام مت</label>
            <input className="admin-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="مت آبی شب" />
          </div>
          <div className="admin-field">
            <label className="admin-label">شناسه (slug)</label>
            <input className="admin-input" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="blue-night" dir="ltr" disabled={!!editItem} />
          </div>
        </div>
        <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '0.75rem', color: 'var(--admin-muted)' }}>
          توکن‌های رنگ:
        </div>
        {Object.entries(TOKEN_LABELS).map(([key, label]) => (
          <div key={key} className="admin-color-row">
            <input
              type="color"
              className="admin-color-picker"
              value={tokens[key] || '#000000'}
              onChange={(e) => setTokens({ ...tokens, [key]: e.target.value })}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '12px' }}>{label}</div>
              <div style={{ fontSize: '10px', color: 'var(--admin-muted)', fontFamily: 'monospace' }}>{key}</div>
            </div>
            <input
              type="text"
              className="admin-input"
              style={{ width: '90px', fontFamily: 'monospace', fontSize: '11px' }}
              value={tokens[key] || ''}
              onChange={(e) => setTokens({ ...tokens, [key]: e.target.value })}
              dir="ltr"
            />
          </div>
        ))}
      </Modal>

      {/* Live preview modal */}
      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="پیش‌نمایش زنده"
        footer={<button className="admin-btn admin-btn-secondary" onClick={() => setPreviewOpen(false)}>بستن</button>}
      >
        <ThemePreview tokens={tokens} />
      </Modal>
    </AdminPage>
  );
}

function ThemePreview({ tokens }: { tokens: Record<string, string> }) {
  const style: React.CSSProperties = {
    background: tokens['--background'],
    color: tokens['--foreground'],
    padding: '1.5rem',
    borderRadius: '12px',
    fontFamily: 'inherit',
  };
  return (
    <div style={style}>
      <div style={{ background: tokens['--card'], padding: '1rem', borderRadius: '8px', marginBottom: '1rem' }}>
        <h3 style={{ color: tokens['--primary'], marginBottom: '0.5rem' }}>کارتن نمونه</h3>
        <p style={{ color: tokens['--muted-foreground'], fontSize: '12px' }}>این یک کارت نمونه است با متن کم‌رنگ.</p>
      </div>
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
        <button style={{ background: tokens['--primary'], color: tokens['--background'], border: 'none', padding: '0.5rem 1rem', borderRadius: '6px', fontWeight: 600 }}>
          دکمه اصلی
        </button>
        <button style={{ background: 'transparent', color: tokens['--accent'], border: `1px solid ${tokens['--accent']}`, padding: '0.5rem 1rem', borderRadius: '6px' }}>
          دکمه ثانویه
        </button>
      </div>
      <div style={{ background: tokens['--destructive'] + '20', color: tokens['--destructive'], padding: '0.5rem 1rem', borderRadius: '6px', fontSize: '12px' }}>
        پیام خطا نمونه
      </div>
      <div style={{ background: tokens['--success'] + '20', color: tokens['--success'], padding: '0.5rem 1rem', borderRadius: '6px', fontSize: '12px', marginTop: '0.5rem' }}>
        پیام موفقیت نمونه
      </div>
    </div>
  );
}
