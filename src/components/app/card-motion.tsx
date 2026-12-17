'use client';

import { useEffect } from 'react';

/** The edge light is proximity-based; the hover lift remains on the pointed card. */
export function CardMotion() {
  useEffect(() => {
    const selector = '[data-slot="card"]:not(.sticky):not(.fixed):not(.absolute), .glass-card:not(.sticky):not(.fixed):not(.absolute), .civil-card:not(.sticky):not(.fixed):not(.absolute), .s36-card:not(.sticky):not(.fixed):not(.absolute), [data-s36-card]:not(.sticky):not(.fixed):not(.absolute), .spring-lift:not(.sticky):not(.fixed):not(.absolute)';
    const lit = new Set<HTMLElement>();
    let hovered: HTMLElement | null = null;
    let x = 0, y = 0, frame = 0, lastMove = 0;
    document.documentElement.classList.add('vk-edge-enabled');
    const cardFor = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLElement>(selector) : null;
    const clearHover = () => { hovered?.removeAttribute('data-card-hover'); hovered = null; };
    const clearLights = () => { lit.forEach(card => card.removeAttribute('data-card-light')); lit.clear(); };
    const refresh = () => {
      frame = 0;
      let next = cardFor(document.elementFromPoint(x, y));
      if (hovered?.isConnected && (!next || (next !== hovered && next.contains(hovered)))) {
        const r = hovered.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom + 14) next = hovered;
      }
      if (next !== hovered) { clearHover(); hovered = next; hovered?.setAttribute('data-card-hover', ''); }

      // Read geometry first, then write styles; nearby cards can both be lit.
      const updates: Array<{ card: HTMLElement; px: number; py: number }> = [];
      document.querySelectorAll<HTMLElement>(selector).forEach(card => {
        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight) return;
        const dx = Math.max(rect.left - x, 0, x - rect.right);
        const dy = Math.max(rect.top - y, 0, y - rect.bottom);
        const outside = dx > 0 || dy > 0;
        const distance = outside ? Math.hypot(dx, dy) : Math.min(x - rect.left, rect.right - x, y - rect.top, rect.bottom - y);
        if (distance > 48) return;
        updates.push({ card, px: (x - rect.left) * card.offsetWidth / rect.width, py: (y - rect.top) * card.offsetHeight / rect.height });
      });
      const current = new Set(updates.map(entry => entry.card));
      lit.forEach(card => { if (!current.has(card)) { card.removeAttribute('data-card-light'); lit.delete(card); } });
      updates.forEach(({ card, px, py }) => {
        card.style.setProperty('--card-pointer-x', `${px}px`);
        card.style.setProperty('--card-pointer-y', `${py}px`);
        card.setAttribute('data-card-light', ''); lit.add(card);
      });
      if ((hovered || lit.size) && performance.now() - lastMove < 850) frame = requestAnimationFrame(refresh);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(refresh); };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
      x = event.clientX; y = event.clientY; lastMove = performance.now(); schedule();
    };
    const cancel = () => { cancelAnimationFrame(frame); frame = 0; clearHover(); clearLights(); };
    const out = (event: PointerEvent) => { if (!event.relatedTarget) cancel(); };
    const scroll = () => { if (hovered || lit.size) { lastMove = performance.now(); schedule(); } };
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerout', out, { passive: true });
    document.addEventListener('pointercancel', cancel, { passive: true });
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('blur', cancel);
    return () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('pointercancel', cancel);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('blur', cancel);
      document.documentElement.classList.remove('vk-edge-enabled');
      cancel();
    };
  }, []);
  // The v167 card-motion-v4 oscillator: y=-4, stiffness 300, damping 10, mass 1.
  // The reference also uses whileTap scale .95 on pressable UI elements.
  useEffect(() => {
    type Axis = { from: number; v: number; target: number; start: number };
    type Motion = { y: Axis; scale: Axis };
    const selector = '[data-slot="card"]:not(.sticky):not(.fixed):not(.absolute), .glass-card:not(.sticky):not(.fixed):not(.absolute), .civil-card:not(.sticky):not(.fixed):not(.absolute), .s36-card:not(.sticky):not(.fixed):not(.absolute), [data-s36-card]:not(.sticky):not(.fixed):not(.absolute), .spring-lift:not(.sticky):not(.fixed):not(.absolute)';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const states = new Map<HTMLElement, Motion>();
    let active: HTMLElement | null = null, pressed: HTMLElement | null = null, frame = 0;
    const omega = Math.sqrt(300 - 25);
    const sample = (s: Axis, now: number) => {
      const t = Math.max(0, (now - s.start) / 1000), a = s.from - s.target, b = (s.v + 5 * a) / omega;
      const c = Math.cos(omega*t), sn = Math.sin(omega*t), decay = Math.exp(-5*t);
      return { value: s.target + decay*(a*c+b*sn), velocity: decay*((-5*a+omega*b)*c+(-5*b-omega*a)*sn) };
    };
    const pick = (node: EventTarget | null) => {
      if (!(node instanceof Element) || node.closest('.cp-fc,.flashcard,[contenteditable="true"]')) return null;
      const el = node.closest<HTMLElement>(selector);
      if (!el || el.matches(':disabled,[aria-disabled="true"]') || el.closest('button:disabled,[aria-disabled="true"]')) return null;
      if (!states.has(el) && (el.style.translate || el.style.scale || (el.style.transform && el.style.transform !== 'none'))) return null;
      return el;
    };
    const tick = (now: number) => {
      frame = 0; let moving = false;
      states.forEach((state, el) => {
        if (!el.isConnected) { states.delete(el); return; }
        const y = sample(state.y, now), scale = sample(state.scale, now);
        const done = Math.abs(y.value-state.y.target)<.005 && Math.abs(y.velocity)<.01 && Math.abs(scale.value-state.scale.target)<.0001 && Math.abs(scale.velocity)<.001;
        if (done && state.y.target === 0 && state.scale.target === 1) {
          el.style.removeProperty('translate'); el.style.removeProperty('scale'); el.removeAttribute('data-v167-spring'); states.delete(el); return;
        }
        el.style.translate = `0 ${done ? state.y.target : y.value}px`;
        el.style.scale = `${done ? state.scale.target : scale.value}`;
        if (!done) moving = true;
      });
      if (moving) frame = requestAnimationFrame(tick);
    };
    const go = (el: HTMLElement, yTarget: number, scaleTarget: number) => {
      if (reduced.matches) return;
      const now = performance.now(), old = states.get(el);
      const y = old ? sample(old.y, now) : { value: 0, velocity: 0 };
      const sc = old ? sample(old.scale, now) : { value: 1, velocity: 0 };
      states.set(el, { y: {from:y.value,v:y.velocity,target:yTarget,start:now}, scale: {from:sc.value,v:sc.velocity,target:scaleTarget,start:now} });
      el.setAttribute('data-v167-spring','');
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const over = (e: PointerEvent) => {
      if (!fine.matches || (e.pointerType !== 'mouse' && e.pointerType !== 'pen')) return;
      const el = pick(e.target); if (el === active) return;
      if (active) go(active, 0, active === pressed ? .95 : 1);
      active = el; if (el) go(el, -4, el === pressed ? .95 : 1);
    };
    const out = (e: PointerEvent) => {
      if (!active || !(e.target instanceof Node) || !active.contains(e.target) || (e.relatedTarget instanceof Node && active.contains(e.relatedTarget))) return;
      const el = active; active = null; go(el, 0, el === pressed ? .95 : 1);
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      pressed = pick(e.target); if (pressed) go(pressed, pressed === active ? -4 : 0, .95);
    };
    const up = () => { if (!pressed) return; const el = pressed; pressed = null; go(el, el === active ? -4 : 0, 1); };
    const reset = () => { if (frame) cancelAnimationFrame(frame); frame=0; states.forEach((_,el) => { el.style.removeProperty('translate'); el.style.removeProperty('scale'); el.removeAttribute('data-v167-spring'); }); states.clear(); active=null; pressed=null; };
    const sync = () => { if (reduced.matches) reset(); };
    document.addEventListener('pointerover',over,true); document.addEventListener('pointerout',out,true);
    document.addEventListener('pointerdown',down,true); document.addEventListener('pointerup',up,true); document.addEventListener('pointercancel',up,true);
    window.addEventListener('blur',reset); reduced.addEventListener('change',sync);
    return () => { document.removeEventListener('pointerover',over,true); document.removeEventListener('pointerout',out,true); document.removeEventListener('pointerdown',down,true); document.removeEventListener('pointerup',up,true); document.removeEventListener('pointercancel',up,true); window.removeEventListener('blur',reset); reduced.removeEventListener('change',sync); reset(); };
  }, []);
  return null;
}
