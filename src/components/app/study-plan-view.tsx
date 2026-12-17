'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  CalendarDays, Clock, Check, ChevronLeft, Zap, Sparkles,
  BookOpen, Brain, Layers, RefreshCw, Play, Target, Coffee,
  BarChart3,
} from 'lucide-react';
import { getIcon, getColor, toFaDigits, formatRelativeTime } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';
import SwipeRow from '@/components/react-bits/SwipeRow';
import { StudyWizard, EXAM_TYPE_LABELS } from './study-wizard';
import { AnalyticsDashboard } from './analytics-dashboard';
import { DailyMissionsCard } from './daily-missions-card';
import { SubjectPriorityView } from './subject-priority';

const ACTIVITY_ICONS: Record<string, any> = {
  lesson: BookOpen,
  quiz: Brain,
  flashcard: Layers,
  exam: Target,
  review: RefreshCw,
};

const ACTIVITY_LABELS: Record<string, string> = {
  lesson: 'درس‌نامه',
  quiz: 'تمرین سوال',
  flashcard: 'فلش‌کارت',
  exam: 'آزمون',
  review: 'مرور',
};

export function StudyPlanView() {
  const setView = useNav((s) => s.setView);
  const [showWizard, setShowWizard] = useState(false);
  const [todayData, setTodayData] = useState<any>(null);
  const [weekData, setWeekData] = useState<any>(null);
  const [wizardData, setWizardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  // Wizard auto-open only on FIRST load — never re-open after completing/dismissing
  // (fixes bug: stale cached GET returned hasPlan=false right after POST, re-opening wizard from step 1)
  const wizardDismissedRef = useRef(false);

  const loadData = useCallback(() => {
    Promise.all([
      fetch('/api/study-planner/today', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/study-planner/week', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      fetch('/api/study-planner/wizard', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
    ]).then(([today, week, wizard]) => {
      setTodayData(today);
      setWeekData(week);
      setWizardData(wizard);
      if (wizard && !wizard.hasPlan && !wizardDismissedRef.current) setShowWizard(true);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const completeItem = async (itemId: string) => {
    const r = await fetch('/api/study-planner/today', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    });
    if (r.ok) {
      const result = await r.json();
      toast.success(`+${toFaDigits(result.xpEarned)} امتیاز!`, { description: 'کار انجام شد' });
      // Vibrate if available
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(50);
      loadData();
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    );
  }

  if (showWizard) {
    return <StudyWizard onComplete={() => { wizardDismissedRef.current = true; setShowWizard(false); loadData(); }} onClose={() => { wizardDismissedRef.current = true; setShowWizard(false); }} />;
  }

  // If analytics tab is selected, redirect to analytics
  if (typeof window !== 'undefined' && window.location.search.includes('tab=analytics')) {
    setTimeout(() => setView({ name: 'analytics' }), 100);
  }

  const today = todayData;
  const week = weekData;

  return (
    <div className="analysis-matte space-y-4">

      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">برنامه امروز</h1>
              <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1.5 flex-wrap">
                <span>مطالعه هوشمند وکیلای</span>
                {wizardData?.examTarget && EXAM_TYPE_LABELS[wizardData.examTarget] && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold"
                    style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}
                  >
                    آمادگی برای: {EXAM_TYPE_LABELS[wizardData.examTarget]}
                  </span>
                )}
                {todayData?.goalInfo?.daysLeft != null && (
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold"
                    style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
                  >
                    {toFaDigits(todayData.goalInfo.daysLeft)} روز تا هدف
                  </span>
                )}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowWizard(true)} className="shrink-0">
            <RefreshCw className="w-3.5 h-3.5 ml-1" />بازسازی
          </Button>
        </header>
      </ScrollReveal>

      {/* Daily missions card */}
      <ScrollReveal type="up" delay={50}>
        <DailyMissionsCard />
      </ScrollReveal>

      {/* Rest day message */}
      {today?.isRestDay && (
        <ScrollReveal type="up" delay={100}>
          <Card className="glass-card border-[var(--gold)]/20">
            <CardContent className="p-5 text-center">
              <Coffee className="w-12 h-12 mx-auto text-[var(--gold)] mb-2" />
              <h3 className="font-bold text-base mb-1">امروز روز استراحت توست</h3>
              <p className="text-xs text-muted-foreground mb-3">بدون برنامه‌ریزی، فقط مرور سبک</p>
              <Button size="sm" variant="outline" onClick={() => setView({ name: 'flashcards' })}>
                <Layers className="w-3.5 h-3.5 ml-1" />مرور فلش‌کارت
              </Button>
            </CardContent>
          </Card>
        </ScrollReveal>
      )}

      {/* Today's progress ring */}
      {today && !today.isRestDay && (
        <ScrollReveal type="up" delay={100}>
          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sm">پیشرفت امروز</h3>
                <span className="text-2xl font-bold text-[var(--gold)] tabular-nums">{toFaDigits(today.progress)}٪</span>
              </div>
              <Progress value={today.progress} className="h-3 mb-2" />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{toFaDigits(today.completedCount)} از {toFaDigits(today.totalCount)} انجام شد</span>
                {today.suggestion && today.suggestion.type !== 'done' && (
                  <span className="text-[var(--gold)]">بهترین کار بعدی</span>
                )}
              </div>
            </CardContent>
          </Card>
        </ScrollReveal>
      )}

      {/* Best next suggestion */}
      {today?.suggestion && today.suggestion.type !== 'done' && (
        <ScrollReveal type="up" delay={150}>
          <Card className="glass-card border-[var(--gold)]/30 pulse-ring">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-4 h-4 text-[var(--gold)]" />
                <span className="text-xs font-bold text-[var(--gold)]">پیشنهاد وکیلای</span>
              </div>
              <p className="text-sm font-medium mb-3">{today.suggestion.title}</p>
              <Button
                size="sm"
                className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press"
                onClick={() => {
                  const type = today.suggestion.type;
                  if (type === 'lesson') setView({ name: 'subjects' });
                  else if (type === 'quiz') setView({ name: 'subjects' });
                  else if (type === 'flashcard') setView({ name: 'flashcards' });
                  else if (type === 'exam') setView({ name: 'exam-config' });
                  else if (type === 'review') setView({ name: 'review' });
                }}
              >
                <Play className="w-4 h-4 ml-1" />شروع مستقیم
              </Button>
            </CardContent>
          </Card>
        </ScrollReveal>
      )}

      {/* Today's items list */}
      {today && !today.isRestDay && today.todayItems.length > 0 && (
        <ScrollReveal type="up" delay={200}>
          <div>
            <h3 className="text-sm font-bold mb-2 px-1">کارهای امروز</h3>
            <div className="space-y-2">
              {today.todayItems.map((item: any, idx: number) => {
                const Icon = ACTIVITY_ICONS[item.activityType] || BookOpen;
                const subject = item.subject;
                const color = subject ? getColor(subject.color) : getColor('amber');
                return (
                  /* v27 — SwipeRow ری‌اکت‌بیتس: کشیدن برای تکمیل (سواپ کامل = بنفش) */
                  <SwipeRow
                    key={item.id}
                    height={88}
                    radius={16}
                    direction="left"
                    fullSwipe
                    rowColor="var(--card)"
                    drawerColor="#18181b"
                    actionColor="#C14E33"
                    textColor="var(--foreground)"
                    label={item.title || 'کار برنامه'}
                    disabled={item.isCompleted}
                    actions={[{ id: 'complete', label: 'انجام شد', icon: <Check className="w-4 h-4" /> }]}
                    onCommit={() => completeItem(item.id)}
                  >
                    <Card className={`glass-card w-full h-full py-0 gap-0 justify-center ${item.isCompleted ? 'opacity-60' : ''}`}>
                      <CardContent className="p-3 flex items-center gap-3 min-w-0">
                      <button
                        onClick={() => !item.isCompleted && completeItem(item.id)}
                        disabled={item.isCompleted}
                        className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${
                          item.isCompleted ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-border hover:border-[var(--gold)]'
                        }`}
                      >
                        {item.isCompleted ? <Check className="w-4 h-4" /> : <span className="text-[10px]">{toFaDigits(idx + 1)}</span>}
                      </button>
                      <div className={`w-8 h-8 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {item.title || `${ACTIVITY_LABELS[item.activityType] || item.activityType}${subject ? ` - ${subject.title}` : ''}`}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {item.detail ? `${item.detail} · ` : ''}{toFaDigits(item.hour)}:۰۰
                        </p>
                      </div>
                      {item.isCompleted && <Badge variant="outline" className="text-[9px] text-emerald-400">انجام شد</Badge>}
                      </CardContent>
                    </Card>
                  </SwipeRow>
                );
              })}
            </div>
          </div>
        </ScrollReveal>
      )}

      {/* Week view */}
      {week && week.hasPlan && (
        <ScrollReveal type="up" delay={300}>
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold px-1">برنامه هفته</h3>
              <span className="text-xs text-muted-foreground">{toFaDigits(week.completedCount)}/{toFaDigits(week.totalCount)}</span>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {week.days.map((day: any) => (
                <div key={day.dayOfWeek} className="text-center">
                  <p className="text-[9px] text-muted-foreground mb-1 truncate">{day.dayName.slice(0, 2)}</p>
                  <div className="space-y-1">
                    {day.items.length === 0 ? (
                      <div className="h-6 rounded bg-muted/30 flex items-center justify-center">
                        <span className="text-[8px] text-muted-foreground">-</span>
                      </div>
                    ) : (
                      day.items.map((item: any) => {
                        const color = item.subject ? getColor(item.subject.color) : getColor('amber');
                        return (
                          <div key={item.id} className={`h-6 rounded ${item.isCompleted ? 'bg-emerald-500/30' : color.bgLight} flex items-center justify-center`}>
                            <span className="text-[8px]">{toFaDigits(item.hour)}</span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      )}

      {/* Subject prioritization — moved from dashboard (مسیر) */}
      <ScrollReveal type="up" delay={250}>
        <SubjectPriorityView />
      </ScrollReveal>

      {/* Analytics Dashboard — merged into study plan */}
      <AnalyticsDashboard />
    </div>
  );
}

// ===== Sub-tabs (امروز / تحلیل‌ها) =====
function SubTabs({
  tab,
  setTab,
}: {
  tab: 'today' | 'analytics';
  setTab: (t: 'today' | 'analytics') => void;
}) {
  return (
    <div className="flex gap-1 p-1 rounded-xl bg-muted/40 border border-border">
      <button
        onClick={() => setTab('today')}
        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all btn-press ${
          tab === 'today' ? 'bg-[var(--gold)] text-[var(--navy)] font-bold' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <CalendarDays className="w-3.5 h-3.5" />
        امروز
      </button>
      <button
        onClick={() => setTab('analytics')}
        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-all btn-press ${
          tab === 'analytics' ? 'bg-[var(--gold)] text-[var(--navy)] font-bold' : 'text-muted-foreground hover:text-foreground'
        }`}
      >
        <BarChart3 className="w-3.5 h-3.5" />
        تحلیل‌ها
      </button>
    </div>
  );
}

