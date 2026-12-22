import { COINS_ENABLED } from '@/lib/xp-config';
import { XP_ENABLED } from '@/lib/xp-config';
// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const today = new Date().toISOString().slice(0, 10);

  // Get or create today's user missions
  const allMissions = await db.dailyMission.findMany();
  const existingUserMissions = await db.userMission.findMany({
    where: { userId: user.id, date: today },
    include: { mission: true },
  });

  // Create any missing missions for today
  const existingMap = new Map(existingUserMissions.map((um) => [um.missionId, um]));
  for (const m of allMissions) {
    if (!existingMap.has(m.id)) {
      const created = await db.userMission.create({
        data: {
          userId: user.id,
          missionId: m.id,
          date: today,
          progress: 0,
          completed: false,
        },
        include: { mission: true },
      });
      existingUserMissions.push(created);
    }
  }

  const missions = allMissions.map((m) => {
    const um = existingUserMissions.find((e) => e.missionId === m.id);
    return {
      id: m.id,
      slug: m.slug,
      title: m.title,
      description: m.description,
      icon: m.icon,
      color: m.color,
      type: m.type,
      target: m.target,
      xpReward: m.xpReward,
      coinReward: m.coinReward,
      progress: um?.progress || 0,
      completed: um?.completed || false,
      claimedAt: um?.claimedAt || null,
    };
  });

  const completedCount = missions.filter((m) => m.completed).length;
  const totalXp = missions.reduce((acc, m) => acc + (m.completed ? m.xpReward : 0), 0);

  return NextResponse.json({
    missions,
    totalMissions: missions.length,
    completedCount,
    totalXpReward: totalXp,
    date: today,
  });
}

// Claim mission rewards
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { missionId } = body;
  if (!missionId) return NextResponse.json({ error: 'missionId required' }, { status: 400 });

  const today = new Date().toISOString().slice(0, 10);
  const um = await db.userMission.findUnique({
    where: {
      userId_missionId_date: { userId: user.id, missionId, date: today },
    },
    include: { mission: true },
  });

  if (!um) return NextResponse.json({ error: 'mission not found' }, { status: 404 });
  if (!um.completed) return NextResponse.json({ error: 'mission not completed' }, { status: 400 });
  if (um.claimedAt) return NextResponse.json({ error: 'already claimed' }, { status: 400 });

  await db.userMission.update({
    where: { id: um.id },
    data: { claimedAt: new Date() },
  });

  // Award XP and coins
  const newXp = XP_ENABLED ? user.xp + um.mission.xpReward : user.xp;
  const newLevel = XP_ENABLED ? Math.floor(Math.sqrt(newXp / 50)) + 1 : user.level;
  await db.user.update({
    where: { id: user.id },
    data: {
      xp: newXp,
      level: newLevel,
      coins: { increment: COINS_ENABLED ? um.mission.coinReward : 0 },
    },
  });

  // Activity record
  await db.activity.create({
    data: {
      userId: user.id,
      type: 'mission',
      title: `ماموریت «${um.mission.title}» تکمیل شد`,
      detail: 'ماموریت روزانه تکمیل شد',
      xp: um.mission.xpReward,
    },
  });

  return NextResponse.json({
    success: true,
    xpEarned: XP_ENABLED ? um.mission.xpReward : 0,
    coinsEarned: COINS_ENABLED ? um.mission.coinReward : 0,
    leveledUp: newLevel > user.level,
    newLevel,
  });
}
