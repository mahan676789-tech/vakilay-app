import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// POST: equip an owned avatar item (and unequip other items of same type)
// Body: { itemId: string }
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { itemId } = body;
  if (!itemId) return NextResponse.json({ error: 'itemId required' }, { status: 400 });

  const item = await db.avatarItem.findUnique({ where: { id: itemId } });
  if (!item) return NextResponse.json({ error: 'item not found' }, { status: 404 });

  // Check ownership
  const userItem = await db.userAvatarItem.findUnique({
    where: { userId_avatarItemId: { userId: user.id, avatarItemId: itemId } },
  });
  if (!userItem) {
    return NextResponse.json({ error: 'این آیتم را ندارید', notOwned: true }, { status: 400 });
  }

  // Unequip all other items of the same type, then equip this one
  // First get all owned items of the same type
  const sameTypeItems = await db.avatarItem.findMany({
    where: { type: item.type },
    select: { id: true },
  });
  const sameTypeIds = sameTypeItems.map(i => i.id);

  await db.$transaction([
    // Unequip all owned items of same type
    db.userAvatarItem.updateMany({
      where: {
        userId: user.id,
        avatarItemId: { in: sameTypeIds },
        isEquipped: true,
      },
      data: { isEquipped: false },
    }),
    // Equip the selected item
    db.userAvatarItem.update({
      where: { id: userItem.id },
      data: { isEquipped: true },
    }),
  ]);

  return NextResponse.json({
    success: true,
    itemId: item.id,
    type: item.type,
    name: item.name,
  });
}
