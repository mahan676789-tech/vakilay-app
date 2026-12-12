'use client';

/**
 * Button — دکمهٔ مشترک با انیمیشن فنری سایت
 *
 * انیمیشن عیناً از globals.css سایت (`.btn-press` + spring-lift):
 *   transition: transform .35s cubic-bezier(.34,1.56,.64,1)
 *   hover:      translateY(-2px)
 *   active:     scale(.96)
 *
 * این همان الگویی است که در v162 دوستش داری: فنر با overshoot،
 * نه ease خطی. cubic-bezier(.34,1.56,.64,1) مقدار y از ۱ رد می‌شود
 * → دکمه «تکان فنری» می‌خورد، بعد می‌نشیند.
 */

import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'ghost';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  children: ReactNode;
}

export function Button({ variant = 'ghost', className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      className={`ar-btn ar-btn-${variant} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export default Button;
