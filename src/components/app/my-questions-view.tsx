'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  BookOpen, Plus, Clock, Check, X, AlertCircle, Edit2,
  ChevronLeft, Send, Trash2, Award, BookText,
} from 'lucide-react';
import { toFaDigits, DIFFICULTY_LABELS } from '@/lib/icons';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: 'در انتظار بررسی', color: 'text-amber-400 bg-amber-500/10', icon: Clock },
  approved: { label: 'منتشرشده', color: 'text-emerald-400 bg-emerald-500/10', icon: Check },
  rejected: { label: 'ردشده', color: 'text-rose-400 bg-rose-500/10', icon: X },
};

export function MyQuestionsView() {
  const setView = useNav((s) => s.setView);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);

  const loadData = () => {
    fetch('/api/user-questions-vakilo/mine')
      .then(r => r.json())
      .then(d => setQuestions(d.questions || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const handleResubmit = async (data: any) => {
    const r = await fetch('/api/user-questions-vakilo/mine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'resubmit', questionId: data.id, data }),
    });
    if (r.ok) { toast.success('سوال ویرایش و دوباره ارسال شد'); setEditing(null); loadData(); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('حذف این سوال؟')) return;
    const r = await fetch('/api/user-questions-vakilo/mine', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', questionId: id }),
    });
    if (r.ok) { toast.success('حذف شد'); loadData(); }
  };

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">سوال‌های من</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">{toFaDigits(questions.length)} سوال</p>
          </div>
        </div>
        <Button size="sm" className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] shrink-0" onClick={() => setView({ name: 'question-create' })}>
          <Plus className="w-4 h-4 ml-1" />سوال جدید
        </Button>
      </header>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
      ) : questions.length === 0 ? (
        <Card className="glass-card"><CardContent className="p-8 text-center">
          <BookOpen className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
          <p className="text-sm text-muted-foreground mb-3">هنوز سوالی نساخته‌ای</p>
          <Button onClick={() => setView({ name: 'question-create' })} className="bg-[var(--gold)] text-[var(--navy)]">
            <Plus className="w-4 h-4 ml-1" />اولین سوال
          </Button>
        </CardContent></Card>
      ) : (
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const status = STATUS_CONFIG[q.status] || STATUS_CONFIG.pending;
            const StatusIcon = status.icon;
            return (
              <motion.div key={q.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}>
                <Card className={`glass-card ${q.status === 'rejected' ? 'border-rose-500/20' : q.status === 'approved' ? 'border-emerald-500/20' : ''}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={`text-[9px] ${status.color}`}><StatusIcon className="w-2.5 h-2.5 ml-0.5" />{status.label}</Badge>
                        <Badge variant="outline" className="text-[9px]">{q.subjectSlug}</Badge>
                        <Badge variant="outline" className="text-[9px]">{DIFFICULTY_LABELS[q.difficulty]?.label || q.difficulty}</Badge>
                        {q.legalDocument && <Badge variant="outline" className="text-[9px] text-[var(--gold)]"><BookText className="w-2.5 h-2.5 ml-0.5" />ماده {q.legalDocument.articleNumber}</Badge>}
                      </div>
                      {q.status === 'approved' && (
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground shrink-0">
                          <Award className="w-3 h-3 text-[var(--gold)]" />+{toFaDigits(q.upvotes)}
                        </div>
                      )}
                    </div>
                    <p className="text-sm font-medium leading-6 mb-2 line-clamp-2">{q.stem}</p>
                    <div className="space-y-1 mb-3">
                      {q.choices.map((c: string, i: number) => (
                        <div key={i} className={`text-xs p-1.5 rounded ${i + 1 === q.correctChoice ? 'bg-emerald-500/10 text-emerald-300' : 'bg-muted/30 text-muted-foreground'}`}>
                          {toFaDigits(i + 1)}. {c} {i + 1 === q.correctChoice && <Check className="inline w-3 h-3 mr-1" />}
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 mb-2">{q.explanation}</p>

                    {q.status === 'rejected' && q.rejectReason && (
                      <div className="mb-3 p-2 rounded-lg bg-rose-500/10 border border-rose-500/20">
                        <p className="text-[10px] text-rose-400 font-bold mb-0.5">دلیل رد:</p>
                        <p className="text-xs text-rose-300">{q.rejectReason}</p>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      {q.status === 'rejected' && (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditing(q)}>
                          <Edit2 className="w-3 h-3 ml-0.5" />ویرایش و ارسال دوباره
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" className="h-7 text-xs text-rose-600 mr-auto" onClick={() => handleDelete(q.id)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Edit modal */}
      <AnimatePresence>
        {editing && (
          <EditQuestionModal question={editing} onSave={handleResubmit} onClose={() => setEditing(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function EditQuestionModal({ question, onSave, onClose }: any) {
  const [data, setData] = useState({
    id: question.id,
    stem: question.stem,
    choice1: question.choices[0],
    choice2: question.choices[1],
    choice3: question.choices[2],
    choice4: question.choices[3],
    correctChoice: question.correctChoice,
    explanation: question.explanation,
    hint: question.hint || '',
    difficulty: question.difficulty,
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (data.stem.length < 10) { toast.error('متن سوال کوتاه است'); return; }
    setSaving(true);
    await onSave(data);
    setSaving(false);
  };

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl p-5 max-w-lg w-full shadow-2xl max-h-[85vh] overflow-y-auto"
        data-lenis-prevent>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-sm">ویرایش سوال</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-3">
          <div><label className="text-[10px] text-muted-foreground">متن سوال</label>
            <textarea value={data.stem} onChange={(e) => setData({...data, stem: e.target.value})} rows={2} className="w-full p-2.5 rounded-lg bg-muted/30 border border-border text-sm" />
          </div>
          {[1,2,3,4].map(n => (
            <div key={n} className="flex items-center gap-2">
              <button onClick={() => setData({...data, correctChoice: n})}
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[10px] font-bold ${data.correctChoice === n ? 'bg-emerald-500 text-white border-emerald-500' : 'border-border'}`}>
                {data.correctChoice === n ? <Check className="w-3.5 h-3.5" /> : toFaDigits(n)}
              </button>
              <input value={(data as any)[`choice${n}`]} onChange={(e) => setData({...data, [`choice${n}`]: e.target.value})}
                className="flex-1 p-2 rounded-lg bg-muted/30 border border-border text-sm" />
            </div>
          ))}
          <div><label className="text-[10px] text-muted-foreground">تحلیل</label>
            <textarea value={data.explanation} onChange={(e) => setData({...data, explanation: e.target.value})} rows={3} className="w-full p-2.5 rounded-lg bg-muted/30 border border-border text-sm" />
          </div>
          <Button onClick={handleSave} disabled={saving} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
            {saving ? 'در حال ارسال...' : <><Send className="w-4 h-4 ml-1" />ارسال دوباره</>}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
