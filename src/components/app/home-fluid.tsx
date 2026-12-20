'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import styles from './home-hero.module.css';

export type HomeFluidHandle = { move: (x: number, y: number) => void };
type Point = { x: number; y: number; vx: number; vy: number };

/** SVG metaballs follow a damped spring chain; the lag creates a real trail. */
export const HomeFluid = forwardRef<HomeFluidHandle>(function HomeFluid(_, ref) {
  const circles = useRef<(SVGCircleElement | null)[]>([]);
  const points = useRef<Point[]>(Array.from({ length: 6 }, () => ({ x: 530, y: 490, vx: 0, vy: 0 })));
  const target = useRef({ x: 530, y: 490 });
  const frame = useRef(0);
  const last = useRef(0);
  const reduced = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reduced.current = media.matches;
      if (media.matches && frame.current) { cancelAnimationFrame(frame.current); frame.current = 0; }
    };
    sync(); media.addEventListener('change', sync);
    return () => { media.removeEventListener('change', sync); if (frame.current) cancelAnimationFrame(frame.current); };
  }, []);

  useImperativeHandle(ref, () => ({
    move(x: number, y: number) {
      if (reduced.current) return;
      target.current = { x: Math.min(1100, Math.max(-100, x * 1000)), y: Math.min(1100, Math.max(-100, y * 1000)) };
      if (frame.current) return;
      last.current = 0;
      const tick = (now: number) => {
        const dt = last.current ? Math.min(2, Math.max(.5, (now - last.current) / 16.67)) : 1;
        last.current = now;
        let energy = 0;
        points.current.forEach((point, index) => {
          const goal = index === 0 ? target.current : points.current[index - 1];
          const stiffness = index === 0 ? .19 : .115;
          const damping = Math.pow(index === 0 ? .69 : .72, dt);
          point.vx = (point.vx + (goal.x - point.x) * stiffness * dt) * damping;
          point.vy = (point.vy + (goal.y - point.y) * stiffness * dt) * damping;
          point.x += point.vx * dt; point.y += point.vy * dt;
          energy += Math.abs(goal.x - point.x) + Math.abs(goal.y - point.y) + Math.abs(point.vx) + Math.abs(point.vy);
          circles.current[index]?.setAttribute('cx', point.x.toFixed(2));
          circles.current[index]?.setAttribute('cy', point.y.toFixed(2));
        });
        if (energy > .6 && !reduced.current) frame.current = requestAnimationFrame(tick);
        else frame.current = 0;
      };
      frame.current = requestAnimationFrame(tick);
    },
  }), []);

  return (
    <svg className={styles.fluid} viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" data-fluid="true">
      <defs>
        <filter id="home-fluid-goo" x="-35%" y="-35%" width="170%" height="170%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="23" result="blur" />
          <feColorMatrix in="blur" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -10" />
        </filter>
      </defs>
      <g filter="url(#home-fluid-goo)">
        <circle cx="105" cy="150" r="220" fill="#E86747" />
        <circle cx="940" cy="520" r="195" fill="#8F3826" />
        <circle cx="145" cy="875" r="165" fill="#C14E33" />
        {[128, 120, 111, 98, 84, 72].map((radius, index) => (
          <circle key={radius} ref={el => { circles.current[index] = el; }} cx="530" cy="490" r={radius} fill={index < 2 ? '#F68656' : '#E86747'} />
        ))}
      </g>
    </svg>
  );
});
