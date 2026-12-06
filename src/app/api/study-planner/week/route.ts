// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: full week plan
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const now = new Date();
  const weekNumber = getWeekNumber(now);
  const year = now.getFullYear();

  const plan = await db.studyPlan.findUnique({
    where: { userId_weekNumber_year: { userId: user.id, weekNumber, year } },
    include: {
      items: {
        orderBy: [{ dayOfWeek: 'asc' }, { hour: 'asc' }],
        include: { subject: { select: { id: true, title: true, slug: true, color: true, icon: true } } },
      },
    },
  });

  if (!plan) {
    return NextResponse.json({ hasPlan: false, days: [] });
  }

  // Group by day
  const dayNames = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
  const days = dayNames.map((name, idx) => ({
    dayName: name,
    dayOfWeek: idx,
    items: plan.items.filter(i => i.dayOfWeek === idx).map(item => ({
      id: item.id,
      hour: item.hour,
      activityType: item.activityType,
      subject: item.subject,
      isCompleted: item.isCompleted,
    })),
  }));

  const completedCount = plan.items.filter(i => i.isCompleted).length;
  const totalCount = plan.items.length;

  return NextResponse.json({
    hasPlan: true,
    planId: plan.id,
    days,
    completedCount,
    totalCount,
    progress: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
  });
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}
