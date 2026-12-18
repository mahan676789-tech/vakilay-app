'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  BookOpen, ChevronRight, ThumbsUp, ThumbsDown, Plus, Clock,
  Brain, Crown, RefreshCw, AlertCircle, Check, X,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor, formatRelativeTime } from '@/lib/icons';

interface UserQuestion {
  id: string;
  subjectSlug: string;
  stem: string;
  choices: string[];
  correctChoice: number;
  explanation: string;
  hint?: string | null;
  difficulty: string;
  tags?: string | null;
  status: string;
  upvotes: number;
  downvotes: number;
  createdAt: string;
  author: { id: string; name: string; level: number };
  userVote: number;
  score: number;
}

interface UserQuestionBankData {
  questions: UserQuestion[];
  count: number;
}

export function QuestionBankView() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<UserQuestionBankData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'top' | 'newest'>('top');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [voting, setVoting] = useState<string | null>(null);

  const loadData = () => {
    fetch(`/api/user-questions?sort=${filter}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [filter]);

  const vote = async (questionId: string, vote: number) => {
    setVoting(questionId);
    try {
      const r = await fetch('/api/user-questions/vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId, vote }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');
      if (result.autoApproved) {
        toast.success('این سوال تأیید شد و در بانک سوالات منتشر گردید!');
      }
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setVoting(null);
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">بانک سوالات جامعه</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              سوالات ساخته‌شده توسط کاربران
            </p>
          </div>
        </div>
        <Button
          size="sm"
          className="font-bold text-[var(--navy)] hover:opacity-90 hover:text-[var(--navy)] transition-opacity shrink-0"
          style={{ background: 'var(--grad-gold)', boxShadow: 'var(--shadow-gold)' }}
          onClick={() => setView({ name: 'question-create' })}
        >
          <Plus className="w-4 h-4 ml-1" />
          سوال بساز
        </Button>
      </header>

      {/* Filter tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilter('top')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            filter === 'top' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70'
          }`}
        >
          <Crown className="w-3 h-3 ml-1 inline-block" />
          محبوب‌ترین
        </button>
        <button
          onClick={() => setFilter('newest')}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
            filter === 'newest' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70'
          }`}
        >
          <Clock className="w-3 h-3 ml-1 inline-block" />
          جدیدترین
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      ) : !data || data.questions.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-muted-foreground">
            <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p className="text-sm font-medium mb-1">هنوز سوال کاربری وجود ندارد</p>
            <p className="text-xs mb-4">اولین نفری باشید که سوال می‌سازد!</p>
            <Button onClick={() => setView({ name: 'question-create' })} className="bg-violet-600 hover:bg-violet-700">
              <Plus className="w-4 h-4 ml-1" />
              ساخت سوال
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {data.questions.map((q) => {
            const subject = SUBJECTS_MAP[q.subjectSlug];
            const Icon = subject ? getIcon(subject.icon) : Brain;
            const color = subject ? getColor(subject.color) : getColor('amber');
            const isExpanded = expanded === q.id;
            const userVoted = q.userVote !== 0;

            return (
              <motion.div key={q.id} whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300 }}>
              <Card className="overflow-hidden cursor-pointer">
                <CardContent className="p-4">
                  {/* Header */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-7 h-7 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs text-muted-foreground truncate">{subject?.title || q.subjectSlug}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {q.status === 'pending' ? (
                        <Badge variant="outline" className="text-[9px] text-amber-600 border-amber-300">
                          <Clock className="w-2.5 h-2.5 ml-0.5" />
                          در انتظار
                        </Badge>
                      ) : q.status === 'approved' ? (
                        <Badge variant="outline" className="text-[9px] text-emerald-600 border-emerald-300">
                          <Check className="w-2.5 h-2.5 ml-0.5" />
                          تأیید شده
                        </Badge>
                      ) : null}
                      <Badge variant="outline" className="text-[9px]">{q.difficulty}</Badge>
                    </div>
                  </div>

                  {/* Question stem */}
                  <p className="text-sm sm:text-base font-medium leading-7 mb-3">{q.stem}</p>

                  {/* Choices - shown only when expanded */}
                  {isExpanded ? (
                    <div className="space-y-1.5 mb-3 slide-up-fade">
                      {q.choices.map((choice, idx) => {
                        const isCorrect = idx + 1 === q.correctChoice;
                        return (
                          <div
                            key={idx}
                            className={`p-2 rounded-lg text-xs sm:text-sm flex items-center gap-2 ${
                              isCorrect
                                ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-[var(--gold)]/30'
                                : 'bg-muted/50 text-muted-foreground'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                              isCorrect ? 'bg-emerald-500 text-white' : 'bg-muted-foreground/30'
                            }`}>
                              {(['۱', '۲', '۳', '۴'])[idx]}
                            </div>
                            <span className="flex-1">{choice}</span>
                            {isCorrect && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </div>
                        );
                      })}
                      <div className="bg-primary/5 dark:bg-primary/10 border-r-4 border-primary rounded-lg p-2.5 mt-2">
                        <p className="text-[10px] text-muted-foreground mb-1 flex items-center gap-1">
                          <Brain className="w-3 h-3" />
                          تشریح پاسخ
                        </p>
                        <p className="text-xs sm:text-sm leading-6">{q.explanation}</p>
                      </div>
                      {q.hint && (
                        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg p-2 mt-2">
                          <p className="text-[10px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" />
                            راهنمایی: {q.hint}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : null}

                  {/* Footer */}
                  <div className="flex items-center justify-between gap-2 mt-3">
                    {/* Author */}
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0">
                        {q.author.name.charAt(0)}
                      </div>
                      <span className="text-[11px] text-muted-foreground truncate">
                        {q.author.name} · سطح {toFaDigits(q.author.level)}
                      </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Vote */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => vote(q.id, 1)}
                          disabled={voting === q.id}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                            q.userVote === 1
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                              : 'text-muted-foreground hover:bg-muted'
                          }`}
                          title="رأی مثبت"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{toFaDigits(q.upvotes)}</span>
                        </button>
                        <button
                          onClick={() => vote(q.id, -1)}
                          disabled={voting === q.id}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                            q.userVote === -1
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-400'
                              : 'text-muted-foreground hover:bg-muted'
                          }`}
                          title="رأی منفی"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                          <span className="tabular-nums">{toFaDigits(q.downvotes)}</span>
                        </button>
                      </div>

                      {/* Expand button */}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => setExpanded(isExpanded ? null : q.id)}
                      >
                        {isExpanded ? 'بستن' : 'پاسخ'}
                        <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                      </Button>
                    </div>
                  </div>

                  {/* Created time */}
                  <p className="text-[10px] text-muted-foreground mt-2 text-left">
                    {formatRelativeTime(q.createdAt)}
                  </p>
                </CardContent>
              </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const SUBJECTS_MAP: Record<string, { title: string; icon: string; color: string }> = {
  'civil-law': { title: 'حقوق مدنی', icon: 'scale', color: 'emerald' },
  'criminal-law': { title: 'حقوق کیفری', icon: 'gavel', color: 'rose' },
  'civil-procedure': { title: 'آیین دادرسی مدنی', icon: 'scroll-text', color: 'amber' },
  'criminal-procedure': { title: 'آیین دادرسی کیفری', icon: 'shield-alert', color: 'violet' },
  'commercial-law': { title: 'حقوق تجارت', icon: 'briefcase', color: 'sky' },
  'constitutional-law': { title: 'حقوق اساسی', icon: 'landmark', color: 'teal' },
  'usul-fiqh': { title: 'اصول فقه', icon: 'book-open', color: 'orange' },
  'private-international-law': { title: 'حقوق بین‌الملل خصوصی', icon: 'globe', color: 'fuchsia' },
};
