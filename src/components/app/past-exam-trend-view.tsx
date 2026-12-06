'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  TrendingUp, ArrowLeft, Award, BarChart3, Sparkles, Zap,
} from 'lucide-react';
import { toFaDigits } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';

export function PastExamTrendView() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/past-exams-vakilo/trend')
      .then(r => r.json())
      .then(d => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  if (!data || data.trend.length === 0) {
    return (
      <div className="space-y-4">
        <button onClick={() => setView({ name: 'past-exams' })} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-4 h-4" />بازگشت
        </button>
        <Card className="glass-card"><CardContent className="p-8 text-center text-muted-foreground">هنوز آزمون گذشته‌ای انجام نداده‌ای</CardContent></Card>
      </div>
    );
  }

  const maxScore = Math.max(...data.trend.map((t: any) => t.score), 1);
  const maxPct = 100;

  return (
    <div className="space-y-4">
      <ScrollReveal type="fade">
        <button onClick={() => setView({ name: 'past-exams' })} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
          <ArrowLeft className="w-4 h-4" />بازگشت به آزمون‌ها
        </button>
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">روند آزمون‌های گذشته</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">{toFaDigits(data.totalExamsTaken)} آزمون انجام شده</p>
          </div>
        </header>
      </ScrollReveal>

      {/* Motivational messages */}
      {data.motivationalMessages?.length > 0 && (
        <ScrollReveal type="up" delay={100}>
          <div className="space-y-2">
            {data.motivationalMessages.map((msg: string, idx: number) => (
              <Card key={idx} className="glass-card">
                <CardContent className="p-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--gold)] shrink-0" />
                  <p className="text-xs sm:text-sm">{msg}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </ScrollReveal>
      )}

      {/* Score trend chart */}
      <ScrollReveal type="up" delay={200}>
        <Card className="glass-card">
          <CardContent className="p-4">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-[var(--gold)]" />نمودار نمره‌ها</h3>
            <div className="flex items-end justify-between gap-2 h-32">
              {data.trend.map((t: any, idx: number) => {
                const heightPct = (t.score / maxScore) * 100;
                const isBest = t.score === data.bestScore;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                    <span className="text-[10px] text-muted-foreground tabular-nums">{toFaDigits(t.score)}</span>
                    <div className="w-full flex-1 flex items-end">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(4, heightPct)}%` }}
                        transition={{ delay: idx * 0.1 }}
                        className={`w-full rounded-t-md ${isBest ? 'bg-[var(--gold)]' : 'bg-[var(--owl-blue)]/60'}`}
                        style={{ minHeight: '4px' }}
                      />
                    </div>
                    <span className="text-[9px] text-muted-foreground truncate">{t.examYear}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Best score */}
      <ScrollReveal type="up" delay={300}>
        <Card className="glass-card">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[var(--gold)]" />
              <span className="text-sm font-bold">بهترین نمره</span>
            </div>
            <span className="text-2xl font-bold text-[var(--gold)] tabular-nums">{toFaDigits(data.bestScore)}</span>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* By subject (last 3 exams) */}
      {data.bySubject?.length > 0 && (
        <ScrollReveal type="up" delay={400}>
          <Card className="glass-card">
            <CardContent className="p-4">
              <h3 className="font-bold text-sm mb-3">عملکرد درس‌ها (۳ آزمون اخیر)</h3>
              <div className="space-y-2">
                {data.bySubject.map((s: any, idx: number) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate">{s.subject}</span>
                      <span className="font-bold tabular-nums shrink-0">{toFaDigits(s.correct)}/{toFaDigits(s.total)} ({toFaDigits(s.percentage)}٪)</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${s.percentage}%` }}
                        transition={{ delay: 0.3 + idx * 0.1 }}
                        className={`h-full rounded-full ${s.percentage >= 70 ? 'bg-emerald-500' : s.percentage >= 40 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </ScrollReveal>
      )}
    </div>
  );
}
