'use client';
/**
 * SpringCheckMark — اقتباس وکیلای از خانوادهٔ SpringCheck ری‌اکت‌بیتس
 * تیک فنری جمع‌وجور برای جایگزینی آیکون Check داخل دایره/سلول‌ها
 * (بدون وابستگی اضافه — framer-motion موجود)
 */
import { motion, useReducedMotion } from 'framer-motion';

interface SpringCheckMarkProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  className?: string;
}

export function SpringCheckMark({
  size = 32,
  color = '#10b981',
  strokeWidth = 2.6,
  className = ''
}: SpringCheckMarkProps) {
  const reduce = useReducedMotion();
  return (
    <motion.svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={`overflow-visible ${className}`}
      initial={reduce ? { scale: 1 } : { scale: 0.4 }}
      animate={{ scale: 1 }}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 17, mass: 0.7 }}
      aria-hidden="true"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <motion.path
        d="M4.5 12.75L10 18.25L19.5 7.75"
        initial={reduce ? { pathLength: 1 } : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={reduce ? { duration: 0 } : { duration: 0.32, delay: 0.08, ease: 'easeOut' }}
      />
    </motion.svg>
  );
}

export default SpringCheckMark;
