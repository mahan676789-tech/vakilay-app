// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const activities = await db.activity.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return NextResponse.json({
    activities: activities.map((a) => ({
      id: a.id,
      type: a.type,
      title: a.title,
      detail: a.detail,
      xp: a.xp,
      createdAt: a.createdAt,
    })),
  });
}
