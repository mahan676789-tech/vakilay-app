// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: current avatar state (equipped items + owned items)
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const userItems = await db.userAvatarItem.findMany({
    where: { userId: user.id },
    include: { avatarItem: true },
  });

  const equippedByType: Record<string, any> = {};
  const owned: any[] = [];

  for (const ui of userItems) {
    const item = {
      id: ui.avatarItem.id,
      slug: ui.avatarItem.slug,
      name: ui.avatarItem.name,
      type: ui.avatarItem.type,
      rarity: ui.avatarItem.rarity,
      icon: ui.avatarItem.icon,
      color: ui.avatarItem.color,
      shape: ui.avatarItem.shape,
      price: ui.avatarItem.price,
      isSeasonal: ui.avatarItem.isSeasonal,
      seasonEnd: ui.avatarItem.seasonEnd,
      equipped: ui.isEquipped,
      purchasedAt: ui.purchasedAt,
    };
    owned.push(item);
    if (ui.isEquipped) {
      equippedByType[ui.avatarItem.type] = item;
    }
  }

  return NextResponse.json({
    equipped: {
      background: equippedByType.background || null,
      body: equippedByType.body || null,
      outfit: equippedByType.outfit || null,
      accessory: equippedByType.accessory || null,
    },
    owned,
    ownedCount: owned.length,
    equippedCount: Object.keys(equippedByType).length,
  });
}
