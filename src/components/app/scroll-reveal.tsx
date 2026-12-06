'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type RevealType = 'up' | 'left' | 'right' | 'scale' | 'fade';

interface ScrollRevealProps {
  children: ReactNode;
  type?: RevealType;
  delay?: number; // in ms
  className?: string;
  threshold?: number;
  once?: boolean;
}

const TYPE_CLASS: Record<RevealType, string> = {
  up: 'reveal',
  left: 'reveal reveal-left',
  right: 'reveal reveal-right',
  scale: 'reveal reveal-scale',
  fade: 'reveal reveal-fade',
};

export function ScrollReveal({
  children,
  type = 'up',
  delay = 0,
  className,
  threshold = 0.1,
  once = true,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setRevealed(true);
            if (once) observer.unobserve(el);
          } else if (!once) {
            setRevealed(false);
          }
        }
      },
      { threshold, rootMargin: '0px 0px -50px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, once]);

  const delayClass = delay > 0 ? `reveal-delay-${Math.min(5, Math.ceil(delay / 100))}` : '';

  return (
    <div
      ref={ref}
      className={cn(TYPE_CLASS[type], delayClass, revealed && 'revealed', 'tilt-in', className)}
      style={{ ...(delay > 0 ? { animationDelay: `${delay}ms` } : {}), transformStyle: 'preserve-3d' }}
    >
      {children}
    </div>
  );
}
