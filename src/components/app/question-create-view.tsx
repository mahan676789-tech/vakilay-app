'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  Plus, Send, BookOpen, Brain, Check, X, AlertCircle, Lightbulb,
  Search, BookText, Award, ChevronLeft,
} from 'lucide-react';
import { toFaDigits } from '@/lib/icons';

const SUBJECTS = [
  { slug: 'civil-law', title: 'حقوق مدنی', icon: 'scale', color: 'emerald' },
  { slug: 'criminal-law', title: 'حقوق کیفری', icon: 'gavel', color: 'rose' },
  { slug: 'civil-procedure', title: 'آیین دادرسی مدنی', icon: 'scroll-text', color: 'amber' },
  { slug: 'criminal-procedure', title: 'آیین دادرسی کیفری', icon: 'shield-alert', color: 'violet' },
  { slug: 'commercial-law', title: 'حقوق تجارت', icon: 'briefcase', color: 'sky' },
  { slug: 'constitutional-law', title: 'حقوق اساسی', icon: 'landmark', color: 'teal' },
  { slug: 'usul-fiqh', title: 'اصول فقه', icon: 'book-open', color: 'orange' },
  { slug: 'private-international-law', title: 'حقوق بین‌الملل خصوصی', icon: 'globe', color: 'fuchsia' },
];

export function QuestionCreateView() {
  const setView = useNav((s) => s.setView);
  const [subjectSlug, setSubjectSlug] = useState('');
  const [stem, setStem] = useState('');
  const [choices, setChoices] = useState(['', '', '', '']);
  const [correctChoice, setCorrectChoice] = useState<number | null>(null);
  const [explanation, setExplanation] = useState('');
  const [hint, setHint] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [tags, setTags] = useState('');
  const [legalDocSearch, setLegalDocSearch] = useState('');
  const [legalDocId, setLegalDocId] = useState<string | null>(null);
  const [legalResults, setLegalResults] = useState<any[]>([]);
  const [selectedLegalDoc, setSelectedLegalDoc] = useState<any | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Search legal docs
  useEffect(() => {
    if (legalDocSearch.length < 2) { setLegalResults([]); return; }
    const t = setTimeout(async () => {
      const r = await fetch(`/api/user-questions-vakilo/search-legal?q=${encodeURIComponent(legalDocSearch)}`);
      const d = await r.json();
      setLegalResults(d.results || []);
    }, 300);
    return () => clearTimeout(t);
  }, [legalDocSearch]);

  const handleSubmit = async () => {
    // Validation
    if (!subjectSlug) { toast.error('درس را انتخاب کنید'); return; }
    if (stem.length < 10) { toast.error('متن سوال باید حداقل ۱۰ کاراکتر باشد'); return; }
    if (choices.some(c => c.trim().length < 1)) { toast.error('تمام گزینه‌ها را پر کنید'); return; }
    if (correctChoice === null) { toast.error('گزینه درست را مشخص کنید'); return; }
    if (explanation.length < 20) { toast.error('تحلیل پاسخ باید حداقل ۲۰ کاراکتر باشد'); return; }

    setSubmitting(true);
    try {
      const r = await fetch('/api/user-questions-vakilo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectSlug, stem,
          choice1: choices[0], choice2: choices[1], choice3: choices[2], choice4: choices[3],
          correctChoice: correctChoice + 1,
          explanation, hint: hint || null,
          difficulty, tags: tags || null,
          legalDocId: legalDocId || null,
        }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'خطا');
      toast.success(`سوال ثبت شد! +${toFaDigits(result.xpEarned)} امتیاز`, {
        description: 'پس از بررسی مدیر، در بانک عمومی منتشر خواهد شد',
      });
      // Reset
      setStem(''); setChoices(['', '', '', '']); setCorrectChoice(null);
      setExplanation(''); setHint(''); setTags('');
      setLegalDocId(null); setSelectedLegalDoc(null); setLegalDocSearch('');
      setView({ name: 'my-questions' });
    } catch (e: any) { toast.error(e.message); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-4">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
          <Plus className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">ساخت سوال جدید</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">+{toFaDigits(10)} امتیاز برای ثبت</p>
        </div>
      </header>

      {/* Subject selection */}
      <Card className="glass-card">
        <CardContent className="p-4">
          <label className="text-xs font-bold text-muted-foreground mb-2 block">درس</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SUBJECTS.map(s => (
              <button key={s.slug} onClick={() => setSubjectSlug(s.slug)}
                className={`p-2 rounded-lg border-2 text-xs font-medium transition-all spring-lift ${subjectSlug === s.slug ? 'border-[var(--gold)] bg-[var(--gold)]/5' : 'border-border'}`}>
                {s.title}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Question stem */}
      <Card className="glass-card">
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-muted-foreground">متن سوال</label>
            <Badge variant="outline" className="text-[9px]">{toFaDigits(stem.length)} کاراکتر</Badge>
          </div>
          <Textarea value={stem} onChange={(e) => setStem(e.target.value)} placeholder="مثال: طبق ماده ۱۹۰ قانون مدنی..." rows={3} className="bg-muted/30" />
        </CardContent>
      </Card>

      {/* Choices */}
      <Card className="glass-card">
        <CardContent className="p-4 space-y-2">
          <label className="text-xs font-bold text-muted-foreground">گزینه‌ها - روی دایره کلیک کنید تا درست را انتخاب کنید</label>
          {choices.map((choice, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <button onClick={() => setCorrectChoice(idx)}
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 transition-all ${correctChoice === idx ? 'bg-emerald-500 text-white border-emerald-500' : 'border-border text-muted-foreground'}`}>
                {correctChoice === idx ? <Check className="w-4 h-4" /> : toFaDigits(idx + 1)}
              </button>
              <Input value={choice} onChange={(e) => { const next = [...choices]; next[idx] = e.target.value; setChoices(next); }}
                placeholder={`گزینه ${toFaDigits(idx + 1)}`} className="bg-muted/30" />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Explanation */}
      <Card className="glass-card">
        <CardContent className="p-4 space-y-2">
          <label className="text-xs font-bold text-muted-foreground">تحلیل پاسخ</label>
          <Textarea value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="دلیل صحیح بودن پاسخ را توضیح دهید..." rows={3} className="bg-muted/30" />
        </CardContent>
      </Card>

      {/* Legal document link */}
      <Card className="glass-card">
        <CardContent className="p-4 space-y-2">
          <label className="text-xs font-bold text-muted-foreground flex items-center gap-1"><BookText className="w-3 h-3" />ماده قانونی مرتبط (اختیاری)</label>
          {selectedLegalDoc ? (
            <div className="flex items-center gap-2 p-2 rounded-lg bg-[var(--gold)]/10 border border-[var(--gold)]/20">
              <BookText className="w-4 h-4 text-[var(--gold)] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">{selectedLegalDoc.label}</p>
                <p className="text-[10px] text-muted-foreground truncate">{selectedLegalDoc.preview}</p>
              </div>
              <button onClick={() => { setSelectedLegalDoc(null); setLegalDocId(null); }} className="p-1 rounded hover:bg-muted"><X className="w-3 h-3" /></button>
            </div>
          ) : (
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={legalDocSearch} onChange={(e) => setLegalDocSearch(e.target.value)} placeholder="جستجوی ماده قانونی..." className="pr-10 bg-muted/30" />
              {legalResults.length > 0 && (
                <div data-lenis-prevent className="absolute z-10 top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-xl max-h-48 overflow-y-auto">
                  {legalResults.map(r => (
                    <button key={r.id} onClick={() => { setLegalDocId(r.id); setSelectedLegalDoc(r); setLegalDocSearch(''); setLegalResults([]); }}
                      className="w-full text-right p-2 hover:bg-muted/50 border-b border-border last:border-0">
                      <p className="text-xs font-bold">{r.label}</p>
                      <p className="text-[10px] text-muted-foreground truncate">{r.preview}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Difficulty + Tags */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="glass-card">
          <CardContent className="p-4">
            <label className="text-xs font-bold text-muted-foreground mb-2 block">سطح دشواری</label>
            <div className="flex gap-2">
              {[{v:'easy',l:'آسان'},{v:'medium',l:'متوسط'},{v:'hard',l:'دشوار'}].map(d => (
                <button key={d.v} onClick={() => setDifficulty(d.v)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium ${difficulty === d.v ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-muted/40 text-muted-foreground'}`}>
                  {d.l}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card">
          <CardContent className="p-4">
            <label className="text-xs font-bold text-muted-foreground mb-1 block">برچسب‌ها (اختیاری)</label>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="ماده ۱۹۰، قرارداد" className="bg-muted/30 text-xs" />
          </CardContent>
        </Card>
      </div>

      {/* Hint */}
      <Card className="glass-card">
        <CardContent className="p-4 space-y-2">
          <label className="text-xs font-bold text-muted-foreground flex items-center gap-1"><Lightbulb className="w-3 h-3" />راهنمایی (اختیاری)</label>
          <Input value={hint} onChange={(e) => setHint(e.target.value)} placeholder="یک نکته کوچک برای کمک" className="bg-muted/30 text-xs" />
        </CardContent>
      </Card>

      {/* Submit */}
      <div className="space-y-2">
        <Button onClick={handleSubmit} disabled={submitting} className="w-full h-12 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold btn-press">
          {submitting ? 'در حال ارسال...' : <><Send className="w-4 h-4 ml-1" />ارسال برای بررسی</>}
        </Button>
        <Button variant="ghost" className="w-full text-xs" onClick={() => setView({ name: 'my-questions' })}>
          سوال‌های من
          <ChevronLeft className="w-3.5 h-3.5" />
        </Button>
      </div>

      {/* Info banner */}
      <Card className="glass-card border-[var(--gold)]/20">
        <CardContent className="p-3 flex items-start gap-2">
          <Award className="w-4 h-4 text-[var(--gold)] mt-0.5 shrink-0" />
          <p className="text-[11px] text-muted-foreground leading-5">
            هر سوال تأییدشده +۵۰ امتیاز و +۱۰ سکه. بعد از ۳ سوال تأییدشده، نشان «سوال‌ساز» فعال می‌شود!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
