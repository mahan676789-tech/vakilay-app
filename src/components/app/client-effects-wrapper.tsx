'use client';

import { CardMotion } from '@/components/app/card-motion';
import { AnimationEffectsProvider } from '@/components/app/animation-effects';
import { useEffect } from 'react';
import { initResumeOwner } from '@/lib/session-owner';

// Client wrapper for AnimationEffectsProvider — used in layout.tsx
export function ClientEffectsWrapper({ children }: { children: React.ReactNode }) {
  useEffect(() => { void initResumeOwner(); }, []);
  return <AnimationEffectsProvider><CardMotion />{children}</AnimationEffectsProvider>;
}
