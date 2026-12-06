'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  Trophy, Zap, Target, Clock, CheckCircle2, XCircle, BookOpen,
  ArrowLeft, RefreshCw, Home, Crown, Sparkles, TrendingUp, Brain,
} from 'lucide-react';
import { DIFFICULTY_LABELS, toFaDigits, TIER_LABELS } from '@/lib/icons';
import { Confetti } from './confetti';

interface QuizResult {
  attemptId: string;
  totalQuestions: number;
  correctCount: number;
  accuracy: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
  newBadges: { slug: string; title: string; tier: string }[];
  durationSec: number;
  isExam?: boolean;
  details: Array<{
    questionId: string;
    stem: string;
    choices: string[];
    selectedChoice: number | null;
    correctChoice: number;
    isCorrect: boolean;
    explanation: string;
    difficulty?: string;
    year?: string | null;
    index: number;
  }>;
}

export function QuizResultView({ attemptId }: { attemptId: string }) {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<QuizResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/quiz/${attemptId}`)
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [attemptId]);

  // Fire confetti on excellent score or new badges
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  useEffect(() => {
    if (data && (data.accuracy >= 80 || data.newBadges.length > 0)) {
      setConfettiTrigger((c) => c + 1);
    }
  }, [data]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  const accuracy = data.accuracy ?? 0;
  const isExcellent = accuracy >= 80;
  const isGood = accuracy >= 60;
  const isPoor = accuracy < 50;

  const formatTime = (sec: number) => {
    const s = sec || 0;
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${toFaDigits(m)}:${r.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <Confetti trigger={confettiTrigger} count={120} />

      {/* Hero result card */}
      <Card className={`relative overflow-hidden border-0 ${
        isExcellent ? 'bg-[var(--navy)]' :
        isGood ? 'bg-gradient-to-br from-sky-500 to-indigo-600' :
        'bg-gradient-to-br from-orange-500 to-rose-600'
      } text-white shadow-xl`}>
        <div className="absolute inset-0 opacity-20 bg-pattern" />
        <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/10 blur-3xl" />

        {/* Floating sparkles */}
        {isExcellent && (
          <div className="absolute inset-0 pointer-events-none">
            {Array.from({ length: 8 }).map((_, i) => (
              <Sparkles
                key={i}
                className="absolute w-4 h-4 text-white/60 pop-in"
                style={{
                  top: `${15 + Math.random() * 70}%`,
                  left: `${15 + Math.random() * 70}%`,
                  animationDelay: `${Math.random() * 0.8}s`,
                }}
              />
            ))}
          </div>
        )}

        <CardContent className="relative p-6 sm:p-8 text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/30 mb-4 pop-in">
            {data.isExam ? <Brain className="w-10 h-10 sm:w-12 sm:h-12 text-white" /> : <Trophy className="w-10 h-10 sm:w-12 sm:h-12 text-amber-300" />}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold mb-1">
            {isExcellent ? 'عالی بود!' : isGood ? 'آفرین، خوب بود' : 'تلاش بیشتری لازم است'}
          </h1>
          <p className="text-white/80 text-sm mb-5">
            {isExcellent ? 'به تسلط رسیده‌اید، ادامه دهید' :
             isGood ? 'رو به جلو حرکت می‌کنید' :
             'برای تسلط بیشتر، درس‌نامه را مرور کنید'}
          </p>

          {/* Big score */}
          <div className="bg-white/15 backdrop-blur-sm rounded-2xl p-5 inline-block">
            <p className="text-5xl sm:text-6xl font-bold tabular-nums">
              {toFaDigits(data.correctCount)}
              <span className="text-2xl sm:text-3xl text-white/70"> / {toFaDigits(data.totalQuestions)}</span>
            </p>
            <p className="text-sm text-white/80 mt-1">
              دقت: {toFaDigits(accuracy)}٪
            </p>
          </div>

          {/* Stats row */}
          <div className="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="bg-white/15 rounded-xl p-3">
              <Zap className="w-4 h-4 mx-auto mb-1 text-amber-300" />
              <p className="text-lg font-bold tabular-nums">+{toFaDigits(data.xpEarned)}</p>
              <p className="text-[10px] text-white/80">امتیاز</p>
            </div>
            <div className="bg-white/15 rounded-xl p-3">
              <Target className="w-4 h-4 mx-auto mb-1 text-emerald-300" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(accuracy)}٪</p>
              <p className="text-[10px] text-white/80">دقت</p>
            </div>
            <div className="bg-white/15 rounded-xl p-3">
              <Clock className="w-4 h-4 mx-auto mb-1 text-sky-300" />
              <p className="text-lg font-bold tabular-nums">{formatTime(data.durationSec)}</p>
              <p className="text-[10px] text-white/80">زمان</p>
            </div>
          </div>

          {/* Exam bonus badge */}
          {data.isExam && (
            <div className="mt-4 bg-violet-400/20 backdrop-blur-sm border border-violet-200/40 rounded-xl p-3 inline-flex items-center gap-2 text-xs">
              <Brain className="w-4 h-4 text-violet-200" />
              <span>پاداش آزمون شبیه‌ساز اعمال شد ({toFaDigits(1.5)} برابر)</span>
            </div>
          )}

          {/* Level up banner */}
          {data.leveledUp && (
            <div className="mt-4 bg-amber-400 text-amber-950 rounded-xl p-3 flex items-center justify-center gap-2 pop-in glow-pulse">
              <Crown className="w-5 h-5" />
              <span className="font-bold">تبریک! به سطح {toFaDigits(data.newLevel)} رسیدید</span>
            </div>
          )}

          {/* New badges */}
          {data.newBadges.length > 0 && (
            <div className="mt-3 space-y-2">
              {data.newBadges.map((b, idx) => {
                const tierLabel = TIER_LABELS[b.tier] || TIER_LABELS.bronze;
                return (
                  <div
                    key={b.slug}
                    className={`bg-gradient-to-l ${tierLabel.gradient} text-white rounded-xl p-3 flex items-center justify-center gap-2 pop-in`}
                    style={{ animationDelay: `${idx * 0.2}s` }}
                  >
                    <Trophy className="w-5 h-5" />
                    <span className="font-bold">نشان جدید: {b.title}</span>
                    <Badge variant="outline" className="text-[10px] bg-white/20 text-white border-white/40">
                      {tierLabel.label}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={() => setView({ name: 'dashboard' })} className="h-12">
          <Home className="w-4 h-4 ml-1" />
          خانه
        </Button>
        <Button variant="outline" onClick={() => setView({ name: 'analytics' })} className="h-12">
          <TrendingUp className="w-4 h-4 ml-1" />
          تحلیل
        </Button>
        <Button onClick={() => setView({ name: 'subjects' })} className="h-12 bg-primary">
          <BookOpen className="w-4 h-4 ml-1" />
          ادامه
        </Button>
      </div>

      {/* Review questions */}
      <div>
        <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          مرور سوالات و پاسخ‌های تشریحی
        </h2>
        <div className="space-y-3">
          {data.details.map((d) => (
            <Card key={d.questionId} className={`overflow-hidden ${
              d.isCorrect ? 'border-[var(--gold)]/30' : 'border-rose-200 dark:border-rose-500/30'
            }`}>
              <CardContent className="p-0">
                <div className={`px-4 py-2 flex items-center justify-between text-xs ${
                  d.isCorrect
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400'
                }`}>
                  <span className="flex items-center gap-1.5 font-medium">
                    {d.isCorrect ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                    {d.isCorrect ? 'صحیح' : 'نادرست'}
                  </span>
                  <div className="flex items-center gap-2">
                    {d.difficulty && (
                      <Badge variant="outline" className={`text-[10px] ${DIFFICULTY_LABELS[d.difficulty]?.class || ''}`}>
                        {DIFFICULTY_LABELS[d.difficulty]?.label || d.difficulty}
                      </Badge>
                    )}
                    <span className="text-muted-foreground">سوال {toFaDigits(d.index + 1)}</span>
                  </div>
                </div>
                <div className="p-4 sm:p-5">
                  <p className="font-medium text-sm sm:text-base mb-3 leading-7">{d.stem}</p>
                  <div className="space-y-1.5">
                    {d.choices.map((c, idx) => {
                      const isCorrect = idx + 1 === d.correctChoice;
                      const isSelected = idx + 1 === d.selectedChoice;
                      return (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-lg text-sm flex items-center gap-2 ${
                            isCorrect
                              ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-[var(--gold)]/30'
                              : isSelected
                                ? 'bg-rose-100 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                                : 'bg-muted/50 text-muted-foreground'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            isCorrect ? 'bg-emerald-500 text-white' :
                            isSelected ? 'bg-rose-500 text-white' : 'bg-muted-foreground/30'
                          }`}>
                            {(['۱', '۲', '۳', '۴'])[idx]}
                          </div>
                          <span className="flex-1">{c}</span>
                          {isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                          {isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />}
                        </div>
                      );
                    })}
                  </div>
                  {d.explanation && (
                    <div className="mt-3 bg-primary/5 dark:bg-primary/10 border-r-4 border-primary rounded-lg p-3">
                      <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                        <BookOpen className="w-3 h-3" />
                        تشریح پاسخ
                      </p>
                      <p className="text-sm leading-7">{d.explanation}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Bottom action */}
      <div className="text-center pt-2">
        <Button variant="ghost" onClick={() => setView({ name: 'dashboard' })}>
          بازگشت به داشبورد
          <ArrowLeft className="w-4 h-4 mr-1" />
        </Button>
      </div>
    </div>
  );
}
