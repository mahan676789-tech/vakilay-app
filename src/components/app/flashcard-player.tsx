'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { Button } from '@/components/ui/button';
import { Confetti } from './confetti';
import CardSwap, { Card as SwapCard, type CardSwapHandle } from '@/components/react-bits/CardSwap';
import {
  X, RotateCw, Brain, Smile, Meh, Frown,
  Check, Award,
} from 'lucide-react';
import { toFaDigits } from '@/lib/icons';
import { toast } from 'sonner';

interface FlashcardData {
  id: string;
  front: string;
  back: string;
  isNew: boolean;
  ease: number;
  interval: number;
  repetitions: number;
}

interface FlashcardPlayerProps {
  cards: FlashcardData[];
  onFinish: () => void;
}

const QUALITY_BUTTONS = [
  { quality: 1, label: 'یادم نبود', desc: 'سخت', icon: Frown, color: 'bg-rose-500 hover:bg-rose-600', textColor: 'text-rose-400' },
  { quality: 2, label: 'حدس زدم', desc: 'متوسط', icon: Meh, color: 'bg-amber-500 hover:bg-amber-600', textColor: 'text-amber-400' },
  { quality: 3, label: 'یادم بود', desc: 'آسان', icon: Smile, color: 'bg-emerald-500 hover:bg-emerald-600', textColor: 'text-emerald-400' },
];

export function FlashcardPlayer({ cards, onFinish }: FlashcardPlayerProps) {
  const setView = useNav((s) => s.setView);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [correct, setCorrect] = useState(0);
  const reduceMotion = useReducedMotion(); /* v11: احترام به کاهش حرکت سیستم */
  const [startTime, setStartTime] = useState(Date.now());
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  /* v29 — در جریان بودن تعویض کارت: دکمه‌ها/راهنما تا پایان خروج کارت قبلی مخفی بمانند
     و کارتِ در حال خروج بدون انیمیشنِ برگشتِ فلیپ، روبه‌جلو از صحنه خارج شود */
  const [swapping, setSwapping] = useState(false);
  const exitingIdRef = useRef<string | null>(null);
  const swapResetRef = useRef<number | null>(null);

  /* v26: استک سه‌بعدی CardSwap ری‌اکت‌بیتس — عرض کارت بر اساس کانتینر */
  const swapRef = useRef<CardSwapHandle>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [cardW, setCardW] = useState(340);
  const reviewedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setCardW(Math.max(260, Math.min(440, Math.round(el.clientWidth * 0.8))));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const card = cards[currentIndex];
  const alreadyReviewed = card ? reviewedIdsRef.current.has(card.id) : false;

  // Auto-flip on spacebar
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        setIsFlipped(f => !f);
      }
      if (e.key === 'Escape') {
        setShowExitConfirm(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  if (cards.length === 0) {
    return (
      <div className="fixed inset-0 z-[100] bg-background flex items-center justify-center p-4">
        <div className="text-center">
          <Check className="w-16 h-16 mx-auto mb-4 text-emerald-400" />
          <h2 className="text-xl font-bold mb-2">مرور امروز تمام شد!</h2>
          <p className="text-sm text-muted-foreground mb-4">هیچ کارت رسیده‌ای برای مرور وجود ندارد</p>
          <Button onClick={onFinish} className="bg-[var(--gold)] text-[var(--navy)]">بازگشت</Button>
        </div>
      </div>
    );
  }

  const handleRate = async (quality: number) => {
    try {
      await fetch('/api/flashcards/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: card.id, quality }),
      });
      setReviewed(r => r + 1);
      if (quality >= 2) setCorrect(c => c + 1);
    } catch { toast.error('خطا در ثبت مرور'); }
    reviewedIdsRef.current.add(card.id);

    // v26: کارت بعدی با تعویض سه‌بعدی CardSwap
    if (currentIndex < cards.length - 1) {
      /* v29 — فلیپ فوراً ریست نمی‌شود (کارتِ در حال خروج وسط پرواز نیم‌برگشت نمی‌شود)؛
         فقط دکمه‌های امتیاز مخفی شوند. onChange خودش isFlipped را برای کارت جدید صفر می‌کند */
      exitingIdRef.current = card.id;
      setSwapping(true);
      setTimeout(() => {
        swapRef.current?.next();
        setStartTime(Date.now());
        setTimeout(() => { exitingIdRef.current = null; }, 800);
      }, 220);
      /* v29 — رست swapping با انتهای انیمیشنِ خروجِ CardSwap (نه با onChange که در شروعِ خروج می‌آید) */
      if (swapResetRef.current) clearTimeout(swapResetRef.current);
      swapResetRef.current = window.setTimeout(() => setSwapping(false), 1050);
    } else {
      setShowSummary(true);
    }
  };

  // Summary
  if (showSummary) {
    return (
      <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto">
        <Confetti trigger={1} count={80} />
        <div className="max-w-md mx-auto px-4 py-8 sm:py-12">
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 15 }}
            className="text-center mb-6"
          >
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-[var(--gold)] text-[var(--navy)] mb-4 pop-in">
              <Award className="w-12 h-12" />
            </div>
            <h1 className="text-2xl font-bold mb-1">مرور تمام شد!</h1>
            <p className="text-sm text-muted-foreground">{toFaDigits(reviewed)} کارت مرور شد</p>
          </motion.div>

          <div className="glass-card rounded-2xl p-5 mb-4 text-center">
            <p className="text-4xl font-bold tabular-nums mb-1">
              {toFaDigits(correct)}<span className="text-2xl text-muted-foreground"> / {toFaDigits(reviewed)}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              نرخ یادآوری: {toFaDigits(reviewed > 0 ? Math.round((correct / reviewed) * 100) : 0)}٪
            </p>
          </div>

          <Button onClick={onFinish} className="w-full h-12 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold">
            بازگشت به فلش‌کارت‌ها
          </Button>
        </div>
      </div>
    );
  }

  const progress = (reviewed / cards.length) * 100;

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[100] bg-background overflow-y-auto">
      {/* Top bar */}
      <div className="sticky top-0 z-10 bg-card/90 backdrop-blur-xl border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            onClick={() => setShowExitConfirm(true)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground"
            aria-label="خروج"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
              <span>مرور فلش‌کارت</span>
              <span className="font-bold text-foreground tabular-nums">
                {toFaDigits(currentIndex + 1)} / {toFaDigits(cards.length)}
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <motion.div
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.4 }}
                className="h-full bg-gradient-to-r from-emerald-500 to-[var(--gold)] rounded-full"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Card area — v26: استک سه‌بعدی CardSwap ری‌اکت‌بیتس */}
      <div className="max-w-2xl mx-auto px-4 py-8 sm:py-10">
        <div ref={wrapRef} className="h-[430px] sm:h-[460px]">
          {/* v29 — skewAmount=0: کارت‌ها همه روبه‌دوربین و متن کاملاً صاف (فارسیِ کج خوانا نبود)؛
              استک جمع‌وتر: کارت‌های پشتی فقط کمی از گوشه بیرون می‌زنند */}
          <CardSwap
            ref={swapRef}
            width={cardW}
            height={330}
            cardDistance={28}
            verticalDistance={26}
            depth={44}
            skewAmount={0}
            visibleCards={3}
            cardRadius={20}
            autoplay={false}
            pauseOnHover={false}
            draggable={false}
            dim={0.42}
            theme="dark"
            onCardClick={(idx) => setIsFlipped(f => (idx === currentIndex ? !f : false))}
            onChange={(idx) => {
              setCurrentIndex(idx);
              setIsFlipped(false);
              /* v29 — برای سواپ‌های مستقیم (کلیک روی کارت پشتی): swapping تا پایان خروج بماند */
              setSwapping(true);
              if (swapResetRef.current) clearTimeout(swapResetRef.current);
              swapResetRef.current = window.setTimeout(() => setSwapping(false), 1050);
            }}
          >
            {cards.map((c, i) => (
              <SwapCard key={c.id} customClass="rb-swap-card" style={{ background: 'var(--card)' }}>
                <div
                  className={`rb-flip3d ${isFlipped && i === currentIndex ? 'rb-flipped' : ''} ${
                    reduceMotion || exitingIdRef.current === c.id ? 'rb-noanim' : ''
                  }`}
                >
                  {/* روی کارت — سوال */}
                  <div className="rb-face">
                    <div className="w-full p-7 text-center">
                      {c.isNew && (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[var(--gold)]/20 text-[var(--gold)] text-[10px] font-bold mb-4">
                          کارت جدید
                        </span>
                      )}
                      <p className="text-lg sm:text-2xl font-bold leading-relaxed mb-6">{c.front}</p>
                      <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>برای دیدن پاسخ، کلیک کن</span>
                      </div>
                    </div>
                  </div>
                  {/* پشت کارت — پاسخ */}
                  <div className="rb-face rb-face-back">
                    <div data-lenis-prevent className="w-full max-h-full overflow-y-auto p-7 text-center">
                      <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[var(--gold)]/20 text-[var(--gold)] text-[10px] font-bold mb-4">
                        <Brain className="w-3 h-3" />
                        پاسخ
                      </div>
                      <p className="text-base sm:text-lg leading-8 text-foreground">{c.back}</p>
                    </div>
                  </div>
                </div>
              </SwapCard>
            ))}
          </CardSwap>
        </div>

        {/* Quality buttons - shown after flip (v26: فقط برای کارتِ جلو و هنوز مرورنشده — v29: نه حین تعویض) */}
        <AnimatePresence>
          {isFlipped && !alreadyReviewed && !swapping && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="mt-2 space-y-2"
            >
              <p className="text-center text-xs text-muted-foreground mb-3">یادآوری چطور بود؟</p>
              <div className="grid grid-cols-3 gap-2">
                {QUALITY_BUTTONS.map(btn => {
                  const Icon = btn.icon;
                  return (
                    <motion.button
                      key={btn.quality}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleRate(btn.quality)}
                      className={`flex flex-col items-center gap-1 py-3 rounded-2xl text-white font-bold ${btn.color} btn-press`}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs">{btn.label}</span>
                      <span className="text-[10px] opacity-80">{btn.desc}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* نشان مرورشده وقتی به کارت قبلی برگشته */}
        {isFlipped && alreadyReviewed && (
          <p className="mt-4 text-center text-xs text-muted-foreground">این کارت در این دست مرور شد ✓</p>
        )}

        {/* Flip hint when not flipped (v29: نه حین تعویض کارت — قبلاً روی کارتِ در حال خروج می‌افتاد) */}
        {!isFlipped && !swapping && (
          <div className="mt-2 flex items-center justify-center gap-4">
            <button
              onClick={(e) => { e.stopPropagation(); setIsFlipped(true); }}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--gold)]/10 text-[var(--gold)] text-sm font-bold hover:bg-[var(--gold)]/20 transition-colors btn-press"
            >
              <RotateCw className="w-4 h-4" />
              نمایش پاسخ
            </button>
            <button
              onClick={() => setShowExitConfirm(true)}
              className="flex items-center gap-1 px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
              خروج
            </button>
          </div>
        )}
      </div>

      {/* Exit confirmation */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ scale: 0.93, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="bg-card border border-border rounded-2xl p-5 max-w-sm w-full"
          >
            <p className="text-center text-sm font-bold mb-1">از مرور خارج می‌شوی؟</p>
            <p className="text-center text-xs text-muted-foreground mb-4">پیشرفت این دست ذخیره نمی‌شود. مطمئنی؟</p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowExitConfirm(false)}>ادامه</Button>
              <Button className="flex-1 bg-rose-600 hover:bg-rose-700" onClick={onFinish}>خروج</Button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
