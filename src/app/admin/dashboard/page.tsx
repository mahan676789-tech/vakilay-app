'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminPage } from '@/components/admin/admin-page';
import { Users, Activity, HelpCircle, Target, ClipboardCheck, AlertTriangle, Inbox, TrendingUp, Database as DatabaseIcon } from 'lucide-react';

interface DashboardData {
  stats: {
    totalUsers: number;
    activeToday: number;
    totalQuestions: number;
    totalAttempts: number;
    totalExams: number;
    questionsLast30Days: number;
    pendingUserQuestions: number;
    pendingReports: number;
  };
  weeklyGrowth: Array<{ week: string; count: number }>;
  approvalQueue: Array<{ id: string; stem: string; author: string; createdAt: string }>;
}

const toFa = (n: number | string) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/dashboard')
      .then(r => r.json())
      .then(d => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <AdminPage title="داشبورد" description="در حال بارگذاری...">
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--admin-muted)' }}>
          در حال بارگذاری...
        </div>
      </AdminPage>
    );
  }

  const stats = data.stats;

  return (
    <AdminPage
      title="داشبورد مدیریت"
      description="نمای کلی پلتفرم وکیلای"
      actions={
        <Link href="/admin/backup" className="admin-btn admin-btn-secondary">
          <Database /> پشتیبان‌گیری
        </Link>
      }
    >
      {/* Stat cards */}
      <div className="admin-stat-grid">
        <StatCard icon={Users} label="کل کاربران" value={stats.totalUsers} />
        <StatCard icon={Activity} label="کاربران فعال امروز" value={stats.activeToday} />
        <StatCard icon={HelpCircle} label="کل سوالات" value={stats.totalQuestions} />
        <StatCard icon={Target} label="کل تلاش‌ها" value={stats.totalAttempts} />
        <StatCard icon={ClipboardCheck} label="آزمون‌های انجام‌شده" value={stats.totalExams} />
        <StatCard icon={TrendingUp} label="سوالات ۳۰ روز اخیر" value={stats.questionsLast30Days} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Approval queue */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">صف تایید سوالات کاربران</div>
            <Link href="/admin/user-questions" className="admin-btn admin-btn-sm admin-btn-secondary">
              مشاهده همه ({toFa(stats.pendingUserQuestions)})
            </Link>
          </div>
          {data.approvalQueue.length === 0 ? (
            <div className="admin-empty">صف تایید خالی است</div>
          ) : (
            <div>
              {data.approvalQueue.map(q => (
                <div key={q.id} style={{ padding: '0.75rem 0', borderBottom: '1px solid var(--admin-border)' }}>
                  <div style={{ fontSize: '13px', marginBottom: '0.25rem' }}>
                    {q.stem.slice(0, 80)}{q.stem.length > 80 ? '...' : ''}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>
                    {q.author} · {new Date(q.createdAt).toLocaleDateString('fa-IR')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pending reports */}
        <div className="admin-card">
          <div className="admin-card-header">
            <div className="admin-card-title">گزارش‌های خطا</div>
            <Link href="/admin/reports" className="admin-btn admin-btn-sm admin-btn-secondary">
              مشاهده همه ({toFa(stats.pendingReports)})
            </Link>
          </div>
          <div className="admin-empty">
            {stats.pendingReports > 0 ? `${toFa(stats.pendingReports)} گزارش باز` : 'هیچ گزارش خطایی باز نیست'}
          </div>
        </div>
      </div>

      {/* Weekly growth chart */}
      <div className="admin-card">
        <div className="admin-card-header">
          <div className="admin-card-title">رشد کاربران (۸ هفته اخیر)</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: '180px', padding: '1rem 0' }}>
          {data.weeklyGrowth.map((w, idx) => {
            const max = Math.max(...data.weeklyGrowth.map(x => x.count), 1);
            const heightPct = (w.count / max) * 100;
            return (
              <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ fontSize: '11px', color: 'var(--admin-muted)' }}>{toFa(w.count)}</div>
                <div
                  style={{
                    width: '100%',
                    maxWidth: '40px',
                    height: `${heightPct}%`,
                    background: 'linear-gradient(180deg, var(--admin-primary), var(--admin-primary-dark))',
                    borderRadius: '4px 4px 0 0',
                    minHeight: '4px',
                  }}
                />
                <div style={{ fontSize: '10px', color: 'var(--admin-muted)' }}>
                  {new Date(w.week).toLocaleDateString('fa-IR', { day: 'numeric', month: 'short' })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AdminPage>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <div className="admin-stat-card">
      <div className="admin-stat-icon">
        <Icon size={18} />
      </div>
      <div className="admin-stat-label">{label}</div>
      <div className="admin-stat-value">{toFa(value)}</div>
    </div>
  );
}

function Database() {
  return <DatabaseIcon style={{ fontSize: '14px' }} />;
}
