'use client';

import { useEffect, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LiveLogo } from './live-logo';
import { feedback } from '@/lib/sound';

interface SplashPlayerProps {
  onSkip: () => void;
}

export function SplashPlayer({ onSkip }: SplashPlayerProps) {
  // 'loading' = initial loading screen
  // 'intro' = animated logo + شروع button (no video, since /videos/splash.mp4 doesn't exist)
  // 'done' = fading out, will call onSkip and unmount
  const [phase, setPhase] = useState<'loading' | 'intro' | 'done'>('loading');
  const skipHandled = useRef(false);
  const initHandled = useRef(false);

  useEffect(() => {
    if (initHandled.current) return;
    initHandled.current = true;

    const today = new Date().toISOString().slice(0, 10);
    const lastShown = localStorage.getItem('vakilo:splashLastShown');

    if (lastShown === today) {
      setPhase('done');
      const t = setTimeout(() => {
        if (!skipHandled.current) {
          skipHandled.current = true;
          onSkip();
        }
      }, 200);
      return () => clearTimeout(t);
    }

    localStorage.setItem('vakilo:splashLastShown', today);
    const t = setTimeout(() => setPhase('intro'), 700);
    return () => clearTimeout(t);
  }, [onSkip]);

  const handleSkip = () => {
    if (skipHandled.current) return;
    skipHandled.current = true;
    try { feedback('tap'); } catch {}
    setPhase('done');
    setTimeout(onSkip, 400);
  };

  // Background — luxurious navy with Persian pattern overlay + ambient gradients
  const splashBackground = (
    <>
      {/* Ambient radial gradients */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 600px 400px at 50% 20%, rgba(183, 166, 246, 0.10) 0%, transparent 60%),' +
            'radial-gradient(ellipse 800px 600px at 50% 100%, rgba(156, 139, 240, 0.06) 0%, transparent 60%)',
        }}
      />
      {/* Persian geometric dot pattern */}
      <div
        className="absolute inset-0 pointer-events-none opacity-50"
        style={{
          backgroundImage:
            'radial-gradient(circle at 25% 25%, rgba(183, 166, 246, 0.06) 1px, transparent 1px),' +
            'radial-gradient(circle at 75% 75%, rgba(183, 166, 246, 0.06) 1px, transparent 1px)',
          backgroundSize: '32px 32px',
        }}
      />
    </>
  );

  if (phase === 'done') {
    return (
      <motion.div
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="fixed inset-0 z-[200] bg-[var(--navy)] pointer-events-none"
        aria-hidden="true"
      />
    );
  }

  if (phase === 'loading') {
    return (
      <motion.div
        initial={{ opacity: 1 }}
        className="fixed inset-0 z-[200] bg-[var(--navy)] flex items-center justify-center overflow-hidden"
      >
        {splashBackground}
        <div className="relative flex flex-col items-center gap-5">
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            className="relative"
          >
            {/* Soft gold glow behind logo */}
            <div
              className="absolute inset-0 rounded-full blur-2xl"
              style={{ background: 'radial-gradient(circle, rgba(183,166,246,0.25) 0%, transparent 70%)' }}
            />
            <div className="relative">
              <LiveLogo mood="idle" size={120} />
            </div>
          </motion.div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map(i => (
              <motion.div
                key={i}
                className="w-2 h-2 rounded-full"
                style={{ background: 'var(--grad-gold)' }}
                animate={{ opacity: [0.3, 1, 0.3], scale: [1, 1.2, 1] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
              />
            ))}
          </div>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-[var(--gold-light)] text-sm"
          >
            در حال بارگذاری وکیلو
            <span className="inline-block w-6 ml-1 -mb-1">
              <motion.span
                animate={{ opacity: [0, 1, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              >...</motion.span>
            </span>
          </motion.p>
        </div>
      </motion.div>
    );
  }

  // Intro phase — luxurious animated logo + شروع button
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5 }}
        className="fixed inset-0 z-[200] bg-[var(--navy)] flex items-center justify-center overflow-hidden"
      >
        {splashBackground}

        {/* Decorative Persian corners */}
        <svg className="absolute top-6 left-6 w-10 h-10 opacity-30" viewBox="0 0 40 40" fill="none">
          <path d="M 5 5 L 5 20 M 5 5 L 20 5 M 5 5 L 18 18" stroke="#B7A6F6" strokeWidth="1" strokeLinecap="round"/>
          <circle cx="5" cy="5" r="2" fill="#B7A6F6"/>
        </svg>
        <svg className="absolute top-6 right-6 w-10 h-10 opacity-30" viewBox="0 0 40 40" fill="none" style={{ transform: 'scaleX(-1)' }}>
          <path d="M 5 5 L 5 20 M 5 5 L 20 5 M 5 5 L 18 18" stroke="#B7A6F6" strokeWidth="1" strokeLinecap="round"/>
          <circle cx="5" cy="5" r="2" fill="#B7A6F6"/>
        </svg>
        <svg className="absolute bottom-6 left-6 w-10 h-10 opacity-30" viewBox="0 0 40 40" fill="none" style={{ transform: 'scaleY(-1)' }}>
          <path d="M 5 5 L 5 20 M 5 5 L 20 5 M 5 5 L 18 18" stroke="#B7A6F6" strokeWidth="1" strokeLinecap="round"/>
          <circle cx="5" cy="5" r="2" fill="#B7A6F6"/>
        </svg>
        <svg className="absolute bottom-6 right-6 w-10 h-10 opacity-30" viewBox="0 0 40 40" fill="none" style={{ transform: 'scale(-1, -1)' }}>
          <path d="M 5 5 L 5 20 M 5 5 L 20 5 M 5 5 L 18 18" stroke="#B7A6F6" strokeWidth="1" strokeLinecap="round"/>
          <circle cx="5" cy="5" r="2" fill="#B7A6F6"/>
        </svg>

        <div className="relative flex flex-col items-center gap-7">
          {/* Logo with glow + ring */}
          <motion.div
            initial={{ scale: 0.5, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ duration: 0.9, type: 'spring', bounce: 0.5 }}
            className="relative"
          >
            {/* Outer pulsing ring */}
            <motion.div
              className="absolute inset-0 rounded-full"
              style={{ background: 'radial-gradient(circle, rgba(183,166,246,0.20) 0%, transparent 70%)' }}
              animate={{ scale: [1, 1.15, 1], opacity: [0.6, 0.3, 0.6] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            />
            {/* Inner logo */}
            <div className="relative">
              <LiveLogo mood="wave" size={150} />
            </div>
          </motion.div>

          {/* Title — gold shine with refined typography */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, duration: 0.6 }}
            className="text-center"
          >
            <h1
              className="text-5xl font-extrabold gold-shine font-logo mb-2"
              style={{ letterSpacing: '-0.03em', lineHeight: 1.1 }}
            >
              وکیلو
            </h1>
            <p
              className="text-[var(--gold-light)] text-sm opacity-80"
            >
              آموزش آزمون وکالت
            </p>
            {/* Decorative divider */}
            <div className="flex items-center justify-center gap-2 mt-3">
              <div className="h-px w-12 bg-gradient-to-l from-transparent to-[var(--gold)] opacity-50" />
              <span className="persian-star" style={{ width: 10, height: 10 }} />
              <div className="h-px w-12 bg-gradient-to-r from-transparent to-[var(--gold)] opacity-50" />
            </div>
          </motion.div>

          {/* شروع button — premium gold */}
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.2, duration: 0.5 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.96 }}
            onClick={handleSkip}
            className="vakilo-btn vakilo-btn-gold relative mt-4 px-12 py-3.5 rounded-2xl text-base font-bold"
            style={{ minWidth: '200px' }}
          >
            <span className="relative z-10">شروع یادگیری</span>
          </motion.button>

          {/* Subtle hint text */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ delay: 1.8 }}
            className="text-[10px] text-white/40 tracking-wider mt-1"
          >
            مسیر موفقیت در آزمون وکالت
          </motion.p>
        </div>

        {/* Skip button — refined */}
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="absolute top-5 left-5 px-4 py-2 rounded-full bg-white/5 backdrop-blur-md text-white/60 text-xs hover:bg-white/10 hover:text-white/80 transition-all border border-white/5"
          onClick={handleSkip}
        >
          رد کردن ←
        </motion.button>
      </motion.div>
    </AnimatePresence>
  );
}
