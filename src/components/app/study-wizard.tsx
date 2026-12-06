'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import {
  Calendar, Clock, Target, BookOpen, Check, ChevronLeft,
  Sparkles, PartyPopper,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';

const DAYS = [
  { id: 0, label: 'شنبه' },
  { id: 1, label: 'یکشنبه' },
  { id: 2, label: 'دوشنبه' },
  { id: 3, label: 'سه‌شنبه' },
  { id: 4, label: 'چهارشنبه' },
  { id: 5, label: 'پنجشنبه' },
  { id: 6, label: 'جمعه' },
];

const HOURS = [0.5, 1, 1.5, 2, 2.5, 3, 4];
const START_TIMES = [6, 8, 10, 12, 14, 16, 18, 20, 22];

// انواع آزمون هدف
const EXAM_TYPES = [
  { id: 'qazaviat', label: 'قضاوت', desc: 'آزمون قضاییه' },
  { id: 'vekalat', label: 'کانون وکلا', desc: 'آزمون وکالت کانون وکلا و وکالت سراسری' },
  { id: 'eskoda', label: 'اسکودا', desc: 'آزمون اسکودا' },
  { id: 'sardaftari', label: 'سردفتری', desc: 'آزمون سردفتری اسناد رسمی' },
];

export const EXAM_TYPE_LABELS: Record<string, string> = {
  qazaviat: 'قضاوت',
  vekalat: 'کانون وکلا',
  eskoda: 'اسکودا',
  sardaftari: 'سردفتری',
};

export function StudyWizard({ onComplete, onClose }: { onComplete: () => void; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [examType, setExamType] = useState<string>('');
  const [studyDays, setStudyDays] = useState<number[]>([]);
  const [hoursPerDay, setHoursPerDay] = useState(1);
  const [startTime, setStartTime] = useState(18);
  const [examDate, setExamDate] = useState('');
  const [dailyGoal, setDailyGoal] = useState(60);
  const [focusSubjects, setFocusSubjects] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  // Load subjects
  useState(() => {
    fetch('/api/subjects').then(r => r.json()).then(d => setSubjects(d.subjects || []));
  });

  const toggleDay = (dayId: number) => {
    setStudyDays(prev => prev.includes(dayId) ? prev.filter(d => d !== dayId) : [...prev, dayId]);
  };

  const toggleSubject = (subjectId: string) => {
    setFocusSubjects(prev => prev.includes(subjectId) ? prev.filter(s => s !== subjectId) : [...prev, subjectId]);
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/study-planner/wizard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examType,
          studyDays,
          hoursPerDay,
          startTime,
          examDate,
          dailyGoalMinutes: dailyGoal,
          focusSubjects,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      toast.success(result.message || 'برنامه هفتگی‌ات آماده شد!');
      onComplete();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const canProceed =
    step === 0 ? !!examType :
    step === 1 ? studyDays.length > 0 :
    step === 2 ? hoursPerDay > 0 :
    true;

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
        data-lenis-prevent
      >
        {/* Header with progress */}
        <div className="sticky top-0 bg-card border-b border-border p-4 z-10">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-bold text-sm text-[var(--gold)]">برنامه‌ریز مطالعه</h2>
            <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-xs">رد شدن</button>
          </div>
          <div className="flex gap-1">
            {[0, 1, 2, 3, 4].map(i => (
              <div key={i} className={`h-1 flex-1 rounded-full transition-all ${i <= step ? 'bg-[var(--gold)]' : 'bg-muted'}`} />
            ))}
          </div>
        </div>

        <div className="p-5">
          <AnimatePresence mode="wait">
            {/* Step 1: Exam type (قضاوت / وکالت / اسکودا / سردفتری) */}
            {step === 0 && (
              <motion.div key="step0" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <div className="text-center mb-4">
                  <Target className="w-10 h-10 mx-auto text-[var(--gold)] mb-2" />
                  <h3 className="font-bold text-base">برای کدام آزمون آماده می‌شوی؟</h3>
                  <p className="text-xs text-muted-foreground mt-1">برنامه بر اساس آزمون هدف تو چیده می‌شود</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {EXAM_TYPES.map(t => (
                    <button key={t.id} onClick={() => setExamType(t.id)}
                      className={`p-3 rounded-xl border-2 text-center transition-all spring-lift ${examType === t.id ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border'}`}>
                      <div className="text-sm font-bold">{t.label}</div>
                      <div className="text-[10px] text-muted-foreground mt-0.5 leading-4">{t.desc}</div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Step 2: Study days */}
            {step === 1 && (
              <motion.div key="step0" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <div className="text-center mb-4">
                  <Calendar className="w-10 h-10 mx-auto text-[var(--gold)] mb-2" />
                  <h3 className="font-bold text-base">روزهای مطالعه</h3>
                  <p className="text-xs text-muted-foreground mt-1">کدام روزهای هفته آزادی؟</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DAYS.map(d => (
                    <button key={d.id} onClick={() => toggleDay(d.id)}
                      className={`p-3 rounded-xl border-2 text-sm font-medium transition-all spring-lift ${studyDays.includes(d.id) ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border'}`}>
                      {d.label}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Step 3: Hours + Start time */}
            {step === 2 && (
              <motion.div key="step1" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <div className="text-center mb-4">
                  <Clock className="w-10 h-10 mx-auto text-[var(--gold)] mb-2" />
                  <h3 className="font-bold text-base">ساعت مطالعه</h3>
                  <p className="text-xs text-muted-foreground mt-1">هر روز چند ساعت؟</p>
                </div>
                <div className="grid grid-cols-4 gap-2 mb-4">
                  {HOURS.map(h => (
                    <button key={h} onClick={() => setHoursPerDay(h)}
                      className={`p-2 rounded-lg border-2 text-xs font-medium spring-lift ${hoursPerDay === h ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border'}`}>
                      {toFaDigits(h)} ساعت
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mb-2">ساعت شروع ترجیحی:</p>
                <div className="grid grid-cols-3 gap-2">
                  {START_TIMES.map(t => (
                    <button key={t} onClick={() => setStartTime(t)}
                      className={`p-2 rounded-lg border-2 text-xs spring-lift ${startTime === t ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border'}`}>
                      {toFaDigits(t)}:۰۰
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* Step 4: Exam date + Goal */}
            {step === 3 && (
              <motion.div key="step2" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <div className="text-center mb-4">
                  <Target className="w-10 h-10 mx-auto text-[var(--gold)] mb-2" />
                  <h3 className="font-bold text-base">هدف آزمون</h3>
                  <p className="text-xs text-muted-foreground mt-1">تاریخ و هدف روزانه</p>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">تاریخ آزمون (تقویم شمسی)</label>
                    <input type="text" value={examDate} onChange={(e) => setExamDate(e.target.value)} placeholder="۱۴۰۴/۰۵/۱۵"
                      className="w-full p-2.5 rounded-lg bg-muted/30 border border-border text-sm text-center" dir="ltr" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">هدف روزانه: {toFaDigits(dailyGoal)} دقیقه مطالعه</label>
                    <input type="range" min="30" max="240" step="30" value={dailyGoal}
                      onChange={(e) => setDailyGoal(parseInt(e.target.value))}
                      className="w-full accent-[var(--gold)]" />
                    <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                      <span>۳۰ دقیقه</span><span>۲۴۰ دقیقه</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Step 5: Focus subjects */}
            {step === 4 && (
              <motion.div key="step3" initial={{ x: 30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -30, opacity: 0 }}>
                <div className="text-center mb-4">
                  <BookOpen className="w-10 h-10 mx-auto text-[var(--gold)] mb-2" />
                  <h3 className="font-bold text-base">درس‌های کانونی</h3>
                  <p className="text-xs text-muted-foreground mt-1">کدام درس‌ها را تمرکز کنی؟</p>
                </div>
                <div className="space-y-2">
                  {subjects.map(s => {
                    const Icon = getIcon(s.icon);
                    const color = getColor(s.color);
                    const isSelected = focusSubjects.includes(s.id);
                    return (
                      <button key={s.id} onClick={() => toggleSubject(s.id)}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all spring-lift ${isSelected ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border'}`}>
                        <div className={`w-8 h-8 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="flex-1 text-right text-sm font-medium">{s.title}</span>
                        {isSelected && <Check className="w-4 h-4 text-[var(--gold)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Navigation buttons */}
          <div className="flex gap-2 mt-5">
            {step > 0 && (
              <Button variant="outline" onClick={() => setStep(s => s - 1)} className="flex-1">
                قبلی
              </Button>
            )}
            {step < 4 ? (
              <Button onClick={() => setStep(s => s + 1)} disabled={!canProceed} className="flex-1 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
                بعدی
                <ChevronLeft className="w-4 h-4" />
              </Button>
            ) : (
              <Button onClick={handleFinish} disabled={saving} className="flex-1 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold">
                {saving ? 'در حال ساخت...' : <><Sparkles className="w-4 h-4 ml-1" />ساخت برنامه</>}
              </Button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
