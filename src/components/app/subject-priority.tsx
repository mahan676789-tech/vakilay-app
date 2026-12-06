'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { toast } from 'sonner';
import { Target, RotateCcw, Save } from 'lucide-react';
import { ScrollReveal } from './scroll-reveal';
import { toFaDigits } from '@/lib/icons';

interface SubjectPriority {
  id: string;
  title: string;
  slug: string;
  weight: number; // percentage
}

// Default weights based on bar exam importance
const DEFAULT_WEIGHTS: Record<string, number> = {
  'civil-law': 25,
  'civil-procedure': 15,
  'criminal-law': 15,
  'criminal-procedure': 10,
  'commercial-law': 15,
  'constitutional-law': 10,
  'usul-fiqh': 5,
  'private-international-law': 5,
};

const STORAGE_KEY = 'vakilo-subject-priorities';

export function SubjectPriorityView() {
  const [subjects, setSubjects] = useState<SubjectPriority[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/subjects')
      .then(r => r.json())
      .then(d => {
        const saved = getSavedWeights();
        const list: SubjectPriority[] = (d.subjects || []).map((s: any) => ({
          id: s.id,
          title: s.title,
          slug: s.slug,
          weight: saved[s.slug] ?? DEFAULT_WEIGHTS[s.slug] ?? 10,
        }));
        setSubjects(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const total = subjects.reduce((sum, s) => sum + s.weight, 0);

  const handleWeightChange = (id: string, value: number) => {
    setSubjects(prev => prev.map(s => s.id === id ? { ...s, weight: value } : s));
  };

  const handleReset = () => {
    setSubjects(prev => prev.map(s => ({ ...s, weight: DEFAULT_WEIGHTS[s.slug] ?? 10 })));
    toast.info('بازگردانی به وزن پیش‌فرض آزمون وکالت');
  };

  const handleSave = async () => {
    setSaving(true);
    const weights: Record<string, number> = {};
    subjects.forEach(s => { weights[s.slug] = s.weight; });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(weights));
      toast.success('اولویت‌بندی ذخیره شد');
    } catch {
      toast.error('خطا در ذخیره');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;

  return (
    <ScrollReveal type="up" delay={300}>
      <Card className="glass-card border-[var(--gold)]/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                <Target className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-sm">اولویت‌بندی دروس</h3>
                <p className="text-[10px] text-muted-foreground">وزن هر درس در برنامه مطالعاتی</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold tabular-nums" style={{ color: total === 100 ? 'var(--gold)' : 'var(--error)' }}>
                {toFaDigits(total)}٪
              </span>
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={handleReset}>
                <RotateCcw className="w-3 h-3 ml-1" />
                پیش‌فرض
              </Button>
              <Button size="sm" className="h-7 px-3 text-xs bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]" onClick={handleSave} disabled={saving}>
                <Save className="w-3 h-3 ml-1" />
                {saving ? '...' : 'ذخیره'}
              </Button>
            </div>
          </div>

          {total !== 100 && (
            <div className="mb-3 p-2 rounded-lg bg-[var(--warning)]/10 border border-[var(--warning)]/30 text-[11px] text-[var(--warning)]">
              مجموع وزن‌ها باید ۱۰۰٪ باشد (الان {toFaDigits(total)}٪)
            </div>
          )}

          <div className="space-y-3">
            {subjects.map(s => (
              <div key={s.id}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium">{s.title}</span>
                  <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--gold)' }}>{toFaDigits(s.weight)}٪</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="50"
                    step="5"
                    value={s.weight}
                    onChange={(e) => handleWeightChange(s.id, parseInt(e.target.value))}
                    className="flex-1 accent-[var(--gold)] h-2"
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-[10px] text-muted-foreground mt-3 leading-4">
            وزن پیش‌فرض بر اساس ضریب آزمون وکالت است. هرچه وزن بیشتر، آن درس در برنامه مطالعاتی اولویت بیشتری دارد.
          </p>
        </CardContent>
      </Card>
    </ScrollReveal>
  );
}

function getSavedWeights(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

export { getSavedWeights, DEFAULT_WEIGHTS };
