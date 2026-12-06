'use client';

import { useEffect, useState } from 'react';
import { LevelUpModal } from './level-up-modal';
import { useSoundSettingsSync, feedback } from '@/lib/sound';

// v21: سیستم قلب حذف شد (درخواست کاربر) — فقط XP، سطح و دستاورد باقی مانده
interface GameEvent {
  type: 'xp_gained' | 'level_up' | 'achievement_unlocked' | 'mission_complete';
  data: any;
}

export function GamificationProvider({ children }: { children: React.ReactNode }) {
  const [levelUps, setLevelUps] = useState<number[]>([]);
  const [, setHudRefreshTrigger] = useState(0);

  // Sync sound settings from server on mount
  useSoundSettingsSync();

  // Listen for gamification events
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as GameEvent;
      if (!detail) return;

      switch (detail.type) {
        case 'xp_gained':
          if (detail.data?.xpEarned > 0) {
            feedback('xp', 20);
          }
          break;
        case 'level_up':
          if (detail.data?.levelUps?.length > 0) {
            setLevelUps(detail.data.levelUps);
          }
          break;
        case 'achievement_unlocked':
          feedback('achievement', [30, 30, 30, 100]);
          break;
      }

      // Trigger HUD refresh via parent window event
      setHudRefreshTrigger(t => t + 1);
      window.dispatchEvent(new CustomEvent('vakilo:refresh-hud'));
    };

    window.addEventListener('vakilo:gamification', handler as EventListener);
    return () => window.removeEventListener('vakilo:gamification', handler as EventListener);
  }, []);

  return (
    <>
      {children}

      {/* Level up modal */}
      {levelUps.length > 0 && (
        <LevelUpModal
          levelUps={levelUps}
          onClose={() => setLevelUps([])}
        />
      )}
    </>
  );
}
