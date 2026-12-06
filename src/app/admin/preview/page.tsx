'use client';

import Link from 'next/link';
import { AdminPage } from '@/components/admin/admin-page';
import { Eye, ArrowLeft, AlertTriangle } from 'lucide-react';

export default function AdminPreviewPage() {
  return (
    <AdminPage
      title="پیش‌نمایش به‌عنوان کاربر"
      description="اپ را با چشم یک کاربر معمولی ببینید — بدون دسترسی ادمین"
    >
      <div className="admin-card" style={{ maxWidth: '600px', margin: '0 auto', textAlign: 'center', padding: '2rem' }}>
        <div style={{
          width: '80px', height: '80px', borderRadius: '50%',
          background: 'linear-gradient(135deg, var(--admin-primary), var(--admin-primary-dark))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          margin: '0 auto 1.5rem',
        }}>
          <Eye size={36} color="var(--admin-bg)" />
        </div>
        <h2 style={{ fontSize: '20px', fontWeight: 700, marginBottom: '0.75rem' }}>
          حالت پیش‌نمایش کاربر
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--admin-muted)', lineHeight: 1.7, marginBottom: '1.5rem' }}>
          با کلیک روی دکمه زیر، اپ اصلی در یک تب جدید باز می‌شود. در این حالت شما به‌عنوان یک کاربر معمولی عمل می‌کنید و دسترسی‌های ادمین فعال نخواهند بود (در صورت نیاز، نقش کاربری موقتاً به USER تغییر کند).
          <br /><br />
          این حالت برای تست تغییرات موجودی سکه، قلب، استریک و تجربه کلی کاربر مفید است.
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <a
            href="/"
            target="_blank"
            className="admin-btn admin-btn-primary"
            rel="noopener noreferrer"
          >
            <Eye size={14} /> باز کردن اپ در تب جدید
          </a>
          <Link href="/admin/dashboard" className="admin-btn admin-btn-secondary">
            <ArrowLeft size={14} /> بازگشت به داشبورد
          </Link>
        </div>

        <div style={{
          marginTop: '1.5rem', padding: '0.75rem',
          background: 'rgba(245, 158, 11, 0.1)',
          border: '1px solid rgba(245, 158, 11, 0.3)',
          borderRadius: '6px',
          fontSize: '12px', color: 'var(--admin-warning)',
          textAlign: 'right',
        }}>
          <AlertTriangle className="w-4 h-4 inline align-middle" /> توجه: چون این پروژه با یک کاربر پیش‌فرض کار می‌کند، «پیش‌نمایش به‌عنوان کاربر» فعلاً همان کاربر فعلی است. در نسخه چندکاربره، یک کاربر موقت با نقش USER ساخته می‌شود.
        </div>
      </div>
    </AdminPage>
  );
}
