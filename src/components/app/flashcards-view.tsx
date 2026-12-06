'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import {
  Layers, Plus, Play, BarChart3, BookOpen, Clock, Target,
  TrendingUp, Edit2, Trash2, Bookmark, X, Brain, RotateCw, Check,
} from 'lucide-react';
import { getIcon, getColor, toFaDigits } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';
import { FlashcardPlayer } from './flashcard-player';
import { useFlashcardsUi } from '@/store/flashcards-ui';

type Tab = 'review' | 'dashboard' | 'mine';

interface FlashcardData {
  id: string;
  front: string;
  back: string;
  isNew: boolean;
  ease: number;
  interval: number;
  repetitions: number;
}

export function FlashcardsView() {
  const setView = useNav((s) => s.setView);
  const [tab, setTab] = useState<Tab>(() => useFlashcardsUi.getState().consumeInitialTab() ?? 'review');
  const [dueCards, setDueCards] = useState<FlashcardData[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [myCards, setMyCards] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [subjects, setSubjects] = useState<any[]>([]);
  // فیلتر درس (از بخش تمرین — فلش‌کارت هر درس)
  const [subjectFilter, setSubjectFilter] = useState<{ id: string; title: string } | null>(
    () => useFlashcardsUi.getState().subjectFilter,
  );
  const [filterApplied, setFilterApplied] = useState(false);

  const applyFilter = (cards: FlashcardData[], filter: { id: string; title: string } | null) => {
    if (!filter) { setFilterApplied(false); return cards; }
    const filtered = cards.filter(c => (c as any).subjectId === filter.id);
    if (filtered.length === 0) {
      // کارت اختصاصی این درس موجود نیست — مرور عمومی با اطلاع‌رسانی
      toast.info(`کارت اختصاصی «${filter.title}» موجود نیست — مرور عمومی شروع شد`);
      setFilterApplied(false);
      return cards;
    }
    setFilterApplied(true);
    return filtered;
  };

  const clearSubjectFilter = () => {
    useFlashcardsUi.getState().setSubjectFilter(null);
    setSubjectFilter(null);
    setFilterApplied(false);
    // بدون فیلتر — همه کارت‌های سررسید (یک‌بار fetch سبک)
    fetch('/api/flashcards/due').then(r => r.json()).then(d => setDueCards(d.cards || [])).catch(() => {});
  };

  const loadData = useCallback(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/flashcards/due').then(r => r.json()).catch(() => ({ cards: [] })),
      fetch('/api/flashcards/stats').then(r => r.json()).catch(() => null),
      fetch('/api/flashcards/mine?tab=mine').then(r => r.json()).catch(() => ({ cards: [] })),
      fetch('/api/subjects').then(r => r.json()).catch(() => ({ subjects: [] })),
    ]).then(([due, st, mine, subs]) => {
      setDueCards(applyFilter(due.cards || [], useFlashcardsUi.getState().subjectFilter));
      setStats(st);
      setMyCards(mine.cards || []);
      setSubjects(subs.subjects || []);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const [due, st, mine, subs] = await Promise.all([
          fetch('/api/flashcards/due').then(r => r.json()).catch(() => ({ cards: [] })),
          fetch('/api/flashcards/stats').then(r => r.json()).catch(() => null),
          fetch('/api/flashcards/mine?tab=mine').then(r => r.json()).catch(() => ({ cards: [] })),
          fetch('/api/subjects').then(r => r.json()).catch(() => ({ subjects: [] })),
        ]);
        if (!cancelled) {
          setDueCards(applyFilter(due.cards || [], useFlashcardsUi.getState().subjectFilter));
          setStats(st);
          setMyCards(mine.cards || []);
          setSubjects(subs.subjects || []);
        }
      } finally { if (!cancelled) setLoading(false); }
    };
    run();
    return () => { cancelled = true; };
  }, []);

  // Practice player
  if (playing && dueCards.length > 0) {
    return <FlashcardPlayer cards={dueCards} onFinish={() => { setPlaying(false); loadData(); }} />;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <Layers className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold">فلش‌کارت</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">مرور فاصله‌دار هوشمند</p>
          </div>
          <Button
            size="sm"
            className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] shrink-0"
            onClick={() => setShowCreate(true)}
          >
            <Plus className="w-4 h-4 ml-1" />
            کارت جدید
          </Button>
        </header>
      </ScrollReveal>

      {/* Tabs + فیلتر درس فعال */}
      {filterApplied && subjectFilter && (
        <ScrollReveal type="fade">
          <div
            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl"
            style={{ background: 'var(--grad-gold-soft)', border: '1px solid var(--border-gold)' }}
          >
            <p className="text-[11px] font-bold" style={{ color: 'var(--gold)' }}>
              فقط کارت‌های درس: {subjectFilter.title}
            </p>
            <button
              onClick={clearSubjectFilter}
              className="text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition-all btn-press"
              style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
            >
              حذف فیلتر
            </button>
          </div>
        </ScrollReveal>
      )}
      <ScrollReveal type="up" delay={100}>
        <div className="flex items-center gap-1">
          {[
            { id: 'review' as Tab, label: 'مرور امروز', icon: Play },
            { id: 'dashboard' as Tab, label: 'داشبورد', icon: BarChart3 },
            { id: 'mine' as Tab, label: 'کارت‌های من', icon: BookOpen },
          ].map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  tab === t.id ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-card border border-border text-muted-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </ScrollReveal>

      {/* Create modal */}
      {showCreate && (
        <CreateFlashcardModal
          subjects={subjects}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); loadData(); toast.success('کارت ساخته شد'); }}
        />
      )}

      {/* Tab content */}
      {loading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : tab === 'review' ? (
        <ReviewTab dueCards={dueCards} onStart={() => setPlaying(true)} />
      ) : tab === 'dashboard' ? (
        <DashboardTab stats={stats} />
      ) : (
        <MyCardsTab cards={myCards} subjects={subjects} onChanged={loadData} />
      )}
    </div>
  );
}

// === Review Tab ===
function ReviewTab({ dueCards, onStart }: { dueCards: FlashcardData[]; onStart: () => void }) {
  return (
    <ScrollReveal type="up" delay={200}>
      <div className="space-y-4">
        {/* Big start card */}
        <Card className="glass-card overflow-hidden">
          <CardContent className="p-6 text-center">
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-[var(--gold)] text-[var(--navy)] mb-4 pop-in"
            >
              {dueCards.length > 0 ? <Play className="w-10 h-10" /> : <Check className="w-10 h-10" />}
            </motion.div>
            <h2 className="text-xl font-bold mb-1">
              {dueCards.length > 0 ? `${toFaDigits(dueCards.length)} کارت برای مرور` : 'مرور امروز تمام شد!'}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {dueCards.length > 0 ? 'کارت‌های رسیده را مرور کن' : 'برای امروز کارت رسیده‌ای نداری'}
            </p>
            {dueCards.length > 0 && (
              <Button
                onClick={onStart}
                className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold px-8"
              >
                <Play className="w-5 h-5 ml-1" />
                شروع مرور
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Card preview list */}
        {dueCards.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground px-1">پیش‌نمایش کارت‌های امروز:</p>
            {dueCards.slice(0, 5).map((card, idx) => (
              <Card key={card.id} className="glass-card">
                <CardContent className="p-3 flex items-center gap-3">
                  <span className="text-xs text-muted-foreground font-bold shrink-0">{toFaDigits(idx + 1)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{card.front}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{card.back.slice(0, 50)}...</p>
                  </div>
                  {card.isNew && (
                    <Badge className="bg-[var(--gold)]/20 text-[var(--gold)] text-[9px] shrink-0">جدید</Badge>
                  )}
                </CardContent>
              </Card>
            ))}
            {dueCards.length > 5 && (
              <p className="text-xs text-muted-foreground text-center">و {toFaDigits(dueCards.length - 5)} کارت دیگر...</p>
            )}
          </div>
        )}
      </div>
    </ScrollReveal>
  );
}

// === Dashboard Tab ===
function DashboardTab({ stats }: { stats: any }) {
  if (!stats) return <Skeleton className="h-48 rounded-2xl" />;
  return (
    <ScrollReveal type="up" delay={200}>
      <div className="space-y-4">
        {/* Retention rate */}
        <Card className="glass-card">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                <h3 className="font-bold text-sm">نرخ ماندگاری</h3>
              </div>
              <span className="text-2xl font-bold text-emerald-400 tabular-nums">{toFaDigits(stats.retentionRate)}٪</span>
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${stats.retentionRate}%` }}
                transition={{ duration: 0.8 }}
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
              />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              کارت‌هایی که در مرورهای اخیر یادم بود زده‌ای
            </p>
          </CardContent>
        </Card>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-2">
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <Layers className="w-5 h-5 mx-auto mb-1 text-[var(--gold)]" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(stats.totalCards)}</p>
              <p className="text-[10px] text-muted-foreground">کل کارت‌ها</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <Clock className="w-5 h-5 mx-auto mb-1 text-amber-400" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(stats.dueToday)}</p>
              <p className="text-[10px] text-muted-foreground">رسیده امروز</p>
            </CardContent>
          </Card>
          <Card className="glass-card">
            <CardContent className="p-3 text-center">
              <Brain className="w-5 h-5 mx-auto mb-1 text-sky-400" />
              <p className="text-lg font-bold tabular-nums">{toFaDigits(stats.mastered)}</p>
              <p className="text-[10px] text-muted-foreground">یاد گرفته‌شده</p>
            </CardContent>
          </Card>
        </div>

        {/* Weekly forecast */}
        <Card className="glass-card">
          <CardContent className="p-4">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--gold)]" />
              پیش‌روی مرورهای هفته
            </h3>
            <div className="flex items-end justify-between gap-1.5 h-24">
              {stats.forecast?.map((day: any, idx: number) => {
                const max = Math.max(...stats.forecast.map((d: any) => d.count), 1);
                const heightPct = (day.count / max) * 100;
                const isToday = idx === 0;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[9px] text-muted-foreground tabular-nums">
                      {day.count > 0 ? toFaDigits(day.count) : ''}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(2, heightPct)}%` }}
                        transition={{ delay: idx * 0.05 }}
                        className={`w-full rounded-t-md ${isToday ? 'bg-[var(--gold)]' : 'bg-sky-500/60'}`}
                        style={{ minHeight: day.count > 0 ? '8px' : '2px' }}
                      />
                    </div>
                    <span className="text-[9px] text-muted-foreground">
                      {['امروز', 'فردا', '۲', '۳', '۴', '۵', '۶'][idx]}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Status breakdown */}
        <Card className="glass-card">
          <CardContent className="p-4">
            <h3 className="font-bold text-sm mb-3">وضعیت کارت‌ها</h3>
            <div className="space-y-2">
              <StatusRow label="در حال یادگیری" count={stats.learning} total={stats.totalCards} color="bg-amber-500" />
              <StatusRow label="در حال مرور" count={stats.review} total={stats.totalCards} color="bg-sky-500" />
              <StatusRow label="یاد گرفته‌شده" count={stats.mastered} total={stats.totalCards} color="bg-emerald-500" />
            </div>
          </CardContent>
        </Card>
      </div>
    </ScrollReveal>
  );
}

function StatusRow({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-bold tabular-nums">{toFaDigits(count)}</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// === My Cards Tab ===
function MyCardsTab({ cards, subjects, onChanged }: { cards: any[]; subjects: any[]; onChanged: () => void }) {
  const [editing, setEditing] = useState<any | null>(null);

  const handleDelete = async (id: string) => {
    if (!confirm('حذف این کارت؟')) return;
    const r = await fetch('/api/flashcards/mine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', cardId: id }),
    });
    if (r.ok) { toast.success('حذف شد'); onChanged(); }
  };

  const handleSave = async (data: any) => {
    const r = await fetch('/api/flashcards/mine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update', cardId: data.id, data }),
    });
    if (r.ok) { toast.success('ذخیره شد'); setEditing(null); onChanged(); }
  };

  return (
    <ScrollReveal type="up" delay={200}>
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground px-1">{toFaDigits(cards.length)} کارت شخصی</p>

        {editing && (
          <Card className="glass-card border-[var(--gold)]/30">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm">ویرایش کارت</h3>
                <Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X className="w-4 h-4" /></Button>
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground">روبرو</label>
                <Input value={editing.front || ''} onChange={(e) => setEditing({...editing, front: e.target.value})} className="h-9 text-sm" />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground">پشت</label>
                <Textarea value={editing.back || ''} onChange={(e) => setEditing({...editing, back: e.target.value})} rows={3} className="text-sm" />
              </div>
              <Button onClick={() => handleSave(editing)} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">ذخیره</Button>
            </CardContent>
          </Card>
        )}

        {cards.length === 0 ? (
          <Card className="glass-card">
            <CardContent className="p-8 text-center">
              <BookOpen className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">هنوز کارت شخصی نساخته‌ای</p>
            </CardContent>
          </Card>
        ) : (
          cards.map(card => (
            <Card key={card.id} className="glass-card">
              <CardContent className="p-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold mb-1">{card.front}</p>
                    <p className="text-[11px] text-muted-foreground leading-5">{card.back}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant="outline" className="text-[9px]">
                        فاصله: {toFaDigits(card.interval)} روز
                      </Badge>
                      <Badge variant="outline" className="text-[9px]">
                        تکرار: {toFaDigits(card.repetitions)}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <Button size="sm" variant="ghost" className="h-7" onClick={() => setEditing(card)}>
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 text-rose-600" onClick={() => handleDelete(card.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </ScrollReveal>
  );
}

// === Create Flashcard Modal ===
function CreateFlashcardModal({ subjects, onClose, onCreated }: {
  subjects: any[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (front.length < 2 || back.length < 2) {
      toast.error('محتوای کارت خیلی کوتاه است');
      return;
    }
    setSaving(true);
    try {
      const r = await fetch('/api/flashcards/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ front, back, subjectId: subjectId || null }),
      });
      if (r.ok) { onCreated(); }
      else { const err = await r.json(); toast.error(err.error || 'خطا'); }
    } catch { toast.error('خطا'); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-card border border-border rounded-2xl p-5 max-w-md w-full shadow-2xl"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-sm">کارت فلش جدید</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-muted"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-[10px] text-muted-foreground">روبرو (سوال / اصطلاح)</label>
            <Input value={front} onChange={(e) => setFront(e.target.value)} placeholder="مثال: اهلیت تمتع" className="h-9 text-sm mt-1" />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground">پشت (پاسخ / تعریف)</label>
            <Textarea value={back} onChange={(e) => setBack(e.target.value)} placeholder="مثال: قابلیت شخص برای دارا شدن حق..." rows={3} className="text-sm mt-1" />
          </div>
          <div>
            <label className="text-[10px] text-muted-foreground">درس (اختیاری)</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-sm"
            >
              <option value="">بدون درس</option>
              {subjects.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </div>
          <Button onClick={handleCreate} disabled={saving} className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]">
            {saving ? 'در حال ساخت...' : 'ساخت کارت'}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}
