// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { ensureDailyMissions } from '@/lib/gamification';

// GET: today's daily missions for the user
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  await ensureDailyMissions(user.id);

  const today = new Date().toISOString().slice(0, 10);
  const userMissions = await db.userMission.findMany({
    where: { userId: user.id, date: today },
    include: { mission: true },
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({
    missions: userMissions.map(um => ({
      id: um.id,
      progress: um.progress,
      completed: um.completed,
      claimedAt: um.claimedAt,
      mission: {
        id: um.mission.id,
        slug: um.mission.slug,
        title: um.mission.title,
        description: um.mission.description,
        icon: um.mission.icon,
        color: um.mission.color,
        type: um.mission.type,
        target: um.mission.target,
        xpReward: um.mission.xpReward,
        coinReward: um.mission.coinReward,
      },
    })),
    count: userMissions.length,
  });
}
