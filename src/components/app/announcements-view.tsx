'use client';

import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Megaphone, FileSignature, GraduationCap, Globe, CalendarDays,
  ListChecks, UserPlus, FileBarChart, Info, Clock,
} from 'lucide-react';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toFaDigits, formatRelativeTime } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  type: string;
  examType: string;
  year: string | null;
  category: string;
  createdAt: string;
}

const EXAM_TYPES = [
  { value: 'all', label: 'همه', icon: Globe },
  { value: 'vekalat', label: 'آزمون وکالت', icon: VakiloScaleIcon },
  { value: 'sardaftari', label: 'سردفتری', icon: FileSignature },
  { value: 'sanjesh', label: 'آزمون‌های آزمایشی', icon: GraduationCap },
  { value: 'general', label: 'سایر', icon: Info },
];

const CATEGORIES = [
  { value: 'all', label: 'همه', icon: Globe },
  { value: 'زمان آزمون', label: 'زمان آزمون', icon: CalendarDays },
  { value: 'سرفصل‌ها', label: 'سرفصل‌های مورد آزمون', icon: ListChecks },
  { value: 'ثبت‌نام', label: 'ثبت‌نام', icon: UserPlus },
  { value: 'نتایج و کارنامه', label: 'نتایج و کارنامه', icon: FileBarChart },
  { value: 'سایر', label: 'سایر', icon: Info },
];

const TYPE_BORDER: Record<string, string> = {
  info: 'var(--info, #9C8BF0)',
  success: 'var(--success, #34D399)',
  warning: 'var(--warning, #FBBF24)',
  error: 'var(--error, #F87171)',
};

function examIcon(value: string) {
  return EXAM_TYPES.find((e) => e.value === value)?.icon || Info;
}
function examLabel(value: string) {
  return EXAM_TYPES.find((e) => e.value === value)?.label || 'سایر';
}
function toFaYear(year: string | null) {
  if (!year) return null;
  return toFaDigits(year);
}

export function AnnouncementsView() {
  const [items, setItems] = useState<AnnouncementItem[] | null>(null);
  const [examFilter, setExamFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('all');

  useEffect(() => {
    let active = true;
    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => active && setItems(d.announcements || []))
      .catch(() => active && setItems([]));
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    if (!items) return [];
    return items.filter(
      (a) =>
        (examFilter === 'all' || a.examType === examFilter) &&
        (catFilter === 'all' || a.category === catFilter),
    );
  }, [items, examFilter, catFilter]);

  const yearsAvailable = useMemo(() => {
    if (!items) return [];
    return [...new Set(items.filter((a) => a.year).map((a) => a.year as string))].sort().reverse();
  }, [items]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: 'var(--shadow-gold)' }}
          >
            <Megaphone className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-extrabold">اطلاع‌رسانی آزمون‌ها</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              زمان آزمون‌ها، سرفصل‌های مورد آزمون، ثبت‌نام و نتایج — به‌روز برای هر دوره
            </p>
          </div>
        </header>
      </ScrollReveal>

      {/* Exam type filter */}
      <ScrollReveal type="up" delay={80}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {EXAM_TYPES.map((t) => {
            const Icon = t.icon;
            const active = examFilter === t.value;
            return (
              <button
                key={t.value}
                onClick={() => setExamFilter(t.value)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shrink-0 btn-press"
                style={
                  active
                    ? { background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: 'var(--shadow-gold)' }
                    : { background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--foreground-muted)' }
                }
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </ScrollReveal>

      {/* Category filter */}
      <ScrollReveal type="up" delay={120}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = catFilter === c.value;
            return (
              <button
                key={c.value}
                onClick={() => setCatFilter(c.value)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all shrink-0"
                style={
                  active
                    ? { background: 'var(--navy)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }
                    : { background: 'transparent', border: '1px solid var(--border)', color: 'var(--foreground-muted)' }
                }
              >
                <Icon className="w-3 h-3" />
                {c.label}
              </button>
            );
          })}
          {yearsAvailable.length > 0 && (
            <span className="mr-auto text-[10px] text-muted-foreground whitespace-nowrap self-center">
              دوره‌ها: {yearsAvailable.map((y) => toFaYear(y)).join(' · ')}
            </span>
          )}
        </div>
      </ScrollReveal>

      {/* List */}
      {items === null ? (
        <div className="space-y-2">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Megaphone className="w-8 h-8 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-sm font-bold mb-1">اطلاعیه‌ای یافت نشد</p>
            <p className="text-xs text-muted-foreground">فیلترها را تغییر بده یا بعداً دوباره بررسی کن</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((a, idx) => {
            const ExamIcon = examIcon(a.examType);
            const accent = TYPE_BORDER[a.type] || TYPE_BORDER.info;
            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.05, 0.4) }}
              >
                <Card className="glass-card overflow-hidden" style={{ borderInlineStartWidth: 3, borderInlineStartColor: accent }}>
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
                      >
                        <ExamIcon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <span
                            className="px-2 py-0.5 rounded-md text-[9px] font-extrabold"
                            style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
                          >
                            {examLabel(a.examType)}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-md text-[9px] font-bold"
                            style={{ background: 'rgba(156, 139, 240,0.12)', color: '#9C8BF0', border: '1px solid rgba(156, 139, 240,0.25)' }}
                          >
                            {a.category}
                          </span>
                          {a.year && (
                            <span
                              className="px-2 py-0.5 rounded-md text-[9px] font-bold tabular-nums"
                              style={{ background: 'rgba(183,166,246,0.10)', color: 'var(--gold-light)', border: '1px solid var(--border-gold)' }}
                            >
                              دوره {toFaYear(a.year)}
                            </span>
                          )}
                        </div>
                        <h3 className="font-extrabold text-sm sm:text-[15px] leading-6 mb-1">{a.title}</h3>
                        <p className="text-xs leading-6 text-muted-foreground whitespace-pre-line">{a.message}</p>
                        <div className="flex items-center gap-1 mt-2 text-[10px] text-muted-foreground/70">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(a.createdAt)}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
