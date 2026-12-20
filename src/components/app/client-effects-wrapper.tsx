'use client';

import { CardMotion } from '@/components/app/card-motion';
import { AnimationEffectsProvider } from '@/components/app/animation-effects';

// Client wrapper for AnimationEffectsProvider — used in layout.tsx
export function ClientEffectsWrapper({ children }: { children: React.ReactNode }) {
  return <AnimationEffectsProvider><CardMotion />{children}</AnimationEffectsProvider>;
}
