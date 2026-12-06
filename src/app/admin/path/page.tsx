'use client';

import { useEffect, useState } from 'react';
import { AdminPage } from '@/components/admin/admin-page';
import { Plus, GripVertical } from 'lucide-react';

interface UnitItem {
  id: string;
  title: string;
  order: number;
  type: string;
  isLocked: boolean;
  isCompleted: boolean;
}

interface Unit {
  id: string;
  title: string;
  order: number;
  isLocked: boolean;
  items: UnitItem[];
}

export default function AdminPathPage() {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedUnit, setDraggedUnit] = useState<string | null>(null);
  const [draggedItem, setDraggedItem] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    fetch('/api/admin/path')
      .then(r => r.json())
      .then(d => setUnits(d.units || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleDragStart = (e: React.DragEvent, unitId: string, itemId?: string) => {
    if (itemId) setDraggedItem(itemId);
    else setDraggedUnit(unitId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e: React.DragEvent, targetUnitId: string, targetItemId?: string) => {
    e.preventDefault();
    if (draggedItem && targetItemId) {
      // Reorder item within unit
      await fetch('/api/admin/path', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reorder_item', itemId: draggedItem, targetItemId }),
      });
    } else if (draggedUnit) {
      // Reorder unit
      await fetch('/api/admin/path', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reorder_unit', unitId: draggedUnit, targetUnitId }),
      });
    }
    setDraggedUnit(null);
    setDraggedItem(null);
    loadData();
  };

  const handleAddUnit = async () => {
    const title = prompt('عنوان فصل جدید:');
    if (!title) return;
    await fetch('/api/admin/path', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'unit', title }),
    });
    loadData();
  };

  const handleAddItem = async (unitId: string) => {
    const title = prompt('عنوان قدم جدید:');
    if (!title) return;
    await fetch('/api/admin/path', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'item', unitId, title }),
    });
    loadData();
  };

  if (loading) {
    return <AdminPage title="مسیر پیشرفت"><div className="admin-empty">در حال بارگذاری...</div></AdminPage>;
  }

  return (
    <AdminPage
      title="مسیر پیشرفت"
      description="جابه‌جایی فصل‌ها و قدم‌ها با کشیدن و رها کردن"
      actions={
        <button className="admin-btn admin-btn-primary" onClick={handleAddUnit}>
          <Plus size={14} /> فصل جدید
        </button>
      }
    >
      {units.length === 0 ? (
        <div className="admin-empty">هنوز فصلی تعریف نشده. اولین فصل را اضافه کنید.</div>
      ) : (
        <div>
          {units.map((unit, idx) => (
            <div
              key={unit.id}
              className="admin-card"
              style={{ marginBottom: '1rem', opacity: draggedUnit === unit.id ? 0.5 : 1 }}
              draggable
              onDragStart={(e) => handleDragStart(e, unit.id)}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, unit.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <GripVertical size={16} style={{ color: 'var(--admin-muted)', cursor: 'grab' }} />
                <span style={{ fontSize: '11px', color: 'var(--admin-muted)', fontFamily: 'monospace' }}>
                  فصل {String(idx + 1).padStart(2, '0')}
                </span>
                <strong style={{ flex: 1 }}>{unit.title}</strong>
                {unit.isLocked && <span className="admin-badge admin-badge-warning">قفل</span>}
                <button className="admin-btn admin-btn-sm admin-btn-secondary" onClick={() => handleAddItem(unit.id)}>
                  <Plus size={12} /> قدم
                </button>
              </div>

              <div style={{ paddingRight: '1.5rem' }}>
                {unit.items.map((item, itemIdx) => (
                  <div
                    key={item.id}
                    style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      padding: '0.5rem 0.75rem',
                      marginBottom: '0.25rem',
                      background: 'var(--admin-bg)',
                      borderRadius: '6px',
                      border: '1px solid var(--admin-border)',
                      opacity: draggedItem === item.id ? 0.5 : 1,
                    }}
                    draggable
                    onDragStart={(e) => handleDragStart(e, unit.id, item.id)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => { e.stopPropagation(); handleDrop(e, unit.id, item.id); }}
                  >
                    <GripVertical size={14} style={{ color: 'var(--admin-muted)', cursor: 'grab' }} />
                    <span style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{itemIdx + 1}.</span>
                    <span style={{ flex: 1, fontSize: '13px' }}>{item.title}</span>
                    <span className="admin-badge admin-badge-info">{item.type}</span>
                    {item.isLocked && <span className="admin-badge admin-badge-muted">قفل</span>}
                  </div>
                ))}
                {unit.items.length === 0 && (
                  <div style={{ padding: '0.5rem', fontSize: '12px', color: 'var(--admin-muted)' }}>
                    هنوز قدمی اضافه نشده.
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminPage>
  );
}
