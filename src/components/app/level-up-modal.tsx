'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import { ChevronUp, Sparkles, Trophy, Zap } from 'lucide-react';
import { feedback } from '@/lib/sound';
import { toFaDigits } from '@/lib/icons';
import ElectricBorder from '@/components/react-bits/ElectricBorder';

interface LevelUpModalProps {
  levelUps: number[];
  onClose: () => void;
}

export function LevelUpModal({ levelUps, onClose }: LevelUpModalProps) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (levelUps.length > 0) {
      setShow(true);
      feedback('level-up', [30, 50, 30, 50, 100]);
    }
  }, [levelUps]);

  if (!show || levelUps.length === 0) return null;

  const highestLevel = levelUps[levelUps.length - 1];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
        onClick={onClose}
      >
        {/* Confetti pieces */}
        <ConfettiBurst />

        {/* v27 — قاب برقی بنفش ری‌اکت‌بیتس دور مودال ارتقای سطح */}
        <ElectricBorder
          color="#c9baf9"
          glowColor="#6C56C9"
          thickness={1.6}
          speed={0.55}
          chaos={0.85}
          borderRadius={24}
          glow={0.9}
          intensity={1.15}
          arcs={5}
          active
          theme="dark"
          className="w-full max-w-sm"
        >
          <motion.div
            initial={{ scale: 0.6, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18 }}
            className="relative bg-gradient-to-br from-[var(--navy-light)] to-[var(--navy)] border-2 border-[var(--gold)] rounded-3xl p-8 text-center shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
          {/* Glow effect */}
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-[var(--gold)]/20 to-transparent pointer-events-none" />

          {/* Level up icon */}
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
            className="w-24 h-24 rounded-full bg-gradient-to-br from-[var(--gold)] to-[var(--gold-dark)] flex items-center justify-center mx-auto mb-4 shadow-2xl shadow-[var(--gold)]/50"
          >
            <Trophy className="w-12 h-12 text-[var(--navy)]" fill="currentColor" />
          </motion.div>

          {/* Sparkles around */}
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="absolute -top-2 -right-2"
          >
            <Sparkles className="w-8 h-8 text-[var(--gold)] animate-pulse" />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className="absolute -bottom-2 -left-2"
          >
            <Sparkles className="w-6 h-6 text-[var(--gold-light)] animate-pulse" />
          </motion.div>

          {/* Title */}
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <p className="text-sm text-[var(--gold-light)] mb-1 font-medium">ارتقا به سطح</p>
            <h2 className="text-5xl font-bold gold-shine mb-2">{toFaDigits(highestLevel)}</h2>
            <div className="flex items-center justify-center gap-1 text-amber-400 mb-4">
              <ChevronUp className="w-4 h-4" />
              <span className="text-sm font-bold">+{toFaDigits(levelUps.length)} سطح</span>
            </div>
          </motion.div>

          {/* Bonus coins info */}
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 mb-4"
          >
            <div className="flex items-center justify-center gap-2 text-amber-400">
              <Zap className="w-4 h-4" />
              <span className="text-sm font-bold">+{toFaDigits(20 * levelUps.length)} سکه پاداش</span>
            </div>
          </motion.div>

          {/* Continue button */}
          <motion.button
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6 }}
            onClick={() => {
              setShow(false);
              onClose();
            }}
            className="w-full bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold py-3 rounded-xl btn-press transition-colors"
          >
            ادامه
          </motion.button>
          </motion.div>
        </ElectricBorder>
      </motion.div>
    </AnimatePresence>
  );
}

function ConfettiBurst() {
  // Generate confetti pieces
  const pieces = Array.from({ length: 50 }).map((_, i) => {
    const angle = (Math.PI * 2 * i) / 50 + Math.random() * 0.3;
    const distance = 150 + Math.random() * 150;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    const delay = Math.random() * 0.3;
    const colors = ['#B7A6F6', '#C4B5F9', '#6C56C9', '#9C8BF0', '#B7A6F6'];
    const color = colors[i % colors.length];
    const rotation = Math.random() * 360;
    return { x, y, delay, color, rotation, id: i };
  });

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: p.x, y: p.y, opacity: 0, rotate: p.rotation }}
          transition={{ duration: 1.5, delay: p.delay, ease: 'easeOut' }}
          className="absolute top-1/2 left-1/2 w-2 h-3"
          style={{ background: p.color }}
        />
      ))}
    </div>
  );
}
