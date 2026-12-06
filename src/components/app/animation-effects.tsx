'use client';

import { useEffect, useState, useRef, createContext, useContext } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { feedback, play } from '@/lib/sound';
import { ArrowUp, Trophy, PartyPopper } from 'lucide-react';

// ===== Floating XP numbers =====
// Shows "+10 XP" floating up from where an event occurred
interface FloatingNumber {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
}

let floatingIdCounter = 0;
const floatingListeners: Array<(n: FloatingNumber) => void> = [];

export function showFloatingNumber(x: number, y: number, text: string, color: string = '#B7A6F6') {
  const number: FloatingNumber = {
    id: floatingIdCounter++,
    x, y, text, color,
  };
  floatingListeners.forEach(l => l(number));
}

export function FloatingNumbersLayer() {
  const [numbers, setNumbers] = useState<FloatingNumber[]>([]);

  useEffect(() => {
    const listener = (n: FloatingNumber) => {
      setNumbers(prev => [...prev, n]);
      setTimeout(() => {
        setNumbers(prev => prev.filter(x => x.id !== n.id));
      }, 1500);
    };
    floatingListeners.push(listener);
    return () => {
      const idx = floatingListeners.indexOf(listener);
      if (idx > -1) floatingListeners.splice(idx, 1);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[150]">
      <AnimatePresence>
        {numbers.map(n => (
          <motion.div
            key={n.id}
            initial={{ x: n.x, y: n.y, opacity: 1, scale: 0.5 }}
            animate={{ y: n.y - 60, opacity: 0, scale: 1.2 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              color: n.color,
              fontWeight: 700,
              fontSize: 18,
              textShadow: '0 2px 8px rgba(0,0,0,0.5)',
              whiteSpace: 'nowrap',
            }}
          >
            {n.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// ===== Confetti effect =====
export function fireConfetti(options?: {
  originX?: number;
  originY?: number;
  count?: number;
  spread?: number;
  colors?: string[];
}) {
  const confettiEnabled = typeof window !== 'undefined' && localStorage.getItem('vakilo:reducedMotion') !== 'true';
  if (!confettiEnabled) return;

  const count = options?.count || 50;
  const spread = options?.spread || 70;
  const colors = options?.colors || ['#B7A6F6', '#DACEFC', '#6C56C9', '#9C8BF0', '#DACEFC'];

  confetti({
    particleCount: count,
    spread: spread,
    origin: {
      x: options?.originX ?? 0.5,
      y: options?.originY ?? 0.5,
    },
    colors,
    disableForReducedMotion: true,
  });
}

// Fire confetti from a specific element's position
export function fireConfettiFromElement(el: HTMLElement, options?: { count?: number; colors?: string[] }) {
  const rect = el.getBoundingClientRect();
  const x = (rect.left + rect.right) / 2 / window.innerWidth;
  const y = (rect.top + rect.bottom) / 2 / window.innerHeight;
  fireConfetti({ originX: x, originY: y, ...options });
}

// ===== Ripple effect on button taps =====
interface Ripple {
  id: number;
  x: number;
  y: number;
  size: number;
}

let rippleIdCounter = 0;
const rippleListeners: Array<(r: Ripple) => void> = [];

export function showRipple(x: number, y: number, size: number = 100) {
  const ripple: Ripple = { id: rippleIdCounter++, x, y, size };
  rippleListeners.forEach(l => l(ripple));
}

export function RippleLayer() {
  const [ripples, setRipples] = useState<Ripple[]>([]);

  useEffect(() => {
    const listener = (r: Ripple) => {
      setRipples(prev => [...prev, r]);
      setTimeout(() => {
        setRipples(prev => prev.filter(x => x.id !== r.id));
      }, 600);
    };
    rippleListeners.push(listener);
    return () => {
      const idx = rippleListeners.indexOf(listener);
      if (idx > -1) rippleListeners.splice(idx, 1);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[140]">
      <AnimatePresence>
        {ripples.map(r => (
          <motion.div
            key={r.id}
            initial={{ scale: 0, opacity: 0.5 }}
            animate={{ scale: 1, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              left: r.x - r.size / 2,
              top: r.y - r.size / 2,
              width: r.size,
              height: r.size,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(183,166,246,0.3) 0%, transparent 70%)',
            }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}

// ===== Cinematic modal (for big events: level-up, boss-win) =====
interface CinematicEvent {
  id: number;
  type: 'level-up' | 'boss-win' | 'new-record';
  videoPath?: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
}

let cinematicIdCounter = 0;
const cinematicListeners: Array<(e: CinematicEvent) => void> = [];

export function showCinematicEvent(type: CinematicEvent['type'], title: string, options?: { subtitle?: string; videoPath?: string }) {
  const event: CinematicEvent = {
    id: cinematicIdCounter++,
    type,
    title,
    subtitle: options?.subtitle,
    videoPath: options?.videoPath,
    onClose: () => {}, // will be set by the component
  };
  cinematicListeners.forEach(l => l(event));
}

export function CinematicModalLayer() {
  const [events, setEvents] = useState<CinematicEvent[]>([]);

  useEffect(() => {
    const listener = (e: CinematicEvent) => {
      setEvents(prev => [...prev, e]);
      // Play appropriate sound
      if (e.type === 'level-up') feedback('level-up', [30, 50, 30, 50, 100]);
      else if (e.type === 'boss-win') feedback('boss-win', [50, 50, 50, 100, 200]);
      else feedback('achievement', [30, 30, 30, 100]);
    };
    cinematicListeners.push(listener);
    return () => {
      const idx = cinematicListeners.indexOf(listener);
      if (idx > -1) cinematicListeners.splice(idx, 1);
    };
  }, []);

  const handleClose = (id: number) => {
    setEvents(prev => prev.filter(e => e.id !== id));
  };

  return (
    <div className="fixed inset-0 pointer-events-none z-[180]">
      <AnimatePresence>
        {events.map(event => (
          <CinematicModal key={event.id} event={event} onClose={() => handleClose(event.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function CinematicModal({ event, onClose }: { event: CinematicEvent; onClose: () => void }) {
  const [videoError, setVideoError] = useState(false);
  const [showContent, setShowContent] = useState(false);

  useEffect(() => {
    // Show content after a brief delay (or after video ends)
    const timer = setTimeout(() => setShowContent(true), event.videoPath && !videoError ? 2000 : 300);
    // Auto-close after 5 seconds
    const autoTimer = setTimeout(() => {
      onClose();
    }, 6000);
    return () => { clearTimeout(timer); clearTimeout(autoTimer); };
  }, [event, videoError, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="fixed inset-0 flex items-center justify-center bg-black/80 backdrop-blur-md pointer-events-auto"
      onClick={onClose}
    >
      {/* Video background */}
      {event.videoPath && !videoError && (
        <video
          className="absolute inset-0 w-full h-full object-cover"
          autoPlay
          muted
          playsInline
          onError={() => setVideoError(true)}
          onEnded={() => setShowContent(true)}
        >
          <source src={event.videoPath} type="video/mp4" />
        </video>
      )}

      {/* Content overlay */}
      <AnimatePresence>
        {showContent && (
          <motion.div
            initial={{ scale: 0.5, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 200, damping: 18 }}
            className="relative z-10 text-center px-8"
          >
            {/* Glow */}
            <div className="absolute inset-0 blur-3xl opacity-50" style={{ background: 'radial-gradient(circle, rgba(183,166,246,0.4) 0%, transparent 60%)' }} />

            {/* Icon */}
            <motion.div
              initial={{ rotate: -180, scale: 0 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
              className="relative w-24 h-24 mx-auto mb-4"
            >
              <div className="w-full h-full rounded-full bg-gradient-to-br from-[var(--gold)] to-[var(--gold-dark)] flex items-center justify-center shadow-2xl">
                <span className="text-5xl">
                  {event.type === 'level-up' ? <ArrowUp className="w-5 h-5" /> : event.type === 'boss-win' ? <Trophy className="w-5 h-5" /> : <PartyPopper className="w-5 h-5" />}
                </span>
              </div>
            </motion.div>

            {/* Title */}
            <motion.h2
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="text-3xl font-bold gold-shine mb-2"
            >
              {event.title}
            </motion.h2>

            {/* Subtitle */}
            {event.subtitle && (
              <motion.p
                initial={{ y: 10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="text-[var(--gold-light)] text-sm"
              >
                {event.subtitle}
              </motion.p>
            )}

            {/* Close button */}
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              onClick={onClose}
              className="mt-6 px-6 py-2 rounded-xl bg-[var(--gold)] text-[var(--navy)] font-bold btn-press"
            >
              ادامه
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Skip button */}
      <button
        className="absolute top-4 left-4 px-3 py-1.5 rounded-lg bg-white/10 backdrop-blur-sm text-white/70 text-xs hover:bg-white/20 transition-colors"
        onClick={onClose}
      >
        رد کردن ←
      </button>
    </motion.div>
  );
}

// ===== Stagger animation helper =====
export function staggerDelay(index: number, base: number = 0.05) {
  return index * base;
}

// ===== Global Animation Effects Provider =====
// Wraps the app to provide floating numbers, ripples, and cinematic modals
export function AnimationEffectsProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <FloatingNumbersLayer />
      <RippleLayer />
      <CinematicModalLayer />
    </>
  );
}
