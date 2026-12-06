'use client';

import { ReactLenis, useLenis } from 'lenis/react';
import { useEffect } from 'react';
import type Lenis from 'lenis';

declare global {
  interface Window {
    __lenis?: Lenis | null;
  }
}

// پل: نمونهٔ Lenis را روی window می‌گذارد تا استورها (nav.ts) بدون context ری‌اکت
// هم بتوانند اسکرول نرم Lenis را برای جابه‌جایی ویوها صدا بزنند.
function LenisBridge() {
  const lenis = useLenis();
  useEffect(() => {
    window.__lenis = lenis ?? null;
    return () => {
      window.__lenis = null;
    };
  }, [lenis]);
  return null;
}

export function SmoothScrollInner({ children }: { children: React.ReactNode }) {
  return (
    <ReactLenis
      root
      options={{
        duration: 1.05, // گلیـد محسوس اما نه کند — حس مشترک شوکیس lenis.dev
        smoothWheel: true, // فقط چرخ موس نرم می‌شود
        syncTouch: false, // لمس هرگز دست‌کاری نمی‌شود (پرفورمنس)
        wheelMultiplier: 1,
        touchMultiplier: 1.5,
        autoRaf: true, // یک حلقهٔ rAF سبک فقط در همین حالت؛ موبایل هیچ حلقه‌ای ندارد
        prevent: (node) =>
          // پاپ‌اور/دراپ‌داون/دیالوگ‌های Radix (پورتال به body) native بمانند
          !!node.closest(
            '[role="listbox"], [role="menu"], [role="dialog"], [cmdk-root], [cmdk-list]',
          ),
      }}
    >
      <LenisBridge />
      {children}
    </ReactLenis>
  );
}
