// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// POST: log time spent on an activity
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { topicId, subjectId, activityType, durationSec } = body;

  if (!activityType || !durationSec) {
    return NextResponse.json({ error: 'activityType and durationSec required' }, { status: 400 });
  }

  await db.timeLog.create({
    data: {
      userId: user.id,
      topicId: topicId || null,
      subjectId: subjectId || null,
      activityType,
      durationSec: Math.max(1, Math.min(7200, durationSec)), // cap at 2 hours
    },
  });

  return NextResponse.json({ success: true });
}

// GET: get total time spent (for quick stats)
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const total = await db.timeLog.aggregate({
    where: { userId: user.id },
    _sum: { durationSec: true },
  });

  const today = new Date().toISOString().slice(0, 10);
  const todayLogs = await db.timeLog.findMany({
    where: {
      userId: user.id,
      createdAt: { gte: new Date(today) },
    },
  });
  const todayTotal = todayLogs.reduce((a, l) => a + l.durationSec, 0);

  return NextResponse.json({
    totalSec: total._sum.durationSec || 0,
    todaySec: todayTotal,
  });
}
