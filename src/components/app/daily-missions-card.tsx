'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Target, Zap, Coins } from 'lucide-react';
import { toFaDigits, getIcon } from '@/lib/icons';
import { getColor } from '@/lib/icons';
import { feedback } from '@/lib/sound';

interface Mission {
  id: string;
  progress: number;
  completed: boolean;
  claimedAt: string | null;
  mission: {
    id: string;
    slug: string;
    title: string;
    description: string;
    icon: string;
    color: string;
    type: string;
    target: number;
    xpReward: number;
    coinReward: number;
  };
}

interface DailyMissionsCardProps {
  onMissionComplete?: () => void;
}

export function DailyMissionsCard({ onMissionComplete }: DailyMissionsCardProps) {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    fetch('/api/gamification/missions')
      .then(r => r.json())
      .then(d => {
        setMissions(d.missions || []);
        setLoading(false);
        // Sound for any newly completed missions
        const completedCount = (d.missions || []).filter((m: Mission) => m.completed).length;
        if (completedCount > 0 && missions.filter(m => m.completed).length < completedCount) {
          feedback('achievement', [30, 30, 30, 100]);
          onMissionComplete?.();
        }
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // Refresh every 30 seconds
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-4 animate-pulse h-32" />
    );
  }

  if (missions.length === 0) {
    return null;
  }

  const completedCount = missions.filter(m => m.completed).length;

  return (
    <div className="glass-card rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-[var(--gold)]" />
          <h3 className="font-bold text-sm">اهداف روزانه</h3>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-xs font-bold text-[var(--gold)]">{toFaDigits(completedCount)}</span>
          <span className="text-xs text-muted-foreground">/ {toFaDigits(missions.length)}</span>
        </div>
      </div>

      <div className="space-y-2">
        {missions.map((m, idx) => (
          <MissionRow key={m.id} mission={m} index={idx} />
        ))}
      </div>
    </div>
  );
}

function MissionRow({ mission, index }: { mission: Mission; index: number }) {
  const color = getColor(mission.mission.color);
  const Icon = getIcon(mission.mission.icon);
  const progress = Math.min(100, (mission.progress / mission.mission.target) * 100);
  const isComplete = mission.completed;

  return (
    <motion.div
      initial={{ opacity: 0, x: 10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`relative rounded-xl p-2.5 border transition-all ${
        isComplete
          ? 'bg-emerald-500/10 border-emerald-500/30'
          : 'bg-muted/30 border-border'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {/* Icon / Check */}
        <motion.div
          animate={isComplete ? { scale: [1, 1.2, 1] } : {}}
          transition={{ duration: 0.4 }}
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            isComplete ? 'bg-emerald-500 text-white' : `${color.bgLight} ${color.text}`
          }`}
        >
          <AnimatePresence mode="wait">
            {isComplete ? (
              <motion.div
                key="check"
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: 1, rotate: 0 }}
                exit={{ scale: 0 }}
              >
                <Check className="w-4 h-4" strokeWidth={3} />
              </motion.div>
            ) : (
              <Icon className="w-4 h-4" />
            )}
          </AnimatePresence>
        </motion.div>

        {/* Mission text */}
        <div className="flex-1 min-w-0">
          <p className={`text-xs font-medium truncate ${isComplete ? 'text-emerald-300 line-through opacity-70' : ''}`}>
            {mission.mission.title}
          </p>
          <p className="text-[10px] text-muted-foreground truncate">{mission.mission.description}</p>
        </div>

        {/* Progress / Reward */}
        <div className="flex flex-col items-end gap-0.5 shrink-0">
          <span className={`text-xs font-bold tabular-nums ${isComplete ? 'text-emerald-400' : 'text-foreground'}`}>
            {toFaDigits(Math.min(mission.progress, mission.mission.target))}/{toFaDigits(mission.mission.target)}
          </span>
          <div className="flex items-center gap-1 text-[9px] text-muted-foreground">
            <Zap className="w-2.5 h-2.5 text-amber-400" />
            <span>{toFaDigits(mission.mission.xpReward)}</span>
            <Coins className="w-2.5 h-2.5 text-amber-400 mr-0.5" />
            <span>{toFaDigits(mission.mission.coinReward)}</span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      {!isComplete && (
        <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className={`h-full bg-gradient-to-r ${color.gradient} rounded-full`}
          />
        </div>
      )}
    </motion.div>
  );
}
