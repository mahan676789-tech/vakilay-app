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

// GET: list all badges
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const badges = await db.badge.findMany({
    orderBy: [{ tier: 'asc' }, { title: 'asc' }],
    include: { _count: { select: { userBadges: true } } },
  });

  return NextResponse.json({
    badges: badges.map((b) => ({
      id: b.id,
      slug: b.slug,
      title: b.title,
      description: b.description,
      icon: b.icon,
      color: b.color,
      tier: b.tier,
      requirement: b.requirement,
      requirementValue: b.requirementValue,
      xpReward: b.xpReward,
      earnedCount: b._count.userBadges,
    })),
  });
}

// POST: create / update / delete a badge
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.badge.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.badge.update({
      where: { id },
      data: {
        slug: data.slug,
        title: data.title,
        description: data.description,
        icon: data.icon,
        color: data.color,
        tier: data.tier,
        requirement: data.requirement,
        requirementValue: data.requirementValue,
        xpReward: data.xpReward,
      },
    });
    return NextResponse.json({ success: true, badge: updated });
  }

  const created = await db.badge.create({
    data: {
      slug: data.slug,
      title: data.title,
      description: data.description,
      icon: data.icon || 'sparkles',
      color: data.color || 'emerald',
      tier: data.tier || 'bronze',
      requirement: data.requirement || '',
      requirementValue: data.requirementValue || 1,
      xpReward: data.xpReward || 50,
    },
  });
  return NextResponse.json({ success: true, badge: created });
}
