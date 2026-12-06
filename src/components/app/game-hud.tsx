'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Coins, Flame, Snowflake } from 'lucide-react';
import { toFaDigits } from '@/lib/icons';

interface HudData {
  xp: number;
  level: number;
  levelProgress: number;
  xpToNextLevel: number;
  coins: number;
  hearts: number;
  heartsMax: number;
  nextHeartInSec: number;
  streak: number;
  freezeCount: number;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

interface GameHudProps {
  data: HudData | null;
}

export function GameHud({ data }: GameHudProps) {
  const [mounted, setMounted] = useState(true);

  if (!data || !mounted) return null;

  return (
    <motion.div
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 200, damping: 20 }}
      className="sticky top-14 sm:top-16 z-30 px-3 sm:px-4 py-2 bg-card/80 backdrop-blur-xl border-b border-border overflow-hidden"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        {/* v21: چیپ قلب‌ها حذف شد — سیستم قلب برداشته شد */}

        {/* Coins */}
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/10">
          <Coins className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-xs font-bold tabular-nums text-foreground">{toFaDigits(data.coins)}</span>
        </div>

        {/* Streak */}
        <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-orange-500/10">
          <Flame className={`w-3.5 h-3.5 text-orange-400 ${data.streak > 0 ? 'flame-pulse' : 'opacity-50'}`} />
          <span className="text-xs font-bold tabular-nums text-foreground">{toFaDigits(data.streak)}</span>
          {data.freezeCount > 0 && (
            <Snowflake className="w-3 h-3 text-sky-400 mr-0.5" />
          )}
        </div>

        {/* XP + Level */}
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center font-bold text-xs">
              {toFaDigits(data.level)}
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-0.5">
              <span>سطح {toFaDigits(data.level)}</span>
              <span>{toFaDigits(Math.round(data.levelProgress * 100))}٪</span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(3, data.levelProgress * 100)}%` }}
                transition={{ duration: 0.7, ease: 'easeOut' }}
                className="h-full bg-gradient-to-r from-[var(--gold-dark)] to-[var(--gold)] rounded-full"
              />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
