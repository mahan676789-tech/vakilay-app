'use client';

/**
 * SectionTitle — عنوان تب برای صفحه‌های بیرون از ExamFrame
 * مالک ۲۰۲۶-۱۲-۱۰: «نشون بدی که تویه بخش تمرین هستی یا تویه بخش آزمون هستی و یا هر صفحه دیگر»
 *
 * تقسیم مسئولیت:
 *   • / (خانه)      → ExamFrame خودش عنوان را می‌گذارد («آزمون سفارشی — آزمون | وکیلو»)
 *   • /admin/* và …  → این کامپوننت عنوان را می‌گذارد («مدیریت — کاربران | وکیلو»)
 *   • /             → دست نمی‌زند تا با ExamFrame جنگ نکند
 *
 * چرا اینجا و نه در ExamFrame؟ چون صفحه‌های غیر از / اصلاً ExamFrame ندارند.
 */

import { useEffect } from 'react';

const MAP: { prefix: string; label: string }[] = [
  { prefix: '/admin/users', label: 'کاربران' },
  { prefix: '/admin/exams', label: 'آزمون‌ها' },
  { prefix: '/admin/questions', label: 'سؤال‌ها' },
  { prefix: '/admin/reports', label: 'گزارش‌ها' },
  { prefix: '/admin/backup', label: 'پشتیبان‌گیری' },
  { prefix: '/admin/settings', label: 'تنظیمات' },
  { prefix: '/admin', label: 'مدیریت' },
];

const BASE = 'وکیلو | پلتفرم آموزش آزمون وکالت';

/** برای زیرمسیرها (استفادهٔ اختیاری در هر کامپوننت کلاینتی) */
export function titleForPath(path: string): string {
  if (path === '/') return BASE;
  const hit = MAP.find((m) => path.startsWith(m.prefix));
  return hit ? `${hit.label} — مدیریت | وکیلو` : BASE;
}

/**
 * SectionTitle — بدون وابستگی به مسیریاب.
 * اگر path بدهی، عنوان را همان می‌گذارد؛ وگرنه از location می‌خواند.
 */
export function SectionTitle({ path }: { path?: string }) {
  useEffect(() => {
    let p = path;
    if (!p) {
      try { p = window.location.pathname; } catch { p = '/'; }
    }
    if (!p || p === '/') return;          // خانه را ExamFrame مدیریت می‌کند
    document.title = titleForPath(p);
    return () => { document.title = BASE; };
  }, [path]);

  return null;
}
