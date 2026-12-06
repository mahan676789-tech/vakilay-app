'use client';

import { ScaleMascot } from './scale-mascot';

export type LogoMood = 'idle' | 'happy' | 'wave' | 'celebrate';

interface LiveLogoProps {
  mood?: LogoMood;
  size?: number;
  className?: string;
  onClick?: () => void;
}

/**
 * LiveLogo — now renders the Scale of Justice mascot (replaces owl).
 * The `mood` prop is kept for API compatibility but the scale always
 * renders the same elegant shape.
 */
export function LiveLogo({ mood = 'idle', size = 80, className = '', onClick }: LiveLogoProps) {
  return <ScaleMascot size={size} className={className} animate onClick={onClick} />;
}
