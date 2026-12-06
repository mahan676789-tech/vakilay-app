// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const [badges, userBadges] = await Promise.all([
    db.badge.findMany({ orderBy: { title: 'asc' } }),
    db.userBadge.findMany({
      where: { userId: user.id },
      include: { badge: true },
    }),
  ]);

  const earnedMap = new Map(userBadges.map((ub) => [ub.badgeId, ub.earnedAt]));

  return NextResponse.json({
    badges: badges.map((b) => ({
      id: b.id,
      slug: b.slug,
      title: b.title,
      description: b.description,
      icon: b.icon,
      color: b.color,
      tier: b.tier || 'bronze',
      requirement: b.requirement,
      requirementValue: b.requirementValue,
      xpReward: b.xpReward || 50,
      earnedAt: earnedMap.get(b.id) || null,
      isEarned: earnedMap.has(b.id),
    })),
    totalEarned: userBadges.length,
    totalBadges: badges.length,
  });
}
