'use client';

/* ============================================================================
   grid-backdrop.tsx — S34
   ----------------------------------------------------------------------------
   پس‌زمینهٔ ثابتِ کل سایت، طبق عکس مالک:
     ۱) گریدِ ریزِ خطوط کم‌رنگ (جدول‌مانند) — تکرارِ ۳۲ پیکسلی
     ۲) دو نورِ نارنجیِ محو، یکی بالا-راست و یکی پایین-چپ
     ۳) پارالاکس: با اسکرول، گرید آرام و نورها کمی سریع‌تر جابه‌جا می‌شوند
   تمام لایه‌ها pointer-events-none دارند تا هیچ کلیکی را نگیرند.
   عملکرد: transform در rAF است (کامپوزیت‌شده، بدون layout thrash).
   احترام به prefers-reduced-motion: پارالاکس خاموش می‌شود، گرید می‌ماند.
   ============================================================================ */

import { useEffect, useRef } from 'react';

export function GridBackdrop() {
  const gridRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    let raf = 0;
    let target = window.scrollY;
    let current = window.scrollY;

    const onScroll = () => {
      target = window.scrollY;
      if (typeof start === 'function') start();
    };

    let running = false;
    const tick = () => {
      // میان‌یابی نرم — پارالاکس با تأخیرِ مطلوب، نه چسبیده به اسکرول
      current += (target - current) * 0.09;
      const g = gridRef.current;
      const n = glowRef.current;
      if (g) g.style.transform = `translate3d(0, ${(-current * 0.12).toFixed(2)}px, 0)`;
      if (n) n.style.transform = `translate3d(0, ${(-current * 0.22).toFixed(2)}px, 0)`;
      // وقتی به هدف رسید، حلقه را متوقف کن (مصرف CPU و باتری)
      if (Math.abs(target - current) > 0.05) {
        raf = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };
    const start = () => {
      if (!running) {
        running = true;
        raf = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    start();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none"
      aria-hidden
      style={{ background: '#181818' }}
    >
      {/* ---- گرید خطوط ---- */}
      <div
        ref={gridRef}
        className="absolute -inset-[10%] will-change-transform"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(255,255,255,0.030) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(255,255,255,0.030) 1px, transparent 1px)
          `,
          backgroundSize: '32px 32px',
          maskImage:
            'radial-gradient(ellipse 85% 75% at 50% 30%, #000 20%, rgba(0,0,0,0.55) 60%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 85% 75% at 50% 30%, #000 20%, rgba(0,0,0,0.55) 60%, transparent 100%)',
        }}
      />

      {/* ---- نورهای نارنجی ---- */}
      <div ref={glowRef} className="absolute inset-0 will-change-transform">
        <div
          className="absolute"
          style={{
            width: '120vmax',
            height: '70vmax',
            top: '-28vmax',
            right: '-30vmax',
            background:
              'radial-gradient(circle at center, rgba(232,103,71,0.16) 0%, rgba(232,103,71,0.07) 42%, transparent 70%)',
            filter: 'blur(20px)',
          }}
        />
        <div
          className="absolute"
          style={{
            width: '95vmax',
            height: '60vmax',
            bottom: '-24vmax',
            left: '-26vmax',
            background:
              'radial-gradient(circle at center, rgba(196,74,42,0.12) 0%, rgba(196,74,42,0.05) 45%, transparent 72%)',
            filter: 'blur(24px)',
          }}
        />
        {/* ستون نور وسط-بالا، مانند عکس خانه */}
        <div
          className="absolute left-1/2 -translate-x-1/2"
          style={{
            width: '70vmax',
            height: '42vmax',
            top: '-16vmax',
            background:
              'radial-gradient(ellipse at center, rgba(232,103,71,0.09) 0%, transparent 68%)',
            filter: 'blur(28px)',
          }}
        />
      </div>

      {/* ---- وینیت پایین، برای عمق ---- */}
      <div
        className="absolute inset-x-0 bottom-0 h-[45vh]"
        style={{ background: 'linear-gradient(to top, rgba(10,10,12,0.75), transparent)' }}
      />
    </div>
  );
}
