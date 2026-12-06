'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  BookOpen, Plus, Edit2, Trash2, Send, X, FileText, Brain,
  Layers, Check, Eye, ChevronLeft, Sparkles,
} from 'lucide-react';
import { ScrollReveal } from './scroll-reveal';
import { feedback } from '@/lib/sound';
import { toFaDigits } from '@/lib/icons';

type Tab = 'lessons' | 'questions' | 'flashcards' | 'exams';

interface UserLesson {
  id: string;
  title: string;
  content: string;
  subject?: string;
  status: string;
  createdAt: string;
}

interface UserQuestion {
  id: string;
  stem: string;
  choice1: string;
  choice2: string;
  choice3: string;
  choice4: string;
  correctChoice: number;
  explanation?: string;
  status: string;
}

interface UserFlashcard {
  id: string;
  front: string;
  back: string;
  status: string;
}

interface UserExam {
  id: string;
  title: string;
  questionCount: number;
  durationMin: number;
  status: string;
}

export function UserLessonsView() {
  const [tab, setTab] = useState<Tab>('lessons');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState<any>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/user-content?type=${tab}`);
      const d = await r.json();
      setItems(d.items || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDelete = async (id: string) => {
    if (!confirm('حذف این مورد؟')) return;
    await fetch('/api/user-content', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, type: tab }),
    });
    try { feedback('tap'); } catch {}
    toast.success('حذف شد');
    loadData();
  };

  const handleSubmit = async (id: string) => {
    try { feedback('tap'); } catch {}
    const r = await fetch('/api/user-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'submit', id, type: tab }),
    });
    if (r.ok) {
      toast.success('برای بررسی ارسال شد');
      loadData();
    } else {
      toast.error('خطا در ارسال');
    }
  };

  const tabs = [
    { id: 'lessons' as Tab, label: 'درس‌نامه', icon: BookOpen },
    { id: 'questions' as Tab, label: 'سوال', icon: Brain },
    { id: 'flashcards' as Tab, label: 'فلش‌کارت', icon: Layers },
    { id: 'exams' as Tab, label: 'آزمون', icon: FileText },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: 'var(--shadow-gold)' }}>
            <Sparkles className="w-5 h-5" strokeWidth={2.5} />
          </div>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-extrabold">درس‌نامه‌های کاربران</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">محتوای شخصی خودت را بساز</p>
          </div>
          <Button
            onClick={() => { setEditing(null); setShowEditor(true); }}
            className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold shrink-0"
          >
            <Plus className="w-4 h-4 ml-1" />
            جدید
          </Button>
        </header>
      </ScrollReveal>

      {/* Tabs */}
      <ScrollReveal type="up" delay={100}>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {tabs.map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); try { feedback('tap'); } catch {} }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 btn-press ${
                  tab === t.id ? 'text-[var(--navy)] shadow-md' : 'bg-card border border-border text-muted-foreground'
                }`}
                style={tab === t.id ? { background: 'var(--grad-gold)' } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </ScrollReveal>

      {/* Editor modal */}
      <AnimatePresence>
        {showEditor && (
          <ContentEditor
            type={tab}
            item={editing}
            onClose={() => setShowEditor(false)}
            onSaved={() => { setShowEditor(false); loadData(); }}
          />
        )}
      </AnimatePresence>

      {/* Items list */}
      {loading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : items.length === 0 ? (
        <Card className="glass-card">
          <CardContent className="p-8 text-center">
            <BookOpen className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-sm font-medium mb-1">هنوز چیزی نساخته‌ای</p>
            <p className="text-xs text-muted-foreground">روی دکمه «جدید» بزن تا اولین محتوای خودت رو بسازی</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((item, idx) => (
            <Card key={item.id} className="glass-card card-lift">
              <CardContent className="p-3 sm:p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-muted-foreground tabular-nums">{toFaDigits(idx + 1)}</span>
                      <Badge variant="outline" className={`text-[9px] ${
                        item.status === 'pending' ? 'text-amber-600 border-amber-300' :
                        item.status === 'approved' ? 'text-emerald-600 border-emerald-300' :
                        'text-muted-foreground'
                      }`}>
                        {item.status === 'pending' ? 'در انتظار بررسی' :
                         item.status === 'approved' ? 'تأیید شده' :
                         item.status === 'submitted' ? 'ارسال شده' : 'پیش‌نویس'}
                      </Badge>
                    </div>
                    <p className="text-sm font-bold mb-1 line-clamp-2">
                      {tab === 'lessons' ? item.title :
                       tab === 'questions' ? item.stem :
                       tab === 'flashcards' ? item.front :
                       item.title}
                    </p>
                    {tab === 'lessons' && (
                      <p className="text-xs text-muted-foreground line-clamp-2">{item.content?.slice(0, 100)}</p>
                    )}
                    {tab === 'questions' && (
                      <p className="text-xs text-muted-foreground line-clamp-1">
                        پاسخ صحیح: گزینه {toFaDigits(item.correctChoice)}
                      </p>
                    )}
                    {tab === 'flashcards' && (
                      <p className="text-xs text-muted-foreground line-clamp-1">{item.back?.slice(0, 60)}</p>
                    )}
                    {tab === 'exams' && (
                      <p className="text-xs text-muted-foreground">
                        {toFaDigits(item.questionCount)} سوال · {toFaDigits(item.durationMin)} دقیقه
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => { setEditing(item); setShowEditor(true); }}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    {(item.status === 'draft' || item.status === 'approved') && (
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-[var(--gold)]" onClick={() => handleSubmit(item.id)} title="ارسال برای بررسی">
                        <Send className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-rose-500" onClick={() => handleDelete(item.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Info card */}
      <Card className="glass-card border-[var(--gold)]/20">
        <CardContent className="p-4">
          <div className="flex items-start gap-2">
            <Eye className="w-4 h-4 text-[var(--gold)] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold mb-1">چطور کار می‌کند؟</p>
              <p className="text-[11px] text-muted-foreground leading-5">
                محتوای شخصی خودت (درس‌نامه، سوال، فلش‌کارت، آزمون) را اینجا بساز و برای استفاده شخصی به کار ببر.
                اگه خواستی محتواتت در بانک عمومی وکیلو قرار بگیره، روی دکمه ارسال (Send) بزن تا تیم وکیلو بررسی کنه.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ContentEditor({ type, item, onClose, onSaved }: {
  type: Tab;
  item: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [data, setData] = useState<any>(item || {});
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/user-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save', type, data, id: item?.id }),
      });
      if (r.ok) {
        try { feedback('purchase'); } catch {}
        toast.success('ذخیره شد');
        onSaved();
      } else {
        toast.error('خطا در ذخیره');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4" style={{ background: 'rgba(9, 9, 11,0.80)', backdropFilter: 'blur(8px)' }}>
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
      >
        <div className="sticky top-0 bg-card border-b border-border p-4 flex items-center justify-between z-10">
          <h3 className="font-bold text-sm">
            {item ? 'ویرایش' : 'ساخت'} {type === 'lessons' ? 'درس‌نامه' : type === 'questions' ? 'سوال' : type === 'flashcards' ? 'فلش‌کارت' : 'آزمون'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4 space-y-3">
          {type === 'lessons' && (
            <>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">عنوان</label>
                <Input value={data.title || ''} onChange={(e) => setData({...data, title: e.target.value})} placeholder="عنوان درس‌نامه" />
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">محتوا</label>
                <Textarea value={data.content || ''} onChange={(e) => setData({...data, content: e.target.value})} rows={8} placeholder="محتوای درس‌نامه..." />
              </div>
            </>
          )}
          {type === 'questions' && (
            <>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">صورت سوال</label>
                <Textarea value={data.stem || ''} onChange={(e) => setData({...data, stem: e.target.value})} rows={3} />
              </div>
              {[1, 2, 3, 4].map(n => (
                <div key={n}>
                  <label className="text-xs font-bold text-muted-foreground mb-1 block">گزینه {toFaDigits(n)}</label>
                  <Input value={data[`choice${n}`] || ''} onChange={(e) => setData({...data, [`choice${n}`]: e.target.value})} />
                </div>
              ))}
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">پاسخ صحیح</label>
                <select value={data.correctChoice || 1} onChange={(e) => setData({...data, correctChoice: parseInt(e.target.value)})}
                  className="w-full p-2 rounded-lg border border-border bg-background text-sm">
                  <option value={1}>گزینه ۱</option>
                  <option value={2}>گزینه ۲</option>
                  <option value={3}>گزینه ۳</option>
                  <option value={4}>گزینه ۴</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">توضیح (اختیاری)</label>
                <Textarea value={data.explanation || ''} onChange={(e) => setData({...data, explanation: e.target.value})} rows={2} />
              </div>
            </>
          )}
          {type === 'flashcards' && (
            <>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">روبرو (سوال)</label>
                <Textarea value={data.front || ''} onChange={(e) => setData({...data, front: e.target.value})} rows={3} />
              </div>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">پشت (پاسخ)</label>
                <Textarea value={data.back || ''} onChange={(e) => setData({...data, back: e.target.value})} rows={4} />
              </div>
            </>
          )}
          {type === 'exams' && (
            <>
              <div>
                <label className="text-xs font-bold text-muted-foreground mb-1 block">عنوان آزمون</label>
                <Input value={data.title || ''} onChange={(e) => setData({...data, title: e.target.value})} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-muted-foreground mb-1 block">تعداد سوال</label>
                  <Input type="number" value={data.questionCount || 10} onChange={(e) => setData({...data, questionCount: parseInt(e.target.value) || 10})} />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground mb-1 block">مدت (دقیقه)</label>
                  <Input type="number" value={data.durationMin || 30} onChange={(e) => setData({...data, durationMin: parseInt(e.target.value) || 30})} />
                </div>
              </div>
            </>
          )}
          <Button onClick={handleSave} disabled={saving} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold">
            {saving ? 'در حال ذخیره...' : 'ذخیره'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
