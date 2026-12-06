'use client';

import { useEffect } from 'react';
import { feedback } from '@/lib/sound';

/**
 * Global sound manager — plays sounds on various interactions.
 * Uses different sounds for different action types:
 * - Button clicks: 'tap'
 * - Navigation: 'navigate'
 * - Card opens: 'open'
 * - Success/error: 'success' / 'error'
 * - Form interactions: 'select'
 */
export function GlobalSoundManager() {
  useEffect(() => {
    let lastSound = 0;
    let lastSoundType = '';

    const playSound = (name: string, throttleMs = 80) => {
      const now = Date.now();
      if (now - lastSound < throttleMs && lastSoundType === name) return;
      lastSound = now;
      lastSoundType = name;
      try { feedback(name); } catch {}
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target) return;

      const interactive = target.closest('button, a, [role="button"], [onclick], .card-lift, .cursor-pointer');
      if (!interactive) return;

      if (interactive.tagName === 'BUTTON' && (interactive as HTMLButtonElement).disabled) return;

      // Determine sound type based on element context
      const text = interactive.textContent?.trim() || '';
      const href = interactive.getAttribute('href') || '';

      // Navigation sounds
      if (interactive.tagName === 'A' || href) {
        playSound('navigate', 150);
        return;
      }

      // Success/complete sounds for specific buttons
      if (text.includes('تکمیل') || text.includes('ذخیره') || text.includes('ثبت')) {
        playSound('success', 200);
        return;
      }

      // Open/modal sounds
      if (text.includes('جدید') || text.includes('افزودن') || text.includes('ساخت')) {
        playSound('open', 150);
        return;
      }

      // Close/exit sounds
      if (text.includes('خروج') || text.includes('بستن') || text.includes('لغو')) {
        playSound('close', 150);
        return;
      }

      // Purchase/reward sounds
      if (text.includes('خرید') || text.includes('دریافت') || text.includes('جایزه')) {
        playSound('reward', 200);
        return;
      }

      // Select sounds for option buttons
      if (interactive.classList.contains('cursor-pointer') || text.match(/^[۱۲۳۴]/)) {
        playSound('select', 100);
        return;
      }

      // Default tap sound
      playSound('tap', 60);
    };

    // Use capture to catch all clicks
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, []);

  return null;
}
