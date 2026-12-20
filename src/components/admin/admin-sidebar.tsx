'use client';
import { Menu } from 'lucide-react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { ADMIN_SECTIONS } from '@/lib/admin';
import { ICON_MAP } from './icon-map';

export function AdminSidebar({ adminName }: { adminName: string }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentSection = pathname.split('/admin/')[1]?.split('/')[0] || 'dashboard';

  return (
    <>
      <button
        className="admin-mobile-toggle"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="منو"
      >
        <Menu className="w-5 h-5" />
      </button>

      <aside className={`admin-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-sidebar-logo">و</div>
          <div>
            <div className="admin-sidebar-title font-logo">وکیلای</div>
            <div className="admin-sidebar-subtitle">پنل مدیریت</div>
          </div>
        </div>

        {ADMIN_SECTIONS.map((section) => (
          <div key={section.title} className="admin-sidebar-section">
            <div className="admin-sidebar-section-title">{section.title}</div>
            {section.items.map((item) => {
              const Icon = ICON_MAP[item.icon] || ICON_MAP.Circle;
              const isActive = currentSection === item.slug;
              return (
                <Link
                  key={item.slug}
                  href={`/admin/${item.slug}`}
                  className={`admin-sidebar-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon className="admin-sidebar-link-icon" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}

        <div className="admin-sidebar-footer">
          <div style={{ marginBottom: '0.5rem' }}>
            <Link href="/" style={{ color: 'var(--admin-accent)', textDecoration: 'none', fontSize: '12px' }}>
              ← بازگشت به اپ
            </Link>
          </div>
          <div>ورود: {adminName}</div>
          <div style={{ marginTop: '0.25rem', opacity: 0.6 }}>نقش: ادمین</div>
        </div>
      </aside>

      <style jsx>{`
        .admin-mobile-toggle {
          display: none;
          position: fixed;
          top: 12px;
          right: 12px;
          z-index: 100;
          background: var(--admin-bg-2);
          border: 1px solid var(--admin-border);
          color: var(--admin-fg);
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 18px;
          cursor: pointer;
        }
        @media (max-width: 768px) {
          .admin-mobile-toggle {
            display: block;
          }
          .admin-sidebar {
            position: fixed;
            top: 0;
            right: 0;
            z-index: 50;
            transform: translateX(100%);
            transition: transform 0.3s;
          }
          .admin-sidebar.mobile-open {
            transform: translateX(0);
          }
        }
      `}</style>
    </>
  );
}
