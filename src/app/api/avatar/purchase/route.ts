import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { COINS_ENABLED } from '@/lib/xp-config';

// POST: purchase an avatar item with coins
// Body: { itemId: string }
export async function POST(req: Request) {
  // فروشگاه آواتار حذف شده و سکه غیرفعال است: خرید مجاز نیست.
  if (!COINS_ENABLED) return NextResponse.json({ error: 'این قابلیت غیرفعال است' }, { status: 404 });
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { itemId } = body;
  if (!itemId) return NextResponse.json({ error: 'itemId required' }, { status: 400 });

  const item = await db.avatarItem.findUnique({ where: { id: itemId } });
  if (!item) return NextResponse.json({ error: 'item not found' }, { status: 404 });

  // Check if seasonal item expired
  if (item.isSeasonal && item.seasonEnd && item.seasonEnd < new Date()) {
    return NextResponse.json({ error: 'این آیتم فصلی منقضی شده است' }, { status: 400 });
  }

  // Check if already owned
  const existing = await db.userAvatarItem.findUnique({
    where: { userId_avatarItemId: { userId: user.id, avatarItemId: itemId } },
  });
  if (existing) {
    return NextResponse.json({ error: 'این آیتم را قبلاً خریده‌اید', alreadyOwned: true }, { status: 400 });
  }

  // Check if user has enough coins
  if (user.coins < item.price) {
    return NextResponse.json(
      { error: 'سکه کافی ندارید', need: item.price - user.coins },
      { status: 400 },
    );
  }

  // Deduct coins and create ownership record
  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: { coins: { decrement: item.price } },
    }),
    db.userAvatarItem.create({
      data: {
        userId: user.id,
        avatarItemId: itemId,
        isEquipped: false,
      },
    }),
  ]);

  // Log activity
  await db.activity.create({
    data: {
      userId: user.id,
      type: 'badge', // reuse badge type for purchase
      title: `خرید آیتم: ${item.name}`,
      detail: `${item.type} · ${item.rarity}`,
      xp: 0,
    },
  }).catch(() => {});

  const updatedUser = await db.user.findUnique({ where: { id: user.id } });

  return NextResponse.json({
    success: true,
    itemId: item.id,
    name: item.name,
    coinsSpent: item.price,
    coinsRemaining: updatedUser?.coins || 0,
  });
}
