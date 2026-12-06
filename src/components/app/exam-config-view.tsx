'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { useExamStore } from '@/store/exam';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  FileText, Clock, Target, AlertCircle, ChevronLeft, Play,
  Shield, BookOpen, Zap, Check, Minus, Plus, FileEdit, History, Users, Brain, Loader2,
} from 'lucide-react';
import { getIcon, getColor, toFaDigits } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';

interface SubjectItem {
  id: string;
  slug: string;
  title: string;
  icon: string;
  color: string;
  totalQuestions: number;
}

export function ExamConfigView() {
  const setView = useNav((s) => s.setView);
  const startExam = useExamStore((s) => s.startExam);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'select' | 'full' | 'custom' | 'ready'>('select');
  const [selectedSubjects, setSelectedSubjects] = useState<Set<string>>(new Set());
  const [questionCount, setQuestionCount] = useState(30);
  const [durationMin, setDurationMin] = useState(60);
  const [config, setConfig] = useState<any>(null);
  const [starting, setStarting] = useState(false);
  const [examData, setExamData] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/subjects').then(r => r.json()).catch(() => ({ subjects: [] })),
      fetch('/api/builder/stats').then(r => r.json()).catch(() => null),
    ]).then(([subs, stats]) => {
      setSubjects(subs.subjects || []);
      // Get config from stats if available
      if (stats?.config) setConfig(stats.config);
    }).finally(() => setLoading(false));
  }, []);

  const handleStartExam = async () => {
    setStarting(true);
    try {
      const payload: any = { mode: mode === 'ready' ? 'custom' : mode };
      if (mode === 'custom' || (mode === 'ready' && examData?.mode === 'custom')) {
        payload.subjectIds = Array.from(selectedSubjects);
        payload.questionCount = questionCount;
        payload.durationMin = durationMin;
      }
      const r = await fetch('/api/exam/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      startExam(result);
      setView({ name: 'dashboard' }); // Triggers exam player
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setStarting(false);
    }
  };

  // Ready screen
  if (mode === 'ready') {
    const isFull = examData?.mode === 'full';
    const finalQ = isFull ? (config?.exam_full_question_count || 100) : questionCount;
    const finalD = isFull ? (config?.exam_full_duration_min || 190) : durationMin;
    const negRatio = config?.exam_negative_score_ratio || 3;

    return (
      <div className="space-y-5 max-w-md mx-auto">
        {/* v28 — نوار «نوع آزمون / تنظیمات / آمادهٔ شروع» به درخواست کاربر حذف شد */}
        <ScrollReveal type="fade">
          <div className="text-center pt-4">
            <motion.div
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ repeat: Infinity, duration: 2 }}
              className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-[var(--gold)] text-[var(--navy)] mb-4"
            >
              <Shield className="w-12 h-12" />
            </motion.div>
            <h1 className="text-2xl font-bold mb-1">آماده‌ای؟</h1>
            <p className="text-sm text-muted-foreground">{isFull ? 'آزمون کامل شبیه‌ساز' : 'آزمون سفارشی'}</p>
          </div>
        </ScrollReveal>

        <ScrollReveal type="up" delay={100}>
          <Card className="glass-card">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                <span className="flex items-center gap-2 text-sm"><FileText className="w-4 h-4 text-[var(--gold)]" />تعداد سوال</span>
                <span className="font-bold text-lg tabular-nums">{toFaDigits(finalQ)}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                <span className="flex items-center gap-2 text-sm"><Clock className="w-4 h-4 text-[var(--gold)]" />مدت آزمون</span>
                <span className="font-bold text-lg tabular-nums">{toFaDigits(finalD)} دقیقه</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-xl bg-muted/50">
                <span className="flex items-center gap-2 text-sm"><AlertCircle className="w-4 h-4 text-rose-400" />نمره منفی</span>
                <span className="font-bold text-sm">هر {toFaDigits(negRatio)} غلط = ۱ درست خنثی</span>
              </div>
            </CardContent>
          </Card>
        </ScrollReveal>

        <ScrollReveal type="up" delay={200}>
          <Card className="glass-card border-amber-500/20">
            <CardContent className="p-3 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground leading-5">
                پس از شروع، تایمر شروع می‌شود. می‌توانی سوال را علامت‌گذاری کنی و بعد برگردی. در صورت بستن صفحه، پیشرفت ذخیره می‌شود.
              </p>
            </CardContent>
          </Card>
        </ScrollReveal>

        <ScrollReveal type="up" delay={300}>
          <Button
            onClick={handleStartExam}
            disabled={starting}
            className="w-full h-14 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold text-lg btn-press"
          >
            {/* v13: بازخورد فوری زیر ۴۰۰ms (آستانهٔ دوهرتی) — همان لحظهٔ کلیک، لودر دیده می‌شود */}
            {starting ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                className="flex items-center gap-2"
              >
                <Loader2 className="w-6 h-6" />
                در حال آماده‌سازی آزمون…
              </motion.div>
            ) : (
              <motion.div
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="flex items-center gap-2"
              >
                <Play className="w-6 h-6" />
                شروع آزمون
              </motion.div>
            )}
          </Button>
          <Button variant="ghost" className="w-full mt-2 text-xs" onClick={() => setMode('select')}>
            بازگشت
          </Button>
        </ScrollReveal>
      </div>
    );
  }

  // Custom exam config
  if (mode === 'custom') {
    return (
      <div className="space-y-4 max-w-md mx-auto">
        {/* v28 — حذف نوار مراحل */}
        <ScrollReveal type="fade">
          <button onClick={() => setMode('select')} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2">
            <ChevronLeft className="w-4 h-4" />بازگشت
          </button>
          <h1 className="text-2xl font-bold mb-1">آزمون سفارشی</h1>
          <p className="text-sm text-muted-foreground">درس‌ها، تعداد سوال و مدت را انتخاب کن</p>
        </ScrollReveal>

        {/* Subject selection */}
        <ScrollReveal type="up" delay={100}>
          <div>
            <h3 className="text-sm font-bold mb-2">درس‌ها</h3>
            <div className="grid grid-cols-2 gap-2">
              {subjects.map(s => {
                const Icon = getIcon(s.icon);
                const color = getColor(s.color);
                const isSelected = selectedSubjects.has(s.id);
                return (
                  <motion.button
                    key={s.id}
                    whileHover={{ y: -4 }}
                    transition={{ type: 'spring', stiffness: 300 }}
                    onClick={() => {
                      const next = new Set(selectedSubjects);
                      if (next.has(s.id)) next.delete(s.id);
                      else next.add(s.id);
                      setSelectedSubjects(next);
                    }}
                    className={`p-3 rounded-xl border-2 transition-all text-right ${
                      isSelected ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border glass-card'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className={`w-7 h-7 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-[var(--gold)]" />}
                    </div>
                    <p className="text-xs font-bold truncate">{s.title}</p>
                    <p className="text-[10px] text-muted-foreground">{toFaDigits(s.totalQuestions)} سوال</p>
                  </motion.button>
                );
              })}
            </div>
            {selectedSubjects.size === 0 && (
              <button onClick={() => setSelectedSubjects(new Set(subjects.map(s => s.id)))} className="text-xs text-[var(--gold)] mt-2">
                انتخاب همه
              </button>
            )}
          </div>
        </ScrollReveal>

        {/* Question count */}
        <ScrollReveal type="up" delay={200}>
          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold flex items-center gap-2"><FileText className="w-4 h-4 text-[var(--gold)]" />تعداد سوال</span>
                <span className="font-bold text-lg tabular-nums">{toFaDigits(questionCount)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setQuestionCount(Math.max(5, questionCount - 5))} className="h-8 w-8 p-0">
                  <Minus className="w-3 h-3" />
                </Button>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-[var(--gold)] rounded-full transition-all" style={{ width: `${(questionCount / 100) * 100}%` }} />
                </div>
                <Button size="sm" variant="outline" onClick={() => setQuestionCount(Math.min(100, questionCount + 5))} className="h-8 w-8 p-0">
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </ScrollReveal>

        {/* Duration */}
        <ScrollReveal type="up" delay={300}>
          <Card className="glass-card">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold flex items-center gap-2"><Clock className="w-4 h-4 text-[var(--gold)]" />مدت (دقیقه)</span>
                <span className="font-bold text-lg tabular-nums">{toFaDigits(durationMin)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => setDurationMin(Math.max(10, durationMin - 10))} className="h-8 w-8 p-0">
                  <Minus className="w-3 h-3" />
                </Button>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-[var(--gold)] rounded-full transition-all" style={{ width: `${(durationMin / 300) * 100}%` }} />
                </div>
                <Button size="sm" variant="outline" onClick={() => setDurationMin(Math.min(300, durationMin + 10))} className="h-8 w-8 p-0">
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </ScrollReveal>

        {/* Start button */}
        <ScrollReveal type="up" delay={400}>
          <Button
            onClick={() => { setExamData({ mode: 'custom' }); setMode('ready'); }}
            disabled={selectedSubjects.size === 0}
            className="w-full h-12 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press"
          >
            ادامه
            <ChevronLeft className="w-5 h-5" />
          </Button>
        </ScrollReveal>
      </div>
    );
  }

  // Mode selection
  return (
    <div className="space-y-5">
      {/* v28 — حذف نوار مراحل «نوع آزمون / تنظیمات / آمادهٔ شروع» */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">آزمون</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">شبیه‌ساز آزمون وکالت</p>
          </div>
        </header>
      </ScrollReveal>

      <div className="grid sm:grid-cols-2 gap-3">
        {/* Full exam */}
        <ScrollReveal type="up" delay={100}>
          <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300 }}>
            <Card className="glass-card cursor-pointer hover:border-[var(--gold)]/30 overflow-hidden" onClick={() => { setExamData({ mode: 'full' }); setMode('ready'); }}>
              <CardContent className="p-5">
                <div className="w-12 h-12 rounded-xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center mb-3">
                  <Shield className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base mb-1">آزمون کامل</h3>
                <p className="text-xs text-muted-foreground mb-3 leading-5">
                  شبیه‌سازی کامل آزمون وکالت با ۱۰۰ سوال و ۱۹۰ دقیقه
                </p>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <Badge variant="outline"><FileText className="w-3 h-3 ml-0.5" />{toFaDigits(100)} سوال</Badge>
                  <Badge variant="outline"><Clock className="w-3 h-3 ml-0.5" />{toFaDigits(190)} دقیقه</Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </ScrollReveal>

        {/* Custom exam */}
        <ScrollReveal type="up" delay={200}>
          <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300 }}>
            <Card className="glass-card cursor-pointer hover:border-[var(--gold)]/30 overflow-hidden" onClick={() => setMode('custom')}>
              <CardContent className="p-5">
                <div className="w-12 h-12 rounded-xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center mb-3">
                  <FileEdit className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base mb-1">آزمون سفارشی</h3>
                <p className="text-xs text-muted-foreground mb-3 leading-5">
                  انتخاب درس‌ها، تعداد سوال و مدت زمان دلخواه
                </p>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <Badge variant="outline"><BookOpen className="w-3 h-3 ml-0.5" />انتخاب درس</Badge>
                  <Badge variant="outline"><Target className="w-3 h-3 ml-0.5" />تنظیم زمان</Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </ScrollReveal>

        {/* Past exams — moved here from separate nav */}
        <ScrollReveal type="up" delay={300}>
          <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300 }}>
            <Card className="glass-card cursor-pointer hover:border-[var(--gold)]/30 overflow-hidden" onClick={() => setView({ name: 'past-exams' })}>
              <CardContent className="p-5">
                <div className="w-12 h-12 rounded-xl bg-[var(--gold-dark)] text-white flex items-center justify-center mb-3">
                  <History className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base mb-1">آزمون سال‌های قبل</h3>
                <p className="text-xs text-muted-foreground mb-3 leading-5">
                  سوالات واقعی آزمون‌های وکالت سال‌های گذشته
                </p>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <Badge variant="outline"><FileText className="w-3 h-3 ml-0.5" />سوالات واقعی</Badge>
                  <Badge variant="outline"><Clock className="w-3 h-3 ml-0.5" />سال‌های مختلف</Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </ScrollReveal>

        {/* Question bank — moved here from separate nav */}
        <ScrollReveal type="up" delay={400}>
          <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300 }}>
            <Card className="glass-card cursor-pointer hover:border-[var(--gold)]/30 overflow-hidden" onClick={() => setView({ name: 'question-bank' })}>
              <CardContent className="p-5">
                <div className="w-12 h-12 rounded-xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center mb-3">
                  <Users className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base mb-1">بانک سوالات جامعه</h3>
                <p className="text-xs text-muted-foreground mb-3 leading-5">
                  سوالات ساخته‌شده توسط کاربران وکیلو
                </p>
                <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                  <Badge variant="outline"><Users className="w-3 h-3 ml-0.5" />سوالات کاربران</Badge>
                  <Badge variant="outline"><Brain className="w-3 h-3 ml-0.5" />تنوع بالا</Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </ScrollReveal>
      </div>

      {/* Negative score info */}
      <ScrollReveal type="up" delay={300}>
        <Card className="glass-card">
          <CardContent className="p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold mb-1">نمره منفی</p>
              <p className="text-xs text-muted-foreground leading-5">
                در آزمون وکالت، هر ۳ پاسخ اشتباه یک پاسخ درست را خنثی می‌کند. پاسخ‌های بی‌پاسخ تاثیری ندارند.
              </p>
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>
    </div>
  );
}
