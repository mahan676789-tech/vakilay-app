// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list all avatar items, with ownership status for the current user
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const typeFilter = searchParams.get('type'); // background | body | outfit | accessory
  const includeExpired = searchParams.get('includeExpired') === 'true';

  const now = new Date();
  const where: any = {};
  if (typeFilter) where.type = typeFilter;
  // Hide expired seasonal items unless explicitly requested
  if (!includeExpired) {
    where.OR = [
      { isSeasonal: false },
      { isSeasonal: true, seasonEnd: { gte: now } },
    ];
  }

  const items = await db.avatarItem.findMany({
    where,
    orderBy: [
      { type: 'asc' },
      { price: 'asc' },
    ],
  });

  // Fetch user's owned items and equipped items
  const userItems = await db.userAvatarItem.findMany({
    where: { userId: user.id },
    select: { avatarItemId: true, isEquipped: true },
  });
  const ownedSet = new Set(userItems.map(ui => ui.avatarItemId));
  const equippedSet = new Set(userItems.filter(ui => ui.isEquipped).map(ui => ui.avatarItemId));

  return NextResponse.json({
    items: items.map(item => ({
      id: item.id,
      slug: item.slug,
      name: item.name,
      type: item.type,
      price: item.price,
      rarity: item.rarity,
      icon: item.icon,
      color: item.color,
      shape: item.shape,
      isSeasonal: item.isSeasonal,
      seasonEnd: item.seasonEnd,
      owned: ownedSet.has(item.id),
      equipped: equippedSet.has(item.id),
      affordable: user.coins >= item.price,
    })),
    userCoins: user.coins,
    count: items.length,
  });
}
