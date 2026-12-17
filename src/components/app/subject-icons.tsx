'use client';

import { motion } from 'framer-motion';

/**
 * وکیلای - Custom 3D Subject Icons
 * Each icon is a unique SVG with depth, gradients, and subtle animation.
 * All subjects share the same blue+gold color family for brand cohesion.
 */

interface SubjectIconProps {
  subject: string; // 'civil-law', 'criminal-law', etc.
  size?: number;
  className?: string;
  animated?: boolean;
}

const SUBJECT_COLORS = {
  // All subjects use a cohesive blue+gold palette with subtle hue variations
  'civil-law':        { primary: '#E86747', secondary: '#C14E33', accent: '#E86747', hue: 255 },
  'criminal-law':     { primary: '#F68656', secondary: '#C14E33', accent: '#F08050', hue: 250 },
  'civil-procedure':  { primary: '#F68656', secondary: '#C14E33', accent: '#E86747', hue: 258 },
  'criminal-procedure': { primary: '#F68656', secondary: '#C14E33', accent: '#F08050', hue: 252 },
  'commercial-law':   { primary: '#F68656', secondary: '#C14E33', accent: '#E86747', hue: 254 },
  'constitutional-law': { primary: '#F68656', secondary: '#C14E33', accent: '#F08050', hue: 248 },
  'international-law': { primary: '#F68656', secondary: '#C14E33', accent: '#E86747', hue: 256 },
  'default':          { primary: '#E86747', secondary: '#C14E33', accent: '#E86747', hue: 255 },
};

export function SubjectIcon({ subject, size = 48, className = '', animated = true }: SubjectIconProps) {
  const colors = SUBJECT_COLORS[subject as keyof typeof SUBJECT_COLORS] || SUBJECT_COLORS.default;
  const gid = `subj-${subject}`;

  const MotionWrap = animated ? motion.div : 'div';
  const animationProps = animated ? {
    animate: { y: [0, -3, 0] },
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' as const },
  } : {};

  return (
    <MotionWrap
      className={`inline-block ${className}`}
      style={{ width: size, height: size }}
      {...animationProps}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" style={{ filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.25))' }}>
        <defs>
          <linearGradient id={`${gid}-body`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colors.primary} />
            <stop offset="100%" stopColor={colors.secondary} />
          </linearGradient>
          <linearGradient id={`${gid}-accent`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={colors.accent} />
            <stop offset="100%" stopColor="#C14E33" />
          </linearGradient>
          <radialGradient id={`${gid}-glow`} cx="50%" cy="30%" r="50%">
            <stop offset="0%" stopColor={colors.primary} stopOpacity="0.4" />
            <stop offset="100%" stopColor={colors.primary} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Background glow */}
        <circle cx="32" cy="32" r="30" fill={`url(#${gid}-glow)`} />

        {renderSubjectSvg(subject, gid)}
      </svg>
    </MotionWrap>
  );
}

function renderSubjectSvg(subject: string, gid: string) {
  const bodyGrad = `url(#${gid}-body)`;
  const accentGrad = `url(#${gid}-accent)`;

  switch (subject) {
    case 'civil-law':
      // Scale of justice - ترازو
      return (
        <g>
          {/* Base */}
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          <rect x="30" y="38" width="4" height="16" fill={bodyGrad} rx="1" />
          {/* Crossbar */}
          <rect x="14" y="20" width="36" height="3" fill={accentGrad} rx="1.5" />
          <circle cx="32" cy="21" r="3" fill={accentGrad} />
          <rect x="30.5" y="14" width="3" height="8" fill={bodyGrad} rx="1" />
          {/* Left pan */}
          <line x1="18" y1="22" x2="14" y2="32" stroke={bodyGrad} strokeWidth="1" />
          <line x1="18" y1="22" x2="22" y2="32" stroke={bodyGrad} strokeWidth="1" />
          <path d="M 12 32 Q 18 38 24 32 L 22 32 L 14 32 Z" fill={bodyGrad} />
          {/* Right pan */}
          <line x1="46" y1="22" x2="42" y2="32" stroke={bodyGrad} strokeWidth="1" />
          <line x1="46" y1="22" x2="50" y2="32" stroke={bodyGrad} strokeWidth="1" />
          <path d="M 40 32 Q 46 38 52 32 L 50 32 L 42 32 Z" fill={bodyGrad} />
          {/* Highlight */}
          <ellipse cx="28" cy="19" rx="3" ry="0.8" fill="white" opacity="0.3" />
        </g>
      );

    case 'criminal-law':
      // Gavel - چکش دادگاه
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Handle */}
          <rect x="30" y="30" width="4" height="22" fill={bodyGrad} rx="1" transform="rotate(-25 32 41)" />
          {/* Head */}
          <rect x="20" y="14" width="24" height="12" fill={accentGrad} rx="2" transform="rotate(-25 32 20)" />
          <rect x="22" y="16" width="20" height="3" fill="white" opacity="0.2" transform="rotate(-25 32 20)" />
          {/* Bands */}
          <rect x="20" y="14" width="3" height="12" fill={bodyGrad} opacity="0.7" transform="rotate(-25 32 20)" />
          <rect x="41" y="14" width="3" height="12" fill={bodyGrad} opacity="0.7" transform="rotate(-25 32 20)" />
        </g>
      );

    case 'civil-procedure':
      // Scroll - طومار
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Scroll body */}
          <rect x="14" y="20" width="36" height="24" fill={bodyGrad} rx="2" />
          {/* Lines */}
          <line x1="20" y1="26" x2="44" y2="26" stroke="white" strokeWidth="1" opacity="0.4" />
          <line x1="20" y1="30" x2="44" y2="30" stroke="white" strokeWidth="1" opacity="0.4" />
          <line x1="20" y1="34" x2="40" y2="34" stroke="white" strokeWidth="1" opacity="0.4" />
          <line x1="20" y1="38" x2="44" y2="38" stroke="white" strokeWidth="1" opacity="0.4" />
          {/* Ends */}
          <ellipse cx="14" cy="32" rx="3" ry="12" fill={accentGrad} />
          <ellipse cx="50" cy="32" rx="3" ry="12" fill={accentGrad} />
          <ellipse cx="14" cy="32" rx="1.5" ry="6" fill={bodyGrad} opacity="0.5" />
          <ellipse cx="50" cy="32" rx="1.5" ry="6" fill={bodyGrad} opacity="0.5" />
          {/* Highlight */}
          <rect x="14" y="20" width="36" height="2" fill="white" opacity="0.2" rx="1" />
        </g>
      );

    case 'criminal-procedure':
      // Shield with gavel - سپر
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Shield */}
          <path d="M 32 12 L 50 18 L 50 32 Q 50 44 32 52 Q 14 44 14 32 L 14 18 Z" fill={bodyGrad} />
          <path d="M 32 12 L 50 18 L 50 32 Q 50 44 32 52 Q 14 44 14 32 L 14 18 Z" fill="none" stroke={accentGrad} strokeWidth="1.5" />
          {/* Inner star */}
          <path d="M 32 22 L 34 28 L 40 28 L 35 32 L 37 38 L 32 34 L 27 38 L 29 32 L 24 28 L 30 28 Z" fill={accentGrad} />
          {/* Highlight */}
          <path d="M 32 12 L 50 18 L 50 24 L 32 18 Z" fill="white" opacity="0.2" />
        </g>
      );

    case 'commercial-law':
      // Briefcase - چمدان تجاری
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Handle */}
          <path d="M 26 18 Q 26 14 32 14 Q 38 14 38 18 L 38 22 L 34 22 L 34 18 Q 34 17 32 17 Q 30 17 30 18 L 30 22 L 26 22 Z" fill={accentGrad} />
          {/* Body */}
          <rect x="14" y="22" width="36" height="26" fill={bodyGrad} rx="3" />
          {/* Lid division */}
          <line x1="14" y1="32" x2="50" y2="32" stroke={accentGrad} strokeWidth="1.5" />
          {/* Locks */}
          <rect x="22" y="30" width="3" height="4" fill={accentGrad} rx="0.5" />
          <rect x="39" y="30" width="3" height="4" fill={accentGrad} rx="0.5" />
          {/* Highlight */}
          <rect x="14" y="22" width="36" height="3" fill="white" opacity="0.2" rx="2" />
        </g>
      );

    case 'constitutional-law':
      // Landmark/columns - ساختمان مجلس
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Pediment (triangle roof) */}
          <path d="M 16 24 L 32 14 L 48 24 Z" fill={accentGrad} />
          <path d="M 16 24 L 48 24 L 48 26 L 16 26 Z" fill={bodyGrad} />
          {/* Columns */}
          <rect x="18" y="28" width="4" height="20" fill={bodyGrad} rx="0.5" />
          <rect x="26" y="28" width="4" height="20" fill={bodyGrad} rx="0.5" />
          <rect x="34" y="28" width="4" height="20" fill={bodyGrad} rx="0.5" />
          <rect x="42" y="28" width="4" height="20" fill={bodyGrad} rx="0.5" />
          {/* Base */}
          <rect x="14" y="48" width="36" height="4" fill={accentGrad} rx="0.5" />
          {/* Highlights */}
          <rect x="18" y="28" width="1" height="20" fill="white" opacity="0.3" />
          <rect x="26" y="28" width="1" height="20" fill="white" opacity="0.3" />
          <rect x="34" y="28" width="1" height="20" fill="white" opacity="0.3" />
          <rect x="42" y="28" width="1" height="20" fill="white" opacity="0.3" />
        </g>
      );

    case 'international-law':
      // Globe - کره زمین
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Globe */}
          <circle cx="32" cy="30" r="18" fill={bodyGrad} />
          {/* Meridians */}
          <ellipse cx="32" cy="30" rx="18" ry="8" fill="none" stroke={accentGrad} strokeWidth="0.8" opacity="0.5" />
          <ellipse cx="32" cy="30" rx="18" ry="14" fill="none" stroke={accentGrad} strokeWidth="0.8" opacity="0.4" />
          <ellipse cx="32" cy="30" rx="8" ry="18" fill="none" stroke={accentGrad} strokeWidth="0.8" opacity="0.5" />
          <ellipse cx="32" cy="30" rx="14" ry="18" fill="none" stroke={accentGrad} strokeWidth="0.8" opacity="0.4" />
          <line x1="14" y1="30" x2="50" y2="30" stroke={accentGrad} strokeWidth="0.8" opacity="0.5" />
          <line x1="16" y1="24" x2="48" y2="24" stroke={accentGrad} strokeWidth="0.6" opacity="0.3" />
          <line x1="16" y1="36" x2="48" y2="36" stroke={accentGrad} strokeWidth="0.6" opacity="0.3" />
          {/* Highlight */}
          <ellipse cx="26" cy="24" rx="5" ry="3" fill="white" opacity="0.2" />
        </g>
      );

    default:
      // Book - کتاب
      return (
        <g>
          <ellipse cx="32" cy="54" rx="10" ry="3" fill={bodyGrad} opacity="0.6" />
          {/* Book cover */}
          <rect x="14" y="18" width="36" height="28" fill={bodyGrad} rx="2" />
          {/* Pages */}
          <rect x="16" y="20" width="32" height="24" fill="white" opacity="0.1" rx="1" />
          {/* Bookmark */}
          <rect x="40" y="18" width="4" height="14" fill={accentGrad} />
          <path d="M 40 32 L 42 28 L 44 32 Z" fill={accentGrad} />
          {/* Lines */}
          <line x1="20" y1="26" x2="36" y2="26" stroke={accentGrad} strokeWidth="0.8" opacity="0.6" />
          <line x1="20" y1="30" x2="36" y2="30" stroke={accentGrad} strokeWidth="0.8" opacity="0.6" />
          <line x1="20" y1="34" x2="32" y2="34" stroke={accentGrad} strokeWidth="0.8" opacity="0.6" />
          {/* Highlight */}
          <rect x="14" y="18" width="36" height="2" fill="white" opacity="0.25" rx="1" />
        </g>
      );
  }
}

/**
 * Owl head logo - just the head, 3D style
 */
export function OwlHeadLogo({ size = 48, mood = 'idle', className = '' }: { size?: number; mood?: string; className?: string }) {
  return (
    <motion.div
      className={`inline-block ${className}`}
      style={{ width: size, height: size }}
      animate={{ y: [0, -3, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      whileHover={{ scale: 1.08 }}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full" style={{ filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.3))' }}>
        <defs>
          <radialGradient id="owlHead-grad" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E86747" />
            <stop offset="60%" stopColor="#E86747" />
            <stop offset="100%" stopColor="#C14E33" />
          </radialGradient>
          <radialGradient id="owlHead-face" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F4F4F5" />
            <stop offset="100%" stopColor="#D4D4D8" />
          </radialGradient>
          <linearGradient id="owlHead-beak" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F68656" />
            <stop offset="100%" stopColor="#C14E33" />
          </linearGradient>
        </defs>

        {/* Ear tufts */}
        <path d="M 22 22 Q 18 8 28 14 Q 30 18 28 26 Z" fill="url(#owlHead-grad)" />
        <path d="M 78 22 Q 82 8 72 14 Q 70 18 72 26 Z" fill="url(#owlHead-grad)" />

        {/* Head circle - main */}
        <circle cx="50" cy="50" r="38" fill="url(#owlHead-grad)" />

        {/* Face disk - lighter area */}
        <ellipse cx="50" cy="54" rx="30" ry="32" fill="url(#owlHead-face)" opacity="0.95" />

        {/* Left eye */}
        <circle cx="37" cy="46" r="12" fill="#141416" />
        <circle cx="37" cy="46" r="9" fill="url(#owlHead-grad)" opacity="0.3" />
        <circle cx="37" cy="46" r="7" fill="#141416" />
        <circle cx="39" cy="44" r="2.5" fill="white" />
        <circle cx="35" cy="48" r="1" fill="white" opacity="0.6" />

        {/* Right eye */}
        <circle cx="63" cy="46" r="12" fill="#141416" />
        <circle cx="63" cy="46" r="9" fill="url(#owlHead-grad)" opacity="0.3" />
        <circle cx="63" cy="46" r="7" fill="#141416" />
        <circle cx="65" cy="44" r="2.5" fill="white" />
        <circle cx="61" cy="48" r="1" fill="white" opacity="0.6" />

        {/* Beak */}
        <path d="M 50 54 L 44 62 Q 50 66 56 62 Z" fill="url(#owlHead-beak)" />

        {/* Cheek tufts */}
        <path d="M 24 56 Q 22 60 26 64 Q 30 62 28 58 Z" fill="url(#owlHead-grad)" opacity="0.6" />
        <path d="M 76 56 Q 78 60 74 64 Q 70 62 72 58 Z" fill="url(#owlHead-grad)" opacity="0.6" />

        {/* Top highlight */}
        <ellipse cx="40" cy="30" rx="12" ry="6" fill="white" opacity="0.25" />
      </svg>
    </motion.div>
  );
}
