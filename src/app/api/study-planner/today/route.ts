// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp } from '@/lib/auth';
import { getTodayView } from '@/lib/smart-planner';

// GET: today's plan items + smart suggestion (goal plan or legacy weekly)
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 401 });

  const view = await getTodayView(user.id);
  return NextResponse.json(view);
}

// POST: mark item as completed — with XP reward from the plan
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { itemId } = body;
  if (!itemId) return NextResponse.json({ error: 'itemId required' }, { status: 400 });

  const item = await db.planItem.findFirst({ where: { id: itemId, studyPlan: { userId: user.id } } });
  if (!item) return NextResponse.json({ error: 'not found' }, { status: 404 });
  if (item.isCompleted) return NextResponse.json({ success: true, xpEarned: 0, message: 'قبلا انجام شده' });

  const changed = await db.planItem.updateMany({
    where: { id: itemId, studyPlan: { userId: user.id }, isCompleted: false },
    data: {
      isCompleted: true,
      completedAt: new Date(),
      doneCount: item.targetCount > 0 ? item.targetCount : item.doneCount + 1,
    },
  });
  if (changed.count !== 1) return NextResponse.json({ success: true, xpEarned: 0, message: 'قبلا انجام شده' });

  // XP برنامه (پیش‌فرض ۱۵)
  const xp = item.xpReward || 15;
  await addXp(user.id, xp);

  return NextResponse.json({ success: true, xpEarned: xp });
}
