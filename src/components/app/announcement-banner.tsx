'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, Info, CheckCircle, AlertTriangle, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Announcement {
  id: string;
  title: string;
  message: string;
  type: string;
  dismissible: boolean;
  createdAt: string;
}

const TYPE_CONFIG: Record<string, { icon: any; color: string; bg: string }> = {
  info: { icon: Info, color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-500/30' },
  success: { icon: CheckCircle, color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30 border-[var(--gold)]/30' },
  warning: { icon: AlertTriangle, color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/30' },
  error: { icon: AlertCircle, color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/30' },
};

export function AnnouncementBanner() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    const stored = localStorage.getItem('dismissed-announcements');
    try { return stored ? new Set(JSON.parse(stored)) : new Set(); } catch { return new Set(); }
  });

  useEffect(() => {
    fetch('/api/announcements')
      .then((r) => r.json())
      .then((d) => setAnnouncements(d.announcements || []))
      .catch(() => {});
  }, []);

  const dismiss = (id: string) => {
    const newSet = new Set(dismissed);
    newSet.add(id);
    setDismissed(newSet);
    localStorage.setItem('dismissed-announcements', JSON.stringify(Array.from(newSet)));
  };

  const visible = announcements.filter((a) => !dismissed.has(a.id));
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2">
      {visible.map((ann) => {
        const config = TYPE_CONFIG[ann.type] || TYPE_CONFIG.info;
        const Icon = config.icon;
        return (
          <Card key={ann.id} className={cn('border', config.bg)}>
            <CardContent className="p-3 flex items-start gap-2">
              <Icon className={cn('w-4 h-4 mt-0.5 shrink-0', config.color)} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold">{ann.title}</p>
                <p className="text-[11px] text-muted-foreground leading-5 mt-0.5">{ann.message}</p>
              </div>
              {ann.dismissible && (
                <button
                  onClick={() => dismiss(ann.id)}
                  className="p-1 rounded hover:bg-muted/50 text-muted-foreground shrink-0"
                  aria-label="بستن"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
