'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { useExamStore } from '@/store/exam';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  History, Clock, CheckCircle2, Star, TrendingUp, ChevronLeft,
  Award, Calendar, MapPin, Zap,
} from 'lucide-react';
import { toFaDigits } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';

interface PastExam {
  id: string;
  title: string;
  description: string;
  examYear: string;
  examSession: string;
  examCenter: string;
  questionCount: number;
  durationMin: number;
  userAttempt: { id: string; score: number; correctCount: number; totalQuestions: number; startedAt: string } | null;
}

export function PastExamsView() {
  const setView = useNav((s) => s.setView);
  const startExam = useExamStore((s) => s.startExam);
  const [exams, setExams] = useState<PastExam[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/past-exams-vakilo')
      .then(r => r.json())
      .then(d => setExams(d.exams || []))
      .finally(() => setLoading(false));
  }, []);

  const startPastExam = async (examId: string) => {
    setStarting(examId);
    try {
      const r = await fetch('/api/past-exams-vakilo/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ examTemplateId: examId }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      startExam(result);
      setView({ name: 'dashboard' });
    } catch (e: any) { toast.error(e.message); }
    finally { setStarting(null); }
  };

  return (
    <div className="space-y-4">
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <History className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold">آزمون‌های سال‌های گذشته</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">آزمون‌های رسمی با سوالات واقعی</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setView({ name: 'past-exam-trend' })} className="shrink-0">
            <TrendingUp className="w-4 h-4 ml-1" />
            روند
          </Button>
        </header>
      </ScrollReveal>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
      ) : exams.length === 0 ? (
        <Card className="glass-card"><CardContent className="p-8 text-center text-muted-foreground">آزمون گذشته‌ای یافت نشد</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {exams.map((exam, idx) => (
            <ScrollReveal key={exam.id} type="up" delay={idx * 100}>
              <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300 }}>
                <Card className={`glass-card overflow-hidden ${exam.userAttempt ? 'border-[var(--gold)]/20' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant="outline" className="text-sm font-bold shrink-0">{exam.examYear}</Badge>
                          <Badge variant="secondary" className="text-[10px]">{exam.examSession}</Badge>
                          {exam.examYear === '۱۴۰۳' && <Badge className="bg-[var(--gold)]/20 text-[var(--gold)] text-[9px]">جدیدترین</Badge>}
                        </div>
                        <h3 className="font-bold text-sm truncate">{exam.title}</h3>
                        <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
                          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{exam.examCenter}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{toFaDigits(exam.durationMin)} دقیقه</span>
                          <span>{toFaDigits(exam.questionCount)} سوال</span>
                        </div>
                      </div>
                      {exam.userAttempt && (
                        <div className="text-center shrink-0 px-3 py-2 rounded-xl bg-[var(--gold)]/10">
                          <p className="text-lg font-bold text-[var(--gold)] tabular-nums">{toFaDigits(exam.userAttempt.score)}</p>
                          <p className="text-[9px] text-muted-foreground">نمره</p>
                        </div>
                      )}
                    </div>
                    <Button
                      onClick={() => startPastExam(exam.id)}
                      disabled={starting === exam.id}
                      className={`w-full h-10 text-sm font-bold btn-press ${exam.userAttempt ? 'bg-[var(--navy-lighter)] hover:bg-[var(--navy-light)] text-[var(--gold-light)] border border-[var(--border-strong)]' : 'bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]'}`}
                    >
                      {starting === exam.id ? 'در حال شروع...' : exam.userAttempt ? (
                        <><RotateCcw className="w-4 h-4 ml-1" />انجام مجدد</>
                      ) : (
                        <><Zap className="w-4 h-4 ml-1" />شروع آزمون</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            </ScrollReveal>
          ))}
        </div>
      )}
    </div>
  );
}

function RotateCcw(props: any) {
  return <ChevronLeft {...props} />;
}
