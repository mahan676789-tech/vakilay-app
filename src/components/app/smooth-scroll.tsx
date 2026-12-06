'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

// v31 — Lenis smooth scroll (الگوی lenis.dev/showcase):
// فقط روی دسکتاپ (hover + fine pointer) و بدون prefers-reduced-motion فعال می‌شود.
// موبایل: چانک Lenis اصلاً دانلود/مانت نمی‌شود — اسکرول لمسی native و سبک می‌ماند
// (قید پرفورمنس کاربر: صفر هزینه روی موبایل).
const SmoothScrollInner = dynamic(
  () => import('./smooth-scroll-inner').then((m) => m.SmoothScrollInner),
  { ssr: false },
);

export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const [enable, setEnable] = useState(false);

  useEffect(() => {
    // گیت پرفورمنس: Lenis فقط برای دستگاه‌های غیرلمسی می‌آید.
    // - pointer:coarse (موبایل/تبلت لمسی‌محور) → هرگز Lenis ندارد (native + صفر JS اضافه)
    // - prefers-reduced-motion → بدون انیمیشن اسکرول
    // - دسکتاپ fine و محیط‌های بدون پوینتر (pointer:none مثل هدلس) → Lenis فعال
    const coarse = window.matchMedia('(pointer: coarse)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setEnable(!coarse.matches && !reduced.matches);
    update();
    coarse.addEventListener('change', update);
    reduced.addEventListener('change', update);
    return () => {
      coarse.removeEventListener('change', update);
      reduced.removeEventListener('change', update);
    };
  }, []);

  if (!enable) return <>{children}</>;

  return <SmoothScrollInner>{children}</SmoothScrollInner>;
}
