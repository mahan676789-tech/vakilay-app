// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

async function checkBuilder() {
  const user = await getDefaultUser();
  if (!user) return { error: 'user not found', status: 404 };
  if (!user.isBuilder) return { error: 'دسترسی سازنده ندارید', status: 403 };
  return { user };
}

// GET: list all missions
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const missions = await db.dailyMission.findMany({
    orderBy: { createdAt: 'asc' },
  });

  return NextResponse.json({
    missions: missions.map((m) => ({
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
    })),
  });
}

// POST: create / update / delete a mission
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.dailyMission.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.dailyMission.update({
      where: { id },
      data: {
        slug: data.slug,
        title: data.title,
        description: data.description,
        icon: data.icon,
        color: data.color,
        type: data.type,
        target: data.target,
        xpReward: data.xpReward,
        coinReward: data.coinReward,
      },
    });
    return NextResponse.json({ success: true, mission: updated });
  }

  const created = await db.dailyMission.create({
    data: {
      slug: data.slug,
      title: data.title,
      description: data.description,
      icon: data.icon || 'target',
      color: data.color || 'emerald',
      type: data.type,
      target: data.target,
      xpReward: data.xpReward || 30,
      coinReward: data.coinReward || 5,
    },
  });
  return NextResponse.json({ success: true, mission: created });
}
