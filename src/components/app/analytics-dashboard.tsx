'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { usePracticeStore } from '@/store/practice';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import {
  BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis,
  Tooltip, ResponsiveContainer, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar,
} from 'recharts';
import {
  Clock, Calendar, Target, TrendingUp, Flame, Trophy, Play,
  BookOpen, Brain, Layers, FileText, BarChart3, ChevronLeft,
  Sparkles, Award, AlertTriangle, Zap, Activity, Check,
} from 'lucide-react';
import { getIcon, getColor, toFaDigits, formatRelativeTime } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';

interface DashboardData {
  hasAnyActivity: boolean;
  liveStats: {
    todayMinutes: number;
    weekMinutes: number;
    totalAttempts: number;
    successRate: number;
    totalCorrect: number;
  };
  timeDistribution: Array<{
    type: string;
    label: string;
    minutes: number;
    color: string;
    seconds: number;
  }>;
  dailyMinutes: Array<{ date: string; day: string; minutes: number; seconds: number }>;
  heatmap: Array<{ date: string; minutes: number; level: 0 | 1 | 2 | 3 | 4 | 5 }>;
  subjectRadar: Array<{
    subjectId: string;
    title: string;
    slug: string;
    color: string;
    icon: string;
    attempts: number;
    correct: number;
    accuracy: number;
    isWeak: boolean;
    mastery: number;
  }>;
  weaknesses: Array<{
    subjectId: string;
    title: string;
    slug: string;
    color: string;
    icon: string;
    accuracy: number;
    attempts: number;
    lastReviewedAt: string | null;
  }>;
  records: {
    longestStreak: number;
    bestDayMinutes: number;
    bestDayDate: string | null;
    bestExamScore: number;
    currentStreak: number;
  };
  totals: {
    totalTimeMinutes: number;
    activeDays: number;
  };
}

const ACTIVITY_ICON: Record<string, any> = {
  lesson: BookOpen,
  quiz: Brain,
  flashcard: Layers,
  exam: FileText,
};

const HEATMAP_LEVELS = [
  { bg: 'rgba(255, 255, 255,0.04)', label: 'هیچ' },
  { bg: 'rgba(183,166,246,0.20)', label: 'کم' },
  { bg: 'rgba(183,166,246,0.40)', label: 'متوسط' },
  { bg: 'rgba(183,166,246,0.65)', label: 'خوب' },
  { bg: 'rgba(183,166,246,0.85)', label: 'عالی' },
  { bg: 'rgba(183,166,246,1.00)', label: 'فوق‌العاده' },
];

export function AnalyticsDashboard() {
  const setView = useNav((s) => s.setView);
  const startPractice = usePracticeStore((s) => s.startSession);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedHeatmap, setSelectedHeatmap] = useState<string | null>(null);

  const loadData = () => {
    setLoading(true);
    fetch('/api/analytics/dashboard')
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  // ===== Loading skeleton =====
  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  }

  // ===== Empty state =====
  if (!data.hasAnyActivity) {
    return (
      <div className="space-y-5">
        <EmptyState onStart={() => setView({ name: 'subjects' })} />
      </div>
    );
  }

  const totalQuizSec = data.timeDistribution.find(t => t.type === 'quiz')?.seconds || 0;
  const totalLessonSec = data.timeDistribution.find(t => t.type === 'lesson')?.seconds || 0;
  const totalFlashcardSec = data.timeDistribution.find(t => t.type === 'flashcard')?.seconds || 0;
  const totalExamSec = data.timeDistribution.find(t => t.type === 'exam')?.seconds || 0;
  const totalTimeSec = totalQuizSec + totalLessonSec + totalFlashcardSec + totalExamSec;

  return (
    <div className="space-y-5">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-bold">داشبورد تحلیل</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">عملکرد و زمان مطالعه</p>
          </div>
          <Button variant="outline" size="sm" onClick={loadData} className="shrink-0">
            <Activity className="w-3.5 h-3.5 ml-1" />به‌روز
          </Button>
        </header>
      </ScrollReveal>

      {/* ===== 1. Live stats cards ===== */}
      <ScrollReveal type="up" delay={50}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            icon={Clock}
            label="دقیقه مطالعه امروز"
            value={toFaDigits(data.liveStats.todayMinutes)}
            subValue={`از ${toFaDigits(data.liveStats.weekMinutes)} دقیقه این هفته`}
            accent="gold"
          />
          <StatCard
            icon={Calendar}
            label="دقیقه این هفته"
            value={toFaDigits(data.liveStats.weekMinutes)}
            subValue={`${toFaDigits(data.totals.activeDays)} روز فعال`}
            accent="blue"
          />
          <StatCard
            icon={Target}
            label="کل تلاش‌های سوال"
            value={toFaDigits(data.liveStats.totalAttempts)}
            subValue={`${toFaDigits(data.liveStats.totalCorrect)} پاسخ درست`}
            accent="emerald"
          />
          <StatCard
            icon={TrendingUp}
            label="نرخ موفقیت کل"
            value={`${toFaDigits(data.liveStats.successRate)}٪`}
            subValue="همه سوالات"
            accent={data.liveStats.successRate >= 60 ? 'emerald' : data.liveStats.successRate >= 40 ? 'gold' : 'rose'}
          />
        </div>
      </ScrollReveal>

      {/* ===== 2 & 3. Time distribution donut + daily minutes bar ===== */}
      <ScrollReveal type="up" delay={100}>
        <div className="grid lg:grid-cols-2 gap-4">
          {/* Donut chart */}
          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <PieChart className="w-4 h-4 text-[var(--gold)]" />
                <h3 className="font-bold text-sm">تقسیم زمان بین فعالیت‌ها</h3>
              </div>
              {totalTimeSec === 0 ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground text-sm text-center">
                  <div>
                    <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    هنوز زمانی ثبت نشده
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-4">
                  <ResponsiveContainer width="100%" height={200} className="max-w-[200px]">
                    <PieChart>
                      <Pie
                        data={data.timeDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="seconds"
                        nameKey="label"
                      >
                        {data.timeDistribution.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value: any, name: any) => [`${toFaDigits(Math.round(value / 60))} دقیقه`, name]}
                        contentStyle={{
                          fontFamily: 'inherit',
                          fontSize: 12,
                          borderRadius: 8,
                          background: 'var(--card)',
                          border: '1px solid var(--border-gold)',
                          color: 'var(--foreground)',
                        }}
                        itemStyle={{ color: 'var(--foreground)' }}
                        labelStyle={{ color: 'var(--foreground)' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex-1 space-y-2 w-full">
                    {data.timeDistribution.map((d) => {
                      const pct = totalTimeSec > 0 ? Math.round((d.seconds / totalTimeSec) * 100) : 0;
                      const Icon = ACTIVITY_ICON[d.type] || BookOpen;
                      return (
                        <div key={d.type} className="flex items-center gap-2 text-xs p-1.5 rounded-lg hover:bg-muted/30">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: `${d.color}22`, color: d.color }}>
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <span className="flex-1 truncate font-medium">{d.label}</span>
                          <span className="text-muted-foreground tabular-nums">{toFaDigits(d.minutes)}د</span>
                          <span className="font-bold tabular-nums" style={{ color: d.color }}>{toFaDigits(pct)}٪</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Bar chart - daily minutes */}
          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <BarChart3 className="w-4 h-4 text-[var(--gold)]" />
                <h3 className="font-bold text-sm">دقیقه مطالعه روزانه</h3>
              </div>
              {data.dailyMinutes.every(d => d.minutes === 0) ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground text-sm text-center">
                  <div>
                    <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    هنوز در این هفته فعالیتی نداشته‌اید
                  </div>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={data.dailyMinutes} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                    <defs>
                      <linearGradient id="barGoldGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#9C8BF0" stopOpacity={1} />
                        <stop offset="100%" stopColor="#6C56C9" stopOpacity={0.7} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 10, fontFamily: 'inherit', fill: 'currentColor' }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                      angle={-25}
                      textAnchor="end"
                      height={50}
                    />
                    <YAxis tick={{ fontSize: 10, fontFamily: 'inherit', fill: 'currentColor' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      cursor={{ fill: 'rgba(183, 166, 246, 0.1)' }}
                      formatter={(v: any) => [`${toFaDigits(v)} دقیقه`, 'مطالعه']}
                      contentStyle={{
                        fontFamily: 'inherit',
                        fontSize: 12,
                        borderRadius: 8,
                        background: 'var(--card)',
                        border: '1px solid var(--border-gold)',
                        color: 'var(--foreground)',
                      }}
                      itemStyle={{ color: 'var(--foreground)' }}
                      labelStyle={{ color: 'var(--foreground)' }}
                    />
                    <Bar dataKey="minutes" fill="url(#barGoldGradient)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </div>
      </ScrollReveal>

      {/* ===== 4. Heatmap calendar ===== */}
      <ScrollReveal type="up" delay={150}>
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[var(--gold)]" />
                <h3 className="font-bold text-sm">تقویم حرارتی ۳ ماهه</h3>
              </div>
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                <span>کمتر</span>
                {HEATMAP_LEVELS.map((l, i) => (
                  <div
                    key={i}
                    className="w-3 h-3 rounded-sm"
                    style={{ background: l.bg }}
                  />
                ))}
                <span>بیشتر</span>
              </div>
            </div>
            <Heatmap
              data={data.heatmap}
              selected={selectedHeatmap}
              onSelect={setSelectedHeatmap}
            />
            <AnimatePresence>
              {selectedHeatmap && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-3 pt-3 border-t border-border"
                >
                  {(() => {
                    const day = data.heatmap.find(d => d.date === selectedHeatmap);
                    if (!day) return null;
                    const dt = new Date(day.date);
                    const dateStr = dt.toLocaleDateString('fa-IR', { weekday: 'long', day: 'numeric', month: 'long' });
                    return (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{dateStr}</span>
                        <span className="font-bold text-[var(--gold)] tabular-nums">{toFaDigits(day.minutes)} دقیقه مطالعه</span>
                      </div>
                    );
                  })()}
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* ===== 5. Subject radar ===== */}
      <ScrollReveal type="up" delay={200}>
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-[var(--gold)]" />
              <h3 className="font-bold text-sm">نمودار رادار تسلط بر درس‌ها</h3>
            </div>
            {data.subjectRadar.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm text-center">
                <div>
                  <Target className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  هنوز در هیچ درسی سوال پاسخ نکرده‌اید
                </div>
              </div>
            ) : (
              <div className="flex flex-col lg:flex-row items-center gap-4">
                <ResponsiveContainer width="100%" height={280} className="max-w-[360px]">
                  <RadarChart data={data.subjectRadar.map(s => ({ subject: s.title.replace('حقوق ', '').replace('آیین دادرسی ', 'آ.د.'), تسلط: s.accuracy, isWeak: s.isWeak }))}>
                    <PolarGrid stroke="rgba(255, 255, 255,0.15)" />
                    <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fontFamily: 'inherit', fill: 'currentColor' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: 'currentColor' }} stroke="rgba(255, 255, 255,0.1)" />
                    <Radar
                      name="تسلط"
                      dataKey="تسلط"
                      stroke="#9C8BF0"
                      fill="#9C8BF0"
                      fillOpacity={0.3}
                      strokeWidth={2}
                    />
                    <Tooltip
                      formatter={(v: any) => [`${toFaDigits(v)}٪`, 'تسلط']}
                      contentStyle={{
                        fontFamily: 'inherit',
                        fontSize: 12,
                        borderRadius: 8,
                        background: 'var(--card)',
                        border: '1px solid var(--border-gold)',
                        color: 'var(--foreground)',
                      }}
                      itemStyle={{ color: 'var(--foreground)' }}
                      labelStyle={{ color: 'var(--foreground)' }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
                <div className="flex-1 space-y-2 w-full">
                  {data.subjectRadar.slice(0, 5).map(s => {
                    const Icon = getIcon(s.icon);
                    const color = getColor(s.color);
                    return (
                      <div key={s.subjectId} className="flex items-center gap-2 text-xs">
                        <div className={`w-7 h-7 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="flex-1 truncate">{s.title}</span>
                        <span className="text-muted-foreground tabular-nums">{toFaDigits(s.attempts)} تلاش</span>
                        <span className={`font-bold tabular-nums ${s.isWeak ? 'text-rose-400' : 'text-[var(--gold)]'}`}>{toFaDigits(s.accuracy)}٪</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* ===== 6. Weaknesses table — improved design ===== */}
      <ScrollReveal type="up" delay={250}>
        <Card className="glass-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm">نقاط ضعف</h3>
              <Badge variant="outline" className="text-[10px] mr-auto text-muted-foreground">حداقل ۱۰ تلاش</Badge>
            </div>
            {data.weaknesses.length === 0 ? (
              <div className="py-8 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[var(--gold)]/10 text-[var(--gold)] mb-3">
                  <Check className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-foreground">هنوز نقطه ضعفی شناسایی نشده</p>
                <p className="text-xs text-muted-foreground mt-1">حداقل در ۱۰ سوال یک درس پاسخ دهید تا ضعف‌هایت مشخص شود</p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.weaknesses.map((w, idx) => {
                  const Icon = getIcon(w.icon);
                  const color = getColor(w.color);
                  const accColor = w.accuracy < 30 ? 'var(--error)' : w.accuracy < 50 ? 'var(--warning)' : 'var(--success)';
                  return (
                    <div key={w.subjectId} className="flex items-center gap-3 p-3 rounded-xl bg-muted/30 border border-border hover:border-[var(--gold)]/30 transition-colors">
                      <div className="text-xs font-bold text-muted-foreground tabular-nums w-5 text-center shrink-0">{toFaDigits(idx + 1)}</div>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold truncate">{w.title}</p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          {toFaDigits(w.attempts)} تلاش · {w.lastReviewedAt ? formatRelativeTime(w.lastReviewedAt) : 'بدون مرور اخیر'}
                        </p>
                      </div>
                      <div className="text-left shrink-0 min-w-[60px]">
                        <p className="text-base font-extrabold tabular-nums" style={{ color: accColor }}>
                          {toFaDigits(w.accuracy)}٪
                        </p>
                        <p className="text-[9px] text-muted-foreground">نرخ موفقیت</p>
                      </div>
                      <Button
                        size="sm"
                        className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold shrink-0 btn-press h-8 text-xs"
                        onClick={() => startTargetedPractice(w.slug, w.title)}
                      >
                        <Play className="w-3 h-3 ml-1" />تمرین
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* ===== 7. Records ===== */}
      <ScrollReveal type="up" delay={300}>
        <Card className="glass-card border-[var(--gold)]/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <Trophy className="w-4 h-4 text-[var(--gold)]" />
              <h3 className="font-bold text-sm">رکوردها</h3>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <RecordCard
                icon={Flame}
                label="طولانی‌ترین استریک"
                value={toFaDigits(data.records.longestStreak)}
                unit="روز"
                gradient="from-[var(--gold)]/18 to-[var(--gold-dark)]/8"
                iconColor="text-[var(--gold)]"
              />
              <RecordCard
                icon={Clock}
                label="بیشترین دقیقه در یک روز"
                value={toFaDigits(data.records.bestDayMinutes)}
                unit="دقیقه"
                gradient="from-[var(--gold-light)]/12 to-[var(--gold)]/6"
                iconColor="text-[var(--gold-light)]"
              />
              <RecordCard
                icon={Award}
                label="بهترین نمره آزمون"
                value={toFaDigits(data.records.bestExamScore)}
                unit="امتیاز"
                gradient="from-[var(--gold)]/12 to-[#B7A6F6]/6"
                iconColor="text-[#B7A6F6]"
              />
            </div>
            {data.records.currentStreak > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-[var(--gold)]/10 border border-[var(--gold)]/25 flex items-center gap-2">
                <Flame className="w-5 h-5 text-[var(--gold)] flame-pulse" />
                <div className="flex-1 text-sm">
                  <span className="font-bold">{toFaDigits(data.records.currentStreak)} روز</span>
                  <span className="text-muted-foreground"> استریک فعلی — ادامه بده!</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </ScrollReveal>
    </div>
  );

  function startTargetedPractice(subjectSlug: string, subjectTitle: string) {
    fetch(`/api/practice/search?subject=${subjectSlug}&limit=15`)
      .then(r => r.json())
      .then(d => {
        if (!d.questions || d.questions.length === 0) {
          toast.error(`سوالی برای درس ${subjectTitle} یافت نشد`);
          return;
        }
        // Shuffle and take 10
        const shuffled = [...d.questions].sort(() => Math.random() - 0.5).slice(0, 10);
        startPractice(shuffled, 'subject', `تمرین هدفمند: ${subjectTitle}`);
        toast.success('تمرین هدفمند آغاز شد', { description: `${subjectTitle} · ۱۰ سوال` });
      })
      .catch(() => toast.error('خطا در شروع تمرین'));
  }
}

// ====== Heatmap component ======
function Heatmap({
  data,
  selected,
  onSelect,
}: {
  data: Array<{ date: string; minutes: number; level: 0 | 1 | 2 | 3 | 4 | 5 }>;
  selected: string | null;
  onSelect: (d: string) => void;
}) {
  // Build 13 weeks x 7 days = 91 cells (use last 91 days, but show ~13 cols)
  // Group by week starting Saturday
  // Convert: each day has a date — group consecutive 7-day chunks starting from the earliest
  const weeks: Array<Array<typeof data[number] | null>> = [];
  let currentWeek: Array<typeof data[number] | null> = [];

  // Find the first day's weekday to pad the start
  if (data.length > 0) {
    const firstDate = new Date(data[0].date);
    const jsDay = firstDate.getUTCDay();
    const persianDay = (jsDay + 1) % 7; // 0=Sat
    // Pad with nulls before the first day
    for (let i = 0; i < persianDay; i++) currentWeek.push(null);
  }

  for (const day of data) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }

  return (
    <div className="overflow-x-auto -mx-1 px-1 pb-1">
      <div className="flex flex-row-reverse gap-1 min-w-fit" dir="rtl">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day, di) => {
              if (!day) return <div key={di} className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-sm" />;
              const level = HEATMAP_LEVELS[day.level];
              const isSelected = selected === day.date;
              return (
                <button
                  key={di}
                  onClick={() => onSelect(day.date)}
                  title={`${day.date} · ${day.minutes} دقیقه`}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-sm transition-all hover:ring-2 hover:ring-[var(--gold)]/50 ${isSelected ? 'ring-2 ring-[var(--gold)]' : ''}`}
                  style={{ background: level.bg }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ====== Empty state ======
function EmptyState({ onStart }: { onStart: () => void }) {
  return (
    <Card className="glass-card border-[var(--gold)]/20">
      <CardContent className="p-8 text-center">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, type: 'spring' }}
          className="w-20 h-20 rounded-3xl bg-gradient-to-br from-[var(--gold)] to-[var(--gold-dark)] flex items-center justify-center mx-auto mb-4 shadow-xl"
        >
          <BarChart3 className="w-10 h-10 text-[var(--navy)]" />
        </motion.div>
        <h2 className="text-xl font-bold mb-2">داشبورد تحلیلی شما آماده است</h2>
        <p className="text-sm text-muted-foreground mb-1 max-w-md mx-auto">
          به محض شروع مطالعه، تمرین یا آزمون، این داشبورد با داده‌های واقعی شما پر می‌شود.
        </p>
        <p className="text-xs text-muted-foreground mb-6">
          نمودار زمان، تقویم حرارتی، نقاط ضعف و رکوردها همگی به‌صورت زنده به‌روزرسانی می‌شوند.
        </p>
        <Button
          size="lg"
          onClick={onStart}
          className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press"
        >
          <Zap className="w-4 h-4 ml-2" />شروع مطالعه
        </Button>
      </CardContent>
    </Card>
  );
}

// ====== Stat card ======
function StatCard({
  icon: Icon,
  label,
  value,
  subValue,
  accent,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  subValue?: string;
  accent: 'gold' | 'blue' | 'emerald' | 'rose';
}) {
  const colorMap = {
    gold: { bg: 'bg-[var(--gold)]/10', text: 'text-[var(--gold)]', ring: 'ring-[var(--gold)]/20' },
    blue: { bg: 'bg-blue-500/10', text: 'text-blue-400', ring: 'ring-blue-500/20' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', ring: 'ring-emerald-500/20' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-400', ring: 'ring-rose-500/20' },
  }[accent];

  return (
    <Card className={`glass-card overflow-hidden`}>
      <CardContent className="p-3">
        <div className="flex items-start justify-between mb-2">
          <div className={`w-9 h-9 rounded-xl ${colorMap.bg} ${colorMap.text} flex items-center justify-center`}>
            <Icon className="w-4 h-4" />
          </div>
        </div>
        <p className="text-xl font-bold tabular-nums">{value}</p>
        <p className="text-[10px] text-muted-foreground leading-tight">{label}</p>
        {subValue && <p className="text-[9px] text-muted-foreground mt-0.5">{subValue}</p>}
      </CardContent>
    </Card>
  );
}

// ====== Record card ======
function RecordCard({
  icon: Icon,
  label,
  value,
  unit,
  gradient,
  iconColor,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  unit: string;
  gradient: string;
  iconColor: string;
}) {
  return (
    <div className={`p-3 rounded-xl bg-gradient-to-br ${gradient} border border-border/50 text-center`}>
      <Icon className={`w-6 h-6 ${iconColor} mx-auto mb-1.5`} />
      <p className="text-xl font-bold tabular-nums">{value}</p>
      <p className="text-[9px] text-muted-foreground leading-tight">{unit}</p>
      <p className="text-[10px] text-muted-foreground mt-1 leading-tight">{label}</p>
    </div>
  );
}
