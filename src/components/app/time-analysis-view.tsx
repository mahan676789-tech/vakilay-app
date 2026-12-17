'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  Clock, TrendingUp, BookOpen, Brain, Target, BarChart3,
  Calendar, Award, Zap, ChevronLeft,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';

interface TimeAnalysisData {
  totalSec: number;
  byActivity: Record<string, number>;
  subjects: Array<{
    id: string;
    title: string;
    color: string;
    icon: string;
    totalTimeSec: number;
    lessonTimeSec: number;
    quizTimeSec: number;
  }>;
  topics: Array<{
    id: string;
    title: string;
    totalTimeSec: number;
    subject: { title: string; color: string };
  }>;
  dailyTrend: Array<{ date: string; dayName: string; durationSec: number }>;
  totalLogs: number;
}

const ACTIVITY_LABELS: Record<string, { label: string; icon: any; color: string }> = {
  lesson: { label: 'مطالعه درس', icon: BookOpen, color: 'emerald' },
  quiz: { label: 'آزمون', icon: Brain, color: 'amber' },
  review: { label: 'مرور', icon: Target, color: 'sky' },
  exam: { label: 'شبیه‌ساز', icon: Award, color: 'violet' },
  battle: { label: 'رقابت', icon: Zap, color: 'rose' },
};

function formatDuration(sec: number): string {
  if (sec < 60) return `${toFaDigits(sec)} ثانیه`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return `${toFaDigits(m)} دقیقه${s > 0 ? ` و ${toFaDigits(s)} ثانیه` : ''}`;
  const h = Math.floor(m / 60);
  const remainingM = m % 60;
  return `${toFaDigits(h)} ساعت${remainingM > 0 ? ` و ${toFaDigits(remainingM)} دقیقه` : ''}`;
}

export function TimeAnalysisView() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<TimeAnalysisData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/time-analysis')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const maxSubjectTime = Math.max(...data.subjects.map((s) => s.totalTimeSec), 1);
  const maxDailyTime = Math.max(...data.dailyTrend.map((d) => d.durationSec), 1);
  const totalByActivity = Object.values(data.byActivity).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-cyan-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/20">
          <Clock className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">تحلیل زمان مطالعه</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">زمان صرف‌شده به تفکیک مبحث</p>
        </div>
      </header>

      {/* Total time */}
      <Card className="bg-gradient-to-br from-orange-500 to-cyan-600 text-white border-0 shadow-lg">
        <CardContent className="p-4 sm:p-6 text-center">
          <Clock className="w-10 h-10 mx-auto mb-2 opacity-80" />
          <p className="text-2xl sm:text-3xl font-bold mb-1">{formatDuration(data.totalSec)}</p>
          <p className="text-xs text-white/80">کل زمان مطالعه شما</p>
        </CardContent>
      </Card>

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        {Object.entries(ACTIVITY_LABELS).map(([key, config]) => {
          const sec = data.byActivity[key] || 0;
          const pct = totalByActivity > 0 ? Math.round((sec / totalByActivity) * 100) : 0;
          const Icon = config.icon;
          const color = getColor(config.color);
          return (
            <Card key={key} className="overflow-hidden">
              <CardContent className="p-3">
                <Icon className={`w-4 h-4 ${color.text} mb-1`} />
                <p className="text-sm font-bold tabular-nums">{formatDuration(sec)}</p>
                <p className="text-[10px] text-muted-foreground">{config.label} ({toFaDigits(pct)}٪)</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Daily trend */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-3">
            <Calendar className="w-4 h-4 text-primary" />
            فعالیت هفتگی
          </h3>
          <div className="flex items-end justify-between gap-1.5 sm:gap-2 h-24 sm:h-32">
            {data.dailyTrend.map((day, idx) => {
              const heightPct = (day.durationSec / maxDailyTime) * 100;
              const isToday = idx === data.dailyTrend.length - 1;
              return (
                <div key={day.date} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                  <div className="text-[9px] text-muted-foreground tabular-nums truncate">
                    {day.durationSec > 0 ? toFaDigits(Math.round(day.durationSec / 60)) + 'م' : ''}
                  </div>
                  <div className="w-full flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-md transition-all duration-500 min-h-[4px] ${
                        isToday ? 'bg-gradient-to-t from-orange-500 to-cyan-400' : 'bg-gradient-to-t from-primary to-teal-400'
                      }`}
                      style={{
                        height: `${Math.max(2, heightPct)}%`,
                        opacity: day.durationSec > 0 ? 1 : 0.3,
                      }}
                    />
                  </div>
                  <span className={`text-[9px] truncate ${isToday ? 'font-bold text-primary' : 'text-muted-foreground'}`}>
                    {day.dayName.slice(0, 3)}
                  </span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Time by subject */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-primary" />
            زمان به تفکیک درس
          </h3>
          {data.subjects.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-6">
              هنوز داده‌ای ثبت نشده
            </p>
          ) : (
            <div className="space-y-3">
              {data.subjects.map((s) => {
                const Icon = getIcon(s.icon);
                const color = getColor(s.color);
                const pct = (s.totalTimeSec / maxSubjectTime) * 100;
                return (
                  <div key={s.id} className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-8 h-8 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between text-xs mb-0.5">
                          <span className="font-medium truncate">{s.title}</span>
                          <span className="font-bold tabular-nums shrink-0">{formatDuration(s.totalTimeSec)}</span>
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <span>درس: {formatDuration(s.lessonTimeSec)}</span>
                          <span>·</span>
                          <span>آزمون: {formatDuration(s.quizTimeSec)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full bg-gradient-to-l ${color.gradient} rounded-full transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top topics */}
      {data.topics.length > 0 && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-primary" />
              پرتکرارترین مباحث
            </h3>
            <div className="space-y-1.5">
              {data.topics.slice(0, 10).map((t, idx) => {
                const color = getColor(t.subject.color);
                return (
                  <div key={t.id} className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground font-bold w-5 shrink-0">{toFaDigits(idx + 1)}</span>
                    <div className={`w-2 h-2 rounded-full ${color.bg} shrink-0`} />
                    <span className="flex-1 truncate">{t.title}</span>
                    <span className="text-muted-foreground text-[10px] truncate">{t.subject.title}</span>
                    <span className="font-bold tabular-nums shrink-0">{formatDuration(t.totalTimeSec)}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Footer */}
      <Card className="bg-muted/30">
        <CardContent className="p-3 text-center">
          <p className="text-[10px] text-muted-foreground">
            بر اساس {toFaDigits(data.totalLogs)} ثبت فعالیت · زمان به‌صورت خودکار هنگام مطالعه و آزمون ثبت می‌شود
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
