'use client';

import { useEffect, useState } from 'react';

const COLORS = [
  '#B7A6F6', '#8b5cf6', '#f59e0b', '#9C8BF0', '#ef4444',
  '#9C8BF0', '#9C8BF0', '#A1A1AA', '#eab308', '#DACEFC',
];

interface ConfettiProps {
  trigger: number; // change this number to fire
  count?: number;
}

export function Confetti({ trigger, count = 80 }: ConfettiProps) {
  const [pieces, setPieces] = useState<Array<{ id: number; left: number; color: string; delay: number; duration: number; rotate: number; size: number }>>([]);

  useEffect(() => {
    if (trigger === 0) return;
    const newPieces = Array.from({ length: count }).map((_, i) => ({
      id: Date.now() + i,
      left: Math.random() * 100,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      delay: Math.random() * 0.8,
      duration: 2.5 + Math.random() * 1.5,
      rotate: Math.random() * 360,
      size: 6 + Math.random() * 8,
    }));
    setPieces(newPieces);
    const t = setTimeout(() => setPieces([]), 4500);
    return () => clearTimeout(t);
  }, [trigger, count]);

  if (pieces.length === 0) return null;

  return (
    <>
      {pieces.map((p) => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            backgroundColor: p.color,
            width: `${p.size}px`,
            height: `${p.size * 1.4}px`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
            borderRadius: Math.random() > 0.5 ? '50%' : '2px',
          }}
        />
      ))}
    </>
  );
}
