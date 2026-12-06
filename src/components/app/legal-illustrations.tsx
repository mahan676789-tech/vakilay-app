'use client';

import { cn } from '@/lib/utils';

interface IllustrationProps {
  className?: string;
  size?: number;
}

// ترازوی عدالت
export function ScaleOfJustice({ className, size = 120 }: IllustrationProps) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={cn('opacity-90', className)} fill="none">
      <defs>
        <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.85 0.12 75)" />
          <stop offset="100%" stopColor="oklch(0.65 0.15 75)" />
        </linearGradient>
      </defs>
      {/* Base */}
      <rect x="85" y="165" width="30" height="8" rx="2" fill="url(#goldGrad)" />
      <rect x="75" y="160" width="50" height="6" rx="2" fill="url(#goldGrad)" />
      {/* Column */}
      <rect x="97" y="40" width="6" height="125" rx="2" fill="url(#goldGrad)" />
      {/* Top circle */}
      <circle cx="100" cy="35" r="8" fill="url(#goldGrad)" />
      {/* Beam */}
      <rect x="35" y="45" width="130" height="5" rx="2" fill="url(#goldGrad)" />
      {/* Left hangers — دو نخ V شکل از نوک بازو تا دو لبهٔ کاسه */}
      <line x1="40" y1="50" x2="27" y2="74" stroke="url(#goldGrad)" strokeWidth="2" strokeLinecap="round" />
      <line x1="40" y1="50" x2="53" y2="74" stroke="url(#goldGrad)" strokeWidth="2" strokeLinecap="round" />
      {/* Left pan — توپر */}
      <path d="M 25 75 Q 40 96 55 75 Z" fill="url(#goldGrad)" stroke="url(#goldGrad)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M 23 75 L 57 75" stroke="url(#goldGrad)" strokeWidth="3" strokeLinecap="round" />
      {/* Right hangers — دو نخ V شکل */}
      <line x1="160" y1="50" x2="147" y2="74" stroke="url(#goldGrad)" strokeWidth="2" strokeLinecap="round" />
      <line x1="160" y1="50" x2="173" y2="74" stroke="url(#goldGrad)" strokeWidth="2" strokeLinecap="round" />
      {/* Right pan — توپر */}
      <path d="M 145 75 Q 160 96 175 75 Z" fill="url(#goldGrad)" stroke="url(#goldGrad)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M 143 75 L 177 75" stroke="url(#goldGrad)" strokeWidth="3" strokeLinecap="round" />
      {/* Decorative dots */}
      <circle cx="100" cy="100" r="2" fill="url(#goldGrad)" opacity="0.5" />
      <circle cx="100" cy="120" r="2" fill="url(#goldGrad)" opacity="0.3" />
      <circle cx="100" cy="140" r="2" fill="url(#goldGrad)" opacity="0.2" />
    </svg>
  );
}

// چکش قاضی
export function GavelIllustration({ className, size = 120 }: IllustrationProps) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={cn('opacity-90', className)} fill="none">
      <defs>
        <linearGradient id="gavelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.85 0.12 75)" />
          <stop offset="100%" stopColor="oklch(0.65 0.15 75)" />
        </linearGradient>
      </defs>
      {/* Gavel head */}
      <rect x="55" y="50" width="70" height="35" rx="6" fill="url(#gavelGrad)" transform="rotate(-30 90 67)" />
      <rect x="60" y="55" width="60" height="25" rx="4" fill="oklch(0.75 0.10 75)" transform="rotate(-30 90 67)" opacity="0.6" />
      {/* Handle */}
      <rect x="80" y="75" width="10" height="80" rx="4" fill="url(#gavelGrad)" transform="rotate(-30 85 115)" />
      {/* Sound block */}
      <rect x="100" y="140" width="50" height="12" rx="3" fill="url(#gavelGrad)" />
      <rect x="95" y="150" width="60" height="5" rx="2" fill="url(#gavelGrad)" opacity="0.7" />
      {/* Decorative sparkles */}
      <circle cx="50" cy="40" r="3" fill="url(#gavelGrad)" opacity="0.4" />
      <circle cx="150" cy="50" r="2" fill="url(#gavelGrad)" opacity="0.3" />
      <circle cx="40" cy="100" r="2" fill="url(#gavelGrad)" opacity="0.3" />
    </svg>
  );
}

// کتاب قانون
export function LawBookIllustration({ className, size = 120 }: IllustrationProps) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={cn('opacity-90', className)} fill="none">
      <defs>
        <linearGradient id="bookGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.22 0.03 255)" />
          <stop offset="100%" stopColor="oklch(0.30 0.03 255)" />
        </linearGradient>
        <linearGradient id="bookGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.85 0.12 75)" />
          <stop offset="100%" stopColor="oklch(0.65 0.15 75)" />
        </linearGradient>
      </defs>
      {/* Book cover */}
      <rect x="40" y="50" width="120" height="110" rx="6" fill="url(#bookGrad)" />
      {/* Spine */}
      <rect x="40" y="50" width="12" height="110" rx="3" fill="oklch(0.18 0.02 255)" />
      {/* Gold border */}
      <rect x="55" y="58" width="100" height="94" rx="3" stroke="url(#bookGold)" strokeWidth="2" fill="none" />
      {/* Decorative emblem */}
      <circle cx="105" cy="100" r="20" stroke="url(#bookGold)" strokeWidth="2" fill="none" />
      <path d="M 95 100 L 115 100 M 105 90 L 105 110" stroke="url(#bookGold)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="105" cy="100" r="4" fill="url(#bookGold)" opacity="0.7" />
      {/* Title text lines */}
      <rect x="65" y="130" width="80" height="3" rx="1" fill="url(#bookGold)" opacity="0.5" />
      <rect x="75" y="138" width="60" height="2" rx="1" fill="url(#bookGold)" opacity="0.3" />
      {/* Bookmark */}
      <rect x="130" y="50" width="8" height="30" fill="oklch(0.65 0.15 75)" />
      <path d="M 130 80 L 134 75 L 138 80" fill="oklch(0.65 0.15 75)" />
      {/* Pages */}
      <rect x="52" y="55" width="3" height="100" fill="oklch(0.95 0.005 80)" opacity="0.5" />
    </svg>
  );
}

// دادگستری (ستون)
export function CourthouseIllustration({ className, size = 120 }: IllustrationProps) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={cn('opacity-80', className)} fill="none">
      <defs>
        <linearGradient id="courtGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.22 0.03 255)" />
          <stop offset="100%" stopColor="oklch(0.30 0.03 255)" />
        </linearGradient>
        <linearGradient id="courtGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.85 0.12 75)" />
          <stop offset="100%" stopColor="oklch(0.65 0.15 75)" />
        </linearGradient>
      </defs>
      {/* Steps */}
      <rect x="20" y="160" width="160" height="8" rx="2" fill="url(#courtGrad)" opacity="0.7" />
      <rect x="25" y="152" width="150" height="8" rx="2" fill="url(#courtGrad)" opacity="0.8" />
      <rect x="30" y="144" width="140" height="8" rx="2" fill="url(#courtGrad)" />
      {/* Columns */}
      <rect x="40" y="80" width="10" height="64" rx="2" fill="url(#courtGrad)" />
      <rect x="65" y="80" width="10" height="64" rx="2" fill="url(#courtGrad)" />
      <rect x="90" y="80" width="10" height="64" rx="2" fill="url(#courtGrad)" />
      <rect x="115" y="80" width="10" height="64" rx="2" fill="url(#courtGrad)" />
      <rect x="140" y="80" width="10" height="64" rx="2" fill="url(#courtGrad)" />
      {/* Architrave */}
      <rect x="30" y="72" width="130" height="10" rx="2" fill="url(#courtGrad)" />
      {/* Pediment (triangle) */}
      <path d="M 30 72 L 95 40 L 160 72 Z" fill="url(#courtGrad)" />
      {/* Gold emblem on pediment */}
      <circle cx="95" cy="58" r="10" fill="none" stroke="url(#courtGold)" strokeWidth="2" />
      <path d="M 88 58 L 102 58 M 95 51 L 95 65" stroke="url(#courtGold)" strokeWidth="1.5" strokeLinecap="round" />
      {/* Decorative line */}
      <rect x="35" y="74" width="120" height="2" fill="url(#courtGold)" opacity="0.4" />
    </svg>
  );
}

// قلم حقوقی
export function FeatherPenIllustration({ className, size = 80 }: IllustrationProps) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} className={cn('opacity-80', className)} fill="none">
      <defs>
        <linearGradient id="featherGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.85 0.12 75)" />
          <stop offset="100%" stopColor="oklch(0.65 0.15 75)" />
        </linearGradient>
      </defs>
      {/* Feather body */}
      <path d="M 30 90 Q 50 70 70 50 Q 85 35 95 25 Q 100 20 105 15" stroke="url(#featherGrad)" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Feather barbs */}
      <path d="M 40 85 L 50 75" stroke="url(#featherGrad)" strokeWidth="1.5" opacity="0.6" />
      <path d="M 50 75 L 60 65" stroke="url(#featherGrad)" strokeWidth="1.5" opacity="0.6" />
      <path d="M 60 65 L 70 55" stroke="url(#featherGrad)" strokeWidth="1.5" opacity="0.6" />
      <path d="M 70 55 L 80 45" stroke="url(#featherGrad)" strokeWidth="1.5" opacity="0.6" />
      <path d="M 35 85 L 45 78" stroke="url(#featherGrad)" strokeWidth="1" opacity="0.4" />
      <path d="M 45 72 L 55 62" stroke="url(#featherGrad)" strokeWidth="1" opacity="0.4" />
      <path d="M 55 62 L 65 52" stroke="url(#featherGrad)" strokeWidth="1" opacity="0.4" />
      {/* Ink drop */}
      <circle cx="30" cy="95" r="4" fill="url(#featherGrad)" opacity="0.5" />
    </svg>
  );
}

// Abstract decorative pattern for backgrounds
export function LegalPatternDecoration({ className }: { className?: string }) {
  return (
    <svg className={cn('absolute pointer-events-none opacity-[0.03]', className)} viewBox="0 0 400 400" fill="none">
      <defs>
        <pattern id="legalGrid" x="0" y="0" width="80" height="80" patternUnits="userSpaceOnUse">
          {/* Scales icon */}
          <path d="M 30 20 L 30 50 M 20 30 L 40 30 M 15 40 Q 30 55 45 40 M 17 41 L 43 41" stroke="currentColor" strokeWidth="1" fill="none" />
          {/* Gavel icon */}
          <rect x="55" y="15" width="12" height="6" rx="1" fill="currentColor" transform="rotate(-30 61 18)" />
          <rect x="58" y="18" width="3" height="20" rx="1" fill="currentColor" transform="rotate(-30 59 28)" />
          {/* Book icon */}
          <rect x="15" y="60" width="20" height="15" rx="1" stroke="currentColor" strokeWidth="1" fill="none" />
          <rect x="17" y="62" width="16" height="2" fill="currentColor" opacity="0.5" />
        </pattern>
      </defs>
      <rect width="400" height="400" fill="url(#legalGrid)" />
    </svg>
  );
}
