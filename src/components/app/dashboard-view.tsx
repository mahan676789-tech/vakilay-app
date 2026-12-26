'use client';

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { useNav } from '@/store/nav';
import { CivilFamilyIcon } from './requested-icons';
import styles from './home-hero.module.css';

type Target = { topicId: string; topicTitle: string; subjectTitle: string; source: 'resume' | 'recommended' | 'next' };
type Result = { userId: string; viewerId?: string; target: Target | null };
const HOLD_MS = 1050;

export function DashboardView() {
  const setView = useNav(state => state.setView);
  const [target, setTarget] = useState<Target | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [attempt, retry] = useState(0);
  const [holding, setHolding] = useState(false);
  const [size, setSize] = useState({ w: 360, h: 500 });
  const card = useRef<HTMLButtonElement>(null);
  const ring = useRef<SVGRectElement>(null);
  const raf = useRef(0);
  const pressing = useRef(false);
  const startPoint = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setStatus('loading');
      try {
        const read = async (url: string): Promise<Result> => {
          const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
          if (!response.ok) throw new Error('Could not load target');
          return response.json();
        };
        let result = await read('/api/home-target');
        let last: string | null = null;
        try { last = localStorage.getItem('vakilay-last-open:' + (result.viewerId ?? '')); } catch { /* disabled storage */ }
        if (last && result.target?.topicId !== last) {
          // A stale local hint or a failed second request must not hide a valid target.
          try { result = await read('/api/home-target?resume=' + encodeURIComponent(last)); }
          catch (error) { if (controller.signal.aborted) throw error; }
        }
        if (!controller.signal.aborted) {
          setTarget(result.target);
          setStatus(result.target ? 'ready' : 'empty');
        }
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }
    load();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const cancelHold = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = 0;
    pressing.current = false;
    if (ring.current) ring.current.style.strokeDashoffset = '1';
    setHolding(false);
  };
  useEffect(() => {
    const cancel = () => cancelHold();
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => { window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', cancel); if (raf.current) cancelAnimationFrame(raf.current); };
  }, []);

  const open = () => {
    if (!target) return;
    cancelHold();
    setView({ name: 'lesson', topicId: target.topicId });
  };
  const begin = () => {
    if (!target || pressing.current) return;
    pressing.current = true;
    setHolding(true);
    const start = performance.now();
    const tick = (time: number) => {
      if (!pressing.current) return;
      const amount = Math.min(1, Math.max(0, (time - start) / HOLD_MS));
      if (ring.current) ring.current.style.strokeDashoffset = String(1 - amount);
      if (amount >= 1) { open(); return; }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const onDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.isPrimary || e.button !== 0 || !target) return;
    startPoint.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    begin();
  };
  const onMove = (e: PointerEvent<HTMLButtonElement>) => {
    const el = card.current;
    if (!el) return;
    if (pressing.current && Math.hypot(e.clientX - startPoint.current.x, e.clientY - startPoint.current.y) > 18) cancelHold();
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--hero-x', String(Math.max(-.5, Math.min(.5, (e.clientX - rect.left) / rect.width - .5))));
    el.style.setProperty('--hero-y', String(Math.max(-.5, Math.min(.5, (e.clientY - rect.top) / rect.height - .5))));
  };
  const onLeave = () => {
    card.current?.style.setProperty('--hero-x', '0');
    card.current?.style.setProperty('--hero-y', '0');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!e.repeat) begin();
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    cancelHold();
  };
  const heading = target?.subjectTitle || 'حقوق مدنی';
  const caption = status === 'loading' ? 'در حال پیدا کردن درس تو…' : status === 'error' ? 'دریافت درس ممکن نشد' : status === 'empty' ? 'هنوز درس‌نامه‌ای آماده نیست' : target?.source === 'resume' ? 'ادامه‌ی یادگیری' : target?.source === 'next' ? 'درس بعدی' : 'درس پیشنهادی تو';

  return (
    <section className={styles.stage} aria-label="شروع درس">
      <button
        ref={card}
        type="button"
        className={`civil-card ${styles.hero}`}
        style={{ '--hero-x': '0', '--hero-y': '0' } as CSSProperties}
        data-holding={holding ? 'true' : undefined}
        aria-label={`${heading}، ${target?.topicTitle || caption}؛ برای ورود نگه دارید`}
        aria-describedby="home-hold-instruction"
        aria-disabled={status !== 'ready'}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={cancelHold}
        onPointerCancel={cancelHold}
        onLostPointerCapture={cancelHold}
        onPointerLeave={onLeave}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onBlur={cancelHold}
        onContextMenu={e => e.preventDefault()}
        onClick={e => { if (e.detail === 0 && !pressing.current) open(); }}
      >
        <span className={styles.inner}>
          <span className={styles.art} aria-hidden="true"><span className={styles.iconHalo}><CivilFamilyIcon className={styles.icon} /></span></span>
          <span className={styles.copy}>
            <span className={styles.title}>{heading}</span>
            <span className={styles.topic}>{target?.topicTitle || '\u00a0'}</span>
          </span>
          <span className={styles.hint} id="home-hold-instruction">{holding ? 'نگه دار…' : status === 'ready' ? 'برای ورود نگه دار' : caption}</span>
        </span>
        <svg className={styles.ring} viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true">
          <rect ref={ring} x="5" y="5" width={Math.max(0, size.w - 10)} height={Math.max(0, size.h - 10)} rx="22" pathLength="1" />
        </svg>
      </button>
      {status === 'error' && <button type="button" className={styles.retry} onClick={() => retry(n => n + 1)}>تلاش دوباره</button>}
      {target && <button type="button" className={styles.accessibleOpen} onClick={open}>ورود به درس بدون نگه داشتن</button>}
    </section>
  );
}
