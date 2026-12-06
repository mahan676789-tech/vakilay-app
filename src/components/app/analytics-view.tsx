'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis,
  Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis,
  PolarRadiusAxis, Radar, CartesianGrid,
} from 'recharts';
import {
  TrendingUp, Target, Brain, Award, Clock, Zap, BookOpen,
  BarChart3, Activity, PieChart as PieIcon, AlertCircle, CheckCircle2,
  Calendar,
} from 'lucide-react';
import { getIcon, getColor, DIFFICULTY_LABELS, toFaDigits, formatRelativeTime } from '@/lib/icons';
import { AnalyticsDashboard } from './analytics-dashboard';

interface AnalyticsData {
  user: {
    name: string;
    level: number;
    xp: number;
    streak: number;
    totalQuizzes: number;
    totalCorrect: number;
    totalQuestions: number;
    totalLessons: number;
    accuracy: number;
  };
  weeklyStats: Array<{
    date: string;
    xpEarned: number;
    quizzesTaken: number;
    correctCount: number;
    questionsAns: number;
    lessonsRead: number;
  }>;
  subjects: Array<{
    id: string;
    slug: string;
    title: string;
    icon: string;
    color: string;
    order: number;
    totalTopics: number;
    readTopics: number;
    totalQuestions: number;
    totalAnswered: number;
    totalCorrect: number;
    accuracy: number;
    mastery: number;
    masteryTier: { label: string; tier: string; color: string };
  }>;
  difficultyStats: {
    easy: { total: number; correct: number };
    medium: { total: number; correct: number };
    hard: { total: number; correct: number };
  };
  recentAttempts: Array<{
    id: string;
    mode: string;
    subjectTitle?: string;
    topicTitle?: string;
    startedAt: string;
    finishedAt?: string;
    durationSec: number;
    totalQuestions: number;
    correctCount: number;
    accuracy: number;
    xpEarned: number;
    isExam: boolean;
  }>;
  trends: {
    thisWeekXp: number;
    lastWeekXp: number;
    xpTrend: number;
    thisWeekQuizzes: number;
    thisWeekCorrect: number;
  };
}

export function AnalyticsView() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const u = data.user;
  const xpTrendUp = data.trends.xpTrend >= 0;

  // Chart data
  const weeklyXpData = data.weeklyStats.map((s) => ({
    name: new Date(s.date).toLocaleDateString('fa-IR', { weekday: 'short' }),
    امتیاز: s.xpEarned,
    سوال: s.questionsAns,
  }));

  const subjectRadarData = data.subjects
    .filter((s) => s.totalAnswered > 0)
    .map((s) => ({
      subject: s.title.replace('حقوق ', '').slice(0, 8),
      تسلط: s.mastery,
    }));

  const difficultyData = [
    { name: 'آسان', value: data.difficultyStats.easy.total, correct: data.difficultyStats.easy.correct, fill: '#B7A6F6' },
    { name: 'متوسط', value: data.difficultyStats.medium.total, correct: data.difficultyStats.medium.correct, fill: '#f59e0b' },
    { name: 'دشوار', value: data.difficultyStats.hard.total, correct: data.difficultyStats.hard.correct, fill: '#ef4444' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 flex items-center justify-center text-white shadow-lg shadow-sky-500/20">
          <BarChart3 className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">تحلیل عملکرد</h1>
          <p className="text-sm text-muted-foreground">بررسی پیشرفت و نقاط ضعف</p>
        </div>
      </header>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryCard
          icon={Zap}
          label="امتیاز کل"
          value={toFaDigits(u.xp)}
          trend={xpTrendUp ? `+${toFaDigits(data.trends.xpTrend)}٪` : `${toFaDigits(data.trends.xpTrend)}٪`}
          trendUp={xpTrendUp}
          gradient="from-amber-400 to-orange-500"
        />
        <SummaryCard
          icon={Target}
          label="دقت کلی"
          value={`${toFaDigits(u.accuracy)}٪`}
          trend={`${toFaDigits(u.totalCorrect)}/${toFaDigits(u.totalQuestions)}`}
          trendUp={u.accuracy >= 70}
          gradient="from-violet-400 to-indigo-600"
        />
        <SummaryCard
          icon={Award}
          label="تعداد آزمون"
          value={toFaDigits(u.totalQuizzes)}
          trend={`این هفته: ${toFaDigits(data.trends.thisWeekQuizzes)}`}
          trendUp={true}
          gradient="from-violet-400 to-purple-500"
        />
        <SummaryCard
          icon={BookOpen}
          label="درس‌های خوانده"
          value={toFaDigits(u.totalLessons)}
          trend="مبحث تکمیل شده"
          trendUp={true}
          gradient="from-sky-400 to-cyan-500"
        />
      </div>

      {/* Weekly XP chart */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="w-4 h-4 text-primary" />
            پیشرفت امتیاز در ۳۰ روز اخیر
          </CardTitle>
          <CardDescription className="text-xs">
            مجموع امتیاز کسب‌شده در هر روز
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={weeklyXpData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <defs>
                <linearGradient id="xpGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9C8BF0" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#9C8BF0" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.05)" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fontFamily: 'inherit' }} />
              <YAxis tick={{ fontSize: 11, fontFamily: 'inherit' }} />
              <Tooltip
                contentStyle={{
                  fontFamily: 'inherit',
                  fontSize: 12,
                  borderRadius: 8,
                  border: '1px solid rgba(0,0,0,0.1)',
                }}
              />
              <Line
                type="monotone"
                dataKey="امتیاز"
                stroke="#9C8BF0"
                strokeWidth={3}
                dot={{ fill: '#9C8BF0', r: 3 }}
                activeDot={{ r: 6, fill: '#9C8BF0' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Subject mastery radar + Difficulty pie */}
      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Brain className="w-4 h-4 text-violet-500" />
              تسلط در دروس مختلف
            </CardTitle>
            <CardDescription className="text-xs">
              درصد تسلط شما در هر درس
            </CardDescription>
          </CardHeader>
          <CardContent>
            {subjectRadarData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-center text-muted-foreground text-sm">
                <div className="space-y-2">
                  <AlertCircle className="w-8 h-8 mx-auto opacity-50" />
                  <p>هنوز داده کافی برای نمودار ندارید</p>
                  <p className="text-xs">حداقل در یک آزمون شرکت کنید</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={subjectRadarData}>
                  <PolarGrid stroke="rgba(0,0,0,0.1)" />
                  <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fontFamily: 'inherit' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                  <Radar
                    name="تسلط"
                    dataKey="تسلط"
                    stroke="#8b5cf6"
                    fill="#8b5cf6"
                    fillOpacity={0.4}
                    strokeWidth={2}
                  />
                  <Tooltip
                    contentStyle={{
                      fontFamily: 'inherit',
                      fontSize: 12,
                      borderRadius: 8,
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <PieIcon className="w-4 h-4 text-rose-500" />
              توزیع دقت بر اساس سختی
            </CardTitle>
            <CardDescription className="text-xs">
              عملکرد شما در سوالات آسان، متوسط و دشوار
            </CardDescription>
          </CardHeader>
          <CardContent>
            {difficultyData.every((d) => d.value === 0) ? (
              <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">
                هنوز داده‌ای ثبت نشده
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={difficultyData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {difficultyData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      fontFamily: 'inherit',
                      fontSize: 12,
                      borderRadius: 8,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
            <div className="mt-3 space-y-2">
              {difficultyData.map((d) => {
                const acc = d.value > 0 ? Math.round((d.correct / d.value) * 100) : 0;
                return (
                  <div key={d.name} className="flex items-center gap-2 text-xs">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: d.fill }} />
                    <span className="flex-1">{d.name}</span>
                    <span className="text-muted-foreground tabular-nums">{toFaDigits(d.correct)}/{toFaDigits(d.value)}</span>
                    <Badge variant="outline" className="text-[10px] tabular-nums">
                      {toFaDigits(acc)}٪
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Subject mastery bars */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="w-4 h-4 text-violet-500" />
            پیشرفت در هر درس
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.subjects.map((s) => {
            const Icon = getIcon(s.icon);
            const color = getColor(s.color);
            return (
              <div key={s.id} className="space-y-1">
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-xs mb-0.5">
                      <span className="font-medium truncate">{s.title}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">
                          {s.masteryTier.label}
                        </Badge>
                        <span className="font-bold tabular-nums">{toFaDigits(s.mastery)}٪</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span>{toFaDigits(s.readTopics)}/{toFaDigits(s.totalTopics)} مبحث</span>
                      <span>·</span>
                      <span>{toFaDigits(s.totalAnswered)} پاسخ</span>
                      {s.totalAnswered > 0 && (
                        <>
                          <span>·</span>
                          <span>دقت {toFaDigits(s.accuracy)}٪</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <Progress value={s.mastery} className="h-1.5" />
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Recent attempts */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="w-4 h-4 text-primary" />
            آزمون‌های اخیر
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentAttempts.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground text-sm">
              هنوز آزمونی ثبت نشده است
            </div>
          ) : (
            <div className="space-y-2">
              {data.recentAttempts.slice(0, 8).map((a) => (
                <div key={a.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    a.isExam ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-400' :
                    a.accuracy >= 70 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400' :
                    a.accuracy >= 50 ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400' :
                    'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400'
                  }`}>
                    {a.isExam ? <Brain className="w-4 h-4" /> : a.accuracy >= 70 ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {a.isExam ? 'آزمون شبیه‌ساز' : a.subjectTitle || a.topicTitle || 'آزمون'}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {a.finishedAt ? formatRelativeTime(a.finishedAt) : 'در حال انجام'} · {toFaDigits(a.totalQuestions)} سوال
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-sm font-bold tabular-nums ${
                      a.accuracy >= 70 ? 'text-emerald-600 dark:text-emerald-400' :
                      a.accuracy >= 50 ? 'text-amber-600 dark:text-amber-400' :
                      'text-rose-600 dark:text-rose-400'
                    }`}>
                      {toFaDigits(a.accuracy)}٪
                    </span>
                    {a.xpEarned > 0 && (
                      <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">
                        +{toFaDigits(a.xpEarned)}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rich analytics dashboard — merged from study-plan section */}
      <AnalyticsDashboard />
    </div>
  );
}

function SummaryCard({
  icon: Icon, label, value, trend, trendUp, gradient,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  trend: string;
  trendUp: boolean;
  gradient: string;
}) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-2">
          <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${gradient} text-white flex items-center justify-center`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className={`text-[10px] font-medium flex items-center gap-0.5 ${
            trendUp ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
          }`}>
            {trendUp ? '↑' : '↓'} {trend}
          </div>
        </div>
        <p className="text-xl font-bold tabular-nums">{value}</p>
        <p className="text-[11px] text-muted-foreground">{label}</p>
      </CardContent>
    </Card>
  );
}
