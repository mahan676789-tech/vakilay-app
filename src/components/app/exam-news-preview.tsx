'use client';

/**
 * ExamNewsPreview — پیش‌نمایش اطلاع‌رسانی آزمون‌ها در صفحه خانه
 * فقط «یک» خبر آخر به‌صورت کارت فشرده + دکمه «بیشتر بخوانید»
 * (تا خانه شلوغ نشود؛ بقیه اخبار در نمای اطلاع‌رسانی آزمون‌ها است.)
 */

import { useEffect, useState } from 'react';
import { Megaphone, FileSignature, GraduationCap, Info, ChevronLeft, CalendarDays, ListChecks, UserPlus, FileBarChart } from 'lucide-react';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { toFaDigits } from '@/lib/icons';

interface NewsItem {
  id: string;
  title: string;
  examType: string;
  year: string | null;
  category: string;
}

const EXAM_META: Record<string, { label: string; icon: React.ElementType }> = {
  vekalat: { label: 'وکالت', icon: VakiloScaleIcon },
  sardaftari: { label: 'سردفتری', icon: FileSignature },
  sanjesh: { label: 'آزمایشی', icon: GraduationCap },
  general: { label: 'عمومی', icon: Info },
};

const CAT_ICON: Record<string, React.ElementType> = {
  'زمان آزمون': CalendarDays,
  'سرفصل‌ها': ListChecks,
  'ثبت‌نام': UserPlus,
  'نتایج و کارنامه': FileBarChart,
  'سایر': Info,
  'عمومی': Info,
};

export function ExamNewsPreview() {
  const setView = useNav((s) => s.setView);
  const [latest, setLatest] = useState<NewsItem | null>(null);
  const [total, setTotal] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const list: NewsItem[] = d.announcements || [];
        setLatest(list[0] || null);
        setTotal(list.length);
      })
      .catch(() => {})
      .finally(() => active && setReady(true));
    return () => { active = false; };
  }, []);

  if (!ready || !latest) return null;

  const meta = EXAM_META[latest.examType] || EXAM_META.general;
  const CatIcon = CAT_ICON[latest.category] || Info;

  return (
    <Card
      onClick={() => setView({ name: 'announcements' })}
      className="cursor-pointer card-lift overflow-hidden group"
      style={{ border: '1px solid var(--border-gold)' }}
    >
      <CardContent className="p-3.5 flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 relative"
          style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
        >
          <meta.icon className="w-4 h-4" />
          {/* نقطه خبر */}
          <span className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 rounded-full shrink-0" style={{ background: 'var(--gold)', boxShadow: '0 0 0 2px var(--card)' }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <p className="text-[10px] font-bold" style={{ color: 'var(--gold)' }}>اطلاع‌رسانی آزمون‌ها</p>
            {total > 1 && (
              <span className="text-[9px] font-bold tabular-nums text-muted-foreground">
                {toFaDigits(total)} خبر جدید
              </span>
            )}
          </div>
          <p className="text-xs font-bold truncate">{latest.title}</p>
          <div className="flex items-center gap-1.5 mt-1 text-[9px] font-bold">
            <span className="px-1.5 py-0.5 rounded" style={{ background: 'rgba(183,166,246,0.12)', color: 'var(--gold-light)' }}>
              {meta.label}
            </span>
            <span className="px-1.5 py-0.5 rounded flex items-center gap-0.5" style={{ background: 'rgba(183,166,246,0.10)', color: 'var(--gold)' }}>
              <CatIcon className="w-2.5 h-2.5" />
              {latest.category}
            </span>
            {latest.year && (
              <span className="px-1.5 py-0.5 rounded tabular-nums" style={{ background: 'var(--muted)', color: 'var(--foreground-muted)' }}>
                {toFaDigits(latest.year)}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); setView({ name: 'announcements' }); }}
          className="shrink-0 flex items-center gap-0.5 text-[11px] font-extrabold px-2.5 py-1.5 rounded-lg transition-all group-hover:gap-1.5"
          style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
        >
          بیشتر بخوانید
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
      </CardContent>
    </Card>
  );
}
