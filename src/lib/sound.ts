'use client';

import { Howl, Howler } from 'howler';

// ===== SoundManager — central sound engine using Howler.js =====
// All sound playback must go through this manager (no direct Audio() calls elsewhere).
// Features: caching, cooldown (no overlap), volume control, per-event names.

const SOUND_FILES: Record<string, string> = {
  // Existing sounds
  xp: '/sounds/xp.wav',
  'level-up': '/sounds/level-up.wav',
  correct: '/sounds/correct.wav',
  wrong: '/sounds/wrong.wav',
  'exam-complete': '/sounds/exam-complete.wav',
  achievement: '/sounds/achievement.wav',
  'heart-loss': '/sounds/heart-loss.wav',
  streak: '/sounds/streak.wav',
  coin: '/sounds/coin.wav',
  // New sounds for richer variety
  tap: '/sounds/tap.wav',
  click: '/sounds/click.wav',
  hover: '/sounds/hover.wav',
  success: '/sounds/success.wav',
  fail: '/sounds/fail.wav',
  navigate: '/sounds/navigate.wav',
  open: '/sounds/open.wav',
  close: '/sounds/close.wav',
  select: '/sounds/select.wav',
  deselect: '/sounds/deselect.wav',
  'page-turn': '/sounds/page-turn.wav',
  reward: '/sounds/reward.wav',
  penalty: '/sounds/penalty.wav',
  unlock: '/sounds/unlock.wav',
  countdown: '/sounds/countdown.wav',
  complete: '/sounds/complete.wav',
  join: '/sounds/join.wav',
  leave: '/sounds/leave.wav',
  error: '/sounds/error.wav',
  info: '/sounds/info.wav',
  warning: '/sounds/warning.wav',
  combo: '/sounds/combo.wav',
  purchase: '/sounds/purchase.wav',
  'streak-broken': '/sounds/streak-broken.wav',
  'boss-hit': '/sounds/boss-hit.wav',
  'boss-win': '/sounds/boss-win.wav',
  'boss-lose': '/sounds/boss-lose.wav',
  'exam-start': '/sounds/exam-start.wav',
  'exam-finish': '/sounds/exam-finish.wav',
  'timer-warn': '/sounds/timer-warn.wav',
  notification: '/sounds/notification.wav',
};

// Howl cache — one Howl instance per sound file
const howlCache: Record<string, Howl> = {};

// Last-played timestamps for cooldown (prevents overlap)
const lastPlayed: Record<string, number> = {};

// Default settings (overridden by localStorage)
let masterVolume = 0.4;
let soundEnabled = true;
let cooldownMs = 50;
let audioUnlocked = false;

/**
 * Unlock audio context on first user interaction.
 * Browsers block autoplay until user interacts with the page.
 * This must be called from a user-initiated event handler.
 */
function unlockAudio() {
  if (audioUnlocked || typeof window === 'undefined') return;
  try {
    // Create a silent Howl and play it to unlock the audio context
    const silentHowl = new Howl({
      src: ['data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='],
      format: ['wav'],
      volume: 0,
    });
    silentHowl.play();
    silentHowl.unload();
    Howler.volume(masterVolume);
    audioUnlocked = true;
  } catch {}
}

if (typeof window !== 'undefined') {
  // Unlock on first interaction (click, touch, keypress)
  const unlock = () => unlockAudio();
  window.addEventListener('click', unlock, { once: true });
  window.addEventListener('touchstart', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

// Load settings from localStorage
function loadSettings() {
  if (typeof window === 'undefined') return;
  try {
    const stored = localStorage.getItem('vakilo:soundEnabled');
    if (stored !== null) soundEnabled = stored === 'true';
    const vol = localStorage.getItem('vakilo:soundVolume');
    if (vol !== null) {
      masterVolume = Math.max(0, Math.min(1, parseFloat(vol)));
    }
    // Always set Howler volume, even if no localStorage value
    Howler.volume(masterVolume);
    const cooldown = localStorage.getItem('vakilo:soundCooldown');
    if (cooldown !== null) cooldownMs = parseInt(cooldown, 10) || 50;
  } catch {}
}

function getHowl(name: string): Howl | null {
  if (typeof window === 'undefined') return null;
  const path = SOUND_FILES[name];
  if (!path) return null;
  if (!howlCache[name]) {
    try {
      howlCache[name] = new Howl({
        src: [path],
        preload: true,
        volume: masterVolume,
        // Don't error if file is missing — Howler handles gracefully
        onloaderror: () => {
          // Silently remove from cache if load fails
          delete howlCache[name];
        },
      });
    } catch {
      return null;
    }
  }
  return howlCache[name];
}

// ===== Public API =====

export function setSoundEnabled(enabled: boolean) {
  soundEnabled = enabled;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('vakilo:soundEnabled', String(enabled));
    } catch {}
  }
}

export function setSoundVolume(volume: number) {
  masterVolume = Math.max(0, Math.min(1, volume));
  Howler.volume(masterVolume);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('vakilo:soundVolume', String(masterVolume));
    } catch {}
  }
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function getSoundVolume(): number {
  return masterVolume;
}

// Play a sound by name. Returns the sound ID if played, or null.
export function play(name: string): number | null {
  if (['tap', 'select', 'navigate', 'open', 'close'].includes(name)) return null;
  if (!soundEnabled) return null;
  loadSettings();
  if (!soundEnabled) return null;

  // Cooldown check — prevent overlap
  const now = Date.now();
  const last = lastPlayed[name] || 0;
  if (now - last < cooldownMs) return null;
  lastPlayed[name] = now;

  const howl = getHowl(name);
  if (!howl) return null;

  try {
    return howl.play();
  } catch {
    return null;
  }
}

// Stop a specific sound
export function stop(name: string) {
  const howl = howlCache[name];
  if (howl) {
    try {
      howl.stop();
    } catch {}
  }
}

// Stop all sounds
export function stopAll() {
  Howler.stop();
}

// ===== Vibration engine =====

let vibrationEnabled = true;

function loadVibrationSetting() {
  if (typeof window === 'undefined') return;
  try {
    const stored = localStorage.getItem('vakilo:vibrationEnabled');
    if (stored !== null) vibrationEnabled = stored === 'true';
  } catch {}
}

export function setVibrationEnabled(enabled: boolean) {
  vibrationEnabled = enabled;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('vakilo:vibrationEnabled', String(enabled));
    } catch {}
  }
}

export function isVibrationEnabled(): boolean {
  return vibrationEnabled;
}

// Vibrate with a pattern (number or array of numbers)
export function vibrate(pattern: number | number[]) {
  loadVibrationSetting();
  if (!vibrationEnabled) return;
  if (typeof window === 'undefined') return;
  try {
    // Standard Vibration API (Android Chrome, Firefox)
    if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
    // iOS doesn't support navigator.vibrate — no fallback available in web
    // For native app wrapper (Capacitor/Cordova), plugins would be needed
  } catch {}
}

// ===== Combined feedback (sound + vibration) =====
// This is the main function components should call.

const DEFAULT_VIBRATIONS: Record<string, number | number[]> = {
  xp: 20,
  'level-up': [30, 50, 30, 50, 100],
  correct: 20,
  wrong: [50, 30, 50],
  'exam-complete': [50, 50, 100, 50, 200],
  achievement: [30, 30, 30, 100],
  'heart-loss': [80, 40, 80],
  streak: 50,
  coin: 15,
  tap: 10,
  combo: [20, 20, 20],
  purchase: [15, 30, 15],
  'streak-broken': [100, 50, 100, 50, 100],
  'boss-hit': 30,
  'boss-win': [50, 50, 50, 100, 200],
  'boss-lose': [100, 100, 100],
  'exam-start': 50,
  'exam-finish': [50, 50, 100, 50, 200],
  'timer-warn': 100,
  notification: [30, 30],
};

export function feedback(eventName: string, vibrationPattern?: number | number[]) {
  play(eventName);
  const v = vibrationPattern !== undefined ? vibrationPattern : DEFAULT_VIBRATIONS[eventName];
  if (v !== undefined) vibrate(v);
}

// ===== React hook for settings sync =====
import { useEffect, useRef } from 'react';

export function useSoundSettingsSync() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    // Load settings from localStorage first
    loadSettings();
    loadVibrationSetting();

    // Then sync with server (server is source of truth for first visit)
    fetch('/api/gamification/state')
      .then(r => r.json())
      .then(state => {
        if (state.soundEnabled !== undefined) {
          setSoundEnabled(state.soundEnabled);
        }
        if (state.vibrationEnabled !== undefined) {
          setVibrationEnabled(state.vibrationEnabled);
        }
      })
      .catch(() => {
        // Use localStorage defaults
      });
  }, []);
}

// ===== Legacy compatibility (for old components that use feedback/playSound directly) =====
export { play as playSound };

// ===== Gamification event dispatcher =====
// Call this when XP is gained or level up happens, so the GamificationProvider
// can show the LevelUpModal and play sounds.

export function dispatchGameEvent(type: string, data: any) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('vakilo:gamification', { detail: { type, data } }));
}

