'use client';

import { ReactNode } from 'react';

interface AdminPageProps {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AdminPage({ title, description, actions, children }: AdminPageProps) {
  return (
    <>
      <header className="admin-topbar">
        <div>
          <div className="admin-topbar-title">{title}</div>
          {description && (
            <div style={{ fontSize: '12px', color: 'var(--admin-muted)', marginTop: '2px' }}>
              {description}
            </div>
          )}
        </div>
        {actions && <div className="admin-topbar-actions">{actions}</div>}
      </header>
      <main className="admin-content">
        {children}
      </main>
    </>
  );
}
