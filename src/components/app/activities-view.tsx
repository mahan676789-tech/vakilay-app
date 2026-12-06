'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Activity as ActivityIcon, Zap, Trophy } from 'lucide-react';
import {ACTIVITY_ICONS, formatRelativeTime, toFaDigits } from '@/lib/icons'

interface ActivityItem {
  id: string;
  type: string;
  title: string;
  detail?: string | null;
  xp: number;
  createdAt: string;
}

export function ActivitiesView() {
  const [data, setData] = useState<{ activities: ActivityItem[] } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/activities')
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl" />
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      </div>
    );
  }

  // Group by day
  const groups: Record<string, ActivityItem[]> = {};
  for (const a of data.activities) {
    const date = new Date(a.createdAt);
    const today = new Date();
    const yesterday = new Date(Date.now() - 86400000);
    let label: string;
    if (date.toDateString() === today.toDateString()) label = 'امروز';
    else if (date.toDateString() === yesterday.toDateString()) label = 'دیروز';
    else label = date.toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });
    if (!groups[label]) groups[label] = [];
    groups[label].push(a);
  }

  const totalXp = data.activities.reduce((sum, a) => sum + a.xp, 0);

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[var(--navy)] flex items-center justify-center text-white shadow-lg shadow-[var(--navy)]/20">
          <ActivityIcon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">فعالیت‌های اخیر</h1>
          <p className="text-sm text-muted-foreground">
            {toFaDigits(data.activities.length)} فعالیت ثبت شده
          </p>
        </div>
      </header>

      {/* Summary card */}
      <Card className="bg-[var(--accent)] border-[var(--gold)]/30">
        <CardContent className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shadow-lg">
            <Zap className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <p className="text-sm text-muted-foreground">مجموع امتیاز اخیر</p>
            <p className="text-2xl font-bold tabular-nums">
              {toFaDigits(totalXp)} <span className="text-sm font-normal text-muted-foreground">امتیاز</span>
            </p>
          </div>
          <Trophy className="w-8 h-8 text-amber-400" />
        </CardContent>
      </Card>

      {/* Timeline */}
      <div className="space-y-5">
        {Object.entries(groups).map(([label, items]) => (
          <div key={label}>
            <h2 className="text-sm font-bold text-muted-foreground mb-2 px-1">{label}</h2>
            <Card>
              <CardContent className="p-2">
                <div className="space-y-1">
                  {items.map((a) => {
                    const Icon = ACTIVITY_ICONS[a.type] || ActivityIcon;
                    return (
                      <div key={a.id} className="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-muted/40 transition-colors">
                        <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{a.title}</p>
                          {a.detail && <p className="text-xs text-muted-foreground truncate">{a.detail}</p>}
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          {a.xp > 0 && (
                            <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-0.5">
                              <Zap className="w-3 h-3" />
                              +{toFaDigits(a.xp)}
                            </span>
                          )}
                          <span className="text-[10px] text-muted-foreground">{formatRelativeTime(a.createdAt)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>

      {data.activities.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            هنوز فعالیتی ثبت نشده است. اولین درس یا آزمون خود را آغاز کنید!
          </CardContent>
        </Card>
      )}
    </div>
  );
}
