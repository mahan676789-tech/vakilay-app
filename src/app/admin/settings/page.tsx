'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Save } from 'lucide-react';

interface ConfigItem {
  id: string;
  key: string;
  value: string;
  description: string | null;
}

interface SettingsData {
  grouped: Record<string, ConfigItem[]>;
  all: ConfigItem[];
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminSettingsPage() {
  const [data, setData] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('گیمیفیکیشن');
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadData = () => {
    setLoading(true);
    fetch('/api/admin/settings')
      .then(r => r.json())
      .then(d => { setData(d); setChanges({}); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleSave = async () => {
    setSaving(true);
    const items = Object.entries(changes).map(([key, value]) => {
      const config = data?.all.find(c => c.key === key);
      return { key, value, description: config?.description };
    });
    if (items.length === 0) { setSaving(false); return; }
    const r = await fetch('/api/admin/settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (r.ok) {
      alert(`${toFa(items.length)} مورد ذخیره شد. اپ در اولین بارگذاری بعدی از این مقادیر استفاده می‌کند.`);
      loadData();
    } else {
      alert('خطا در ذخیره');
    }
    setSaving(false);
  };

  if (loading || !data) {
    return <AdminPage title="تنظیمات بازی و آزمون"><div className="admin-empty">در حال بارگذاری...</div></AdminPage>;
  }

  const categories = Object.keys(data.grouped);
  const currentItems = data.grouped[activeCategory] || [];

  return (
    <AdminPage
      title="تنظیمات بازی و آزمون"
      description="همه مقادیر قابل تنظیم — تغییرات بلافاصله در اپ اعمال می‌شوند"
      actions={
        <button className="admin-btn admin-btn-primary" onClick={handleSave} disabled={saving || Object.keys(changes).length === 0}>
          <Save size={14} /> {saving ? 'در حال ذخیره...' : `ذخیره (${toFa(Object.keys(changes).length)})`}
        </button>
      }
    >
      <div style={{ display: 'flex', gap: '1.5rem' }}>
        {/* Category tabs */}
        <div style={{ width: '200px', flexShrink: 0 }}>
          {categories.map(cat => (
            <button
              key={cat}
              className="admin-sidebar-link"
              style={{
                width: '100%',
                background: activeCategory === cat ? 'var(--admin-primary)' : 'transparent',
                color: activeCategory === cat ? 'var(--admin-bg)' : 'var(--admin-fg)',
                fontWeight: activeCategory === cat ? 600 : 400,
                justifyContent: 'flex-start',
              }}
              onClick={() => setActiveCategory(cat)}
            >
              <span>{cat}</span>
              <span style={{ marginRight: 'auto', fontSize: '10px', opacity: 0.6 }}>
                {toFa(data.grouped[cat].length)}
              </span>
            </button>
          ))}
        </div>

        {/* Config items */}
        <div style={{ flex: 1 }}>
          <div className="admin-card">
            <div className="admin-card-header">
              <div className="admin-card-title">{activeCategory}</div>
            </div>
            <div>
              {currentItems.map(item => {
                const isBoolean = item.value === 'true' || item.value === 'false';
                const isNumber = /^\d+$/.test(item.value) || /^\d+\.\d+$/.test(item.value);
                const currentValue = changes[item.key] ?? item.value;
                return (
                  <div key={item.id} style={{ padding: '0.75rem 0', borderBottom: '1px solid var(--admin-border)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '13px', fontFamily: 'monospace', fontWeight: 600, marginBottom: '0.25rem' }}>
                          {item.key}
                          {changes[item.key] !== undefined && (
                            <span style={{ marginRight: '0.5rem', fontSize: '10px', color: 'var(--admin-warning)' }}>● تغییر نیافته</span>
                          )}
                        </div>
                        {item.description && (
                          <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{item.description}</div>
                        )}
                      </div>
                      <div style={{ width: '180px' }}>
                        {isBoolean ? (
                          <select
                            className="admin-select"
                            value={currentValue}
                            onChange={(e) => setChanges({ ...changes, [item.key]: e.target.value })}
                          >
                            <option value="true">فعال (true)</option>
                            <option value="false">غیرفعال (false)</option>
                          </select>
                        ) : (
                          <input
                            type={isNumber ? 'number' : 'text'}
                            className="admin-input"
                            value={currentValue}
                            onChange={(e) => setChanges({ ...changes, [item.key]: e.target.value })}
                            dir="ltr"
                            style={{ textAlign: 'left', fontFamily: 'monospace' }}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {currentItems.length === 0 && (
                <div className="admin-empty">هیچ موردی در این دسته نیست</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AdminPage>
  );
}
