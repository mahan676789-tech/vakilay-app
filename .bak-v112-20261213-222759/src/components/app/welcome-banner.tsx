'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, BookOpen, Brain, Trophy, ChevronLeft } from 'lucide-react';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { useNav } from '@/store/nav';
import { motion, AnimatePresence } from 'framer-motion';

const STORAGE_KEY = 'vakilo-welcome-seen';

export function WelcomeBanner() {
  const setView = useNav((s) => s.setView);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const splashLastShown = localStorage.getItem('vakilo:splashLastShown');
    const today = new Date().toISOString().slice(0, 10);
    const splashActive = splashLastShown !== today;

    // Migrate old storage key if present
    const oldSeen = localStorage.getItem('hoghooshyar-welcome-seen');
    const seen = localStorage.getItem(STORAGE_KEY) || oldSeen;
    if (oldSeen && !localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, '1');
    }

    if (!seen) {
      const delay = splashActive ? 1800 : 600;
      const t = setTimeout(() => setShow(true), delay);
      return () => clearTimeout(t);
    }
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, '1');
    setShow(false);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          data-lenis-prevent
        >
          {/* Backdrop with blur */}
          <motion.div
            className="absolute inset-0"
            style={{
              background: 'rgba(9, 9, 11, 0.70)',
              backdropFilter: 'blur(8px) saturate(120%)',
            }}
            onClick={dismiss}
          />

          {/* Card — premium luxury */}
          <motion.div
            initial={{ scale: 0.92, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.95, y: 10, opacity: 0 }}
            transition={{ duration: 0.5, type: 'spring', bounce: 0.35 }}
            className="relative w-full max-w-md"
          >
            <div
              className="relative rounded-3xl overflow-hidden"
              style={{
                background: 'linear-gradient(180deg, #161619 0%, #111114 100%)',
                border: '1px solid rgba(183, 166, 246, 0.30)',
                boxShadow: '0 24px 60px -12px rgba(0, 0, 0, 0.60), 0 0 0 1px rgba(183, 166, 246, 0.10), inset 0 1px 0 rgba(183, 166, 246, 0.15)',
              }}
            >
              {/* Decorative Persian corner accents */}
              <svg className="absolute top-3 right-3 w-6 h-6 opacity-40 pointer-events-none" viewBox="0 0 24 24" fill="none">
                <path d="M 3 3 L 3 12 M 3 3 L 12 3 M 3 3 L 10 10" stroke="#B7A6F6" strokeWidth="0.8" strokeLinecap="round"/>
                <circle cx="3" cy="3" r="1.2" fill="#B7A6F6"/>
              </svg>
              <svg className="absolute top-3 left-3 w-6 h-6 opacity-40 pointer-events-none" viewBox="0 0 24 24" fill="none" style={{ transform: 'scaleX(-1)' }}>
                <path d="M 3 3 L 3 12 M 3 3 L 12 3 M 3 3 L 10 10" stroke="#B7A6F6" strokeWidth="0.8" strokeLinecap="round"/>
                <circle cx="3" cy="3" r="1.2" fill="#B7A6F6"/>
              </svg>

              <div className="p-6 sm:p-7">
                {/* Close button */}
                <button
                  onClick={dismiss}
                  className="absolute top-4 left-4 p-2 rounded-xl hover:bg-white/5 text-white/50 hover:text-white/80 transition-colors"
                  aria-label="بستن"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Logo + Title */}
                <div className="text-center mb-5">
                  <motion.div
                    initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    transition={{ delay: 0.1, duration: 0.6, type: 'spring', bounce: 0.5 }}
                    className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-3 relative"
                    style={{
                      background: 'var(--grad-brand)',
                      boxShadow: '0 12px 28px -6px rgba(183, 166, 246, 0.50), inset 0 1px 0 rgba(255,255,255,0.30)',
                    }}
                  >
                    <VakiloScaleIcon className="w-10 h-10 text-[#09090B]" strokeWidth={2.5} />
                  </motion.div>
                  <motion.h2
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="text-2xl font-extrabold mb-1.5"
                   
                  >
                    به وکیلو خوش آمدید!
                  </motion.h2>
                  <motion.p
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.4 }}
                    className="text-sm text-white/60 leading-7"
                  >
                    پلتفرم آموزشی گیمیفیکیشن‌شده برای آمادگی در آزمون وکالت
                  </motion.p>

                  {/* Decorative divider */}
                  <div className="flex items-center justify-center gap-2 mt-4">
                    <div className="h-px w-10 bg-gradient-to-l from-transparent to-[var(--gold)] opacity-50" />
                    <span className="persian-star" style={{ width: 8, height: 8 }} />
                    <div className="h-px w-10 bg-gradient-to-r from-transparent to-[var(--gold)] opacity-50" />
                  </div>
                </div>

                {/* Guide items */}
                <div className="space-y-2.5 mb-5">
                  <motion.div
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.5 }}
                  >
                    <GuideItem
                      icon={BookOpen}
                      title="درس بخوان"
                      desc="درس‌نامه‌های کامل هر مبحث را مطالعه کن"
                      color="#9C8BF0"
                      softColor="rgba(156, 139, 240, 0.12)"
                    />
                  </motion.div>
                  <motion.div
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.6 }}
                  >
                    <GuideItem
                      icon={Brain}
                      title="آزمون بده"
                      desc="با آزمون‌های موضوعی و شبیه‌ساز، خودت رو بسنج"
                      color="#A78BFA"
                      softColor="rgba(167, 139, 250, 0.12)"
                    />
                  </motion.div>
                  <motion.div
                    initial={{ x: -20, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    transition={{ delay: 0.7 }}
                  >
                    <GuideItem
                      icon={Trophy}
                      title="امتیاز بگیر و رشد کن"
                      desc="XP جمع کن، سطح بگیر، و نشان‌های طلایی کسب کن"
                      color="#FBBF24"
                      softColor="rgba(251, 191, 36, 0.14)"
                    />
                  </motion.div>
                </div>

                {/* Buttons */}
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.85 }}
                  className="space-y-2"
                >
                  <button
                    onClick={() => { dismiss(); setView({ name: 'subjects' }); }}
                    className="vakilo-btn vakilo-btn-gold w-full h-12 rounded-2xl font-bold flex items-center justify-center gap-2"
                  >
                    <span>شروع یادگیری</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={dismiss}
                    className="vakilo-btn w-full h-10 rounded-xl text-xs text-white/60 hover:text-white/80 hover:bg-white/5 transition-colors"
                  >
                    بعداً یادآوری بده
                  </button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function GuideItem({
  icon: Icon, title, desc, color, softColor,
}: {
  icon: React.ElementType;
  title: string;
  desc: string;
  color: string;
  softColor: string;
}) {
  return (
    <div
      className="flex items-start gap-3 p-3 rounded-2xl transition-colors hover:bg-white/[0.03]"
      style={{
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.04)',
      }}
    >
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 relative"
        style={{
          background: softColor,
          color,
        }}
      >
        <Icon className="w-4 h-4" strokeWidth={2.5} />
      </div>
      <div className="flex-1 min-w-0 pt-0.5">
        <p className="text-sm font-bold leading-tight">{title}</p>
        <p className="text-[11px] text-white/50 leading-5 mt-0.5">{desc}</p>
      </div>
    </div>
  );
}
