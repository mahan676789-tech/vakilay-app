import { Lock } from 'lucide-react';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import './admin.css';

export const dynamic = 'force-dynamic';

// Admin layout — separate from main app, RTL sidebar
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Server-side auth check: must be ADMIN or isBuilder
  const user = await db.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!user) {
    redirect('/');
  }
  if (user.role !== 'ADMIN' && !user.isBuilder) {
    return (
      <html lang="fa" dir="rtl">
        <head>
          <title>دسترسی غیرمجاز - وکیلو</title>
        </head>
        <body>
          <div className="admin-403-body">
            <div className="admin-403-card">
              <div className="admin-403-icon"><Lock size={28} /></div>
              <h1>دسترسی غیرمجاز</h1>
              <p>شما اجازه ورود به پنل مدیریت را ندارید.</p>
              <p className="admin-403-detail">این صفحه فقط برای کاربران با نقش ADMIN قابل دسترسی است.</p>
              <a href="/" className="admin-403-link">بازگشت به اپ اصلی</a>
            </div>
          </div>
        </body>
      </html>
    );
  }

  return (
    <html lang="fa" dir="rtl">
      <head>
        <title>پنل مدیریت - وکیلو</title>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <div className="admin-body">
          <AdminSidebar adminName={user.name} />
          <div className="admin-main">
            {children}
          </div>
        </div>
      </body>
    </html>
  );
}
