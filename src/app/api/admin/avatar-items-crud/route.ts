// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });
  const items = await db.avatarItem.findMany({ orderBy: [{ type: 'asc' }, { price: 'asc' }] });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { slug, name, type, imageUrl, price, rarity, icon, color, shape, isSeasonal, seasonEnd } = body;
  if (!slug || !name || !type) return NextResponse.json({ error: 'slug، name و type الزامی است' }, { status: 400 });

  const item = await db.avatarItem.create({
    data: {
      slug, name, type,
      imageUrl: imageUrl || '',
      price: price || 0,
      rarity: rarity || 'common',
      icon: icon || null, color: color || null, shape: shape || null,
      isSeasonal: isSeasonal || false,
      seasonEnd: seasonEnd ? new Date(seasonEnd) : null,
    },
  });
  await logAdminAction(check.user.id, check.user.name, 'create', 'avatarItem', item.id, { name });
  return NextResponse.json({ success: true, item });
}

export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });
  if (data.price) data.price = parseInt(data.price, 10);
  if (data.seasonEnd) data.seasonEnd = new Date(data.seasonEnd);

  const item = await db.avatarItem.update({ where: { id }, data });
  await logAdminAction(check.user.id, check.user.name, 'update', 'avatarItem', id, data);
  return NextResponse.json({ success: true, item });
}

export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  await db.avatarItem.delete({ where: { id } });
  await logAdminAction(check.user.id, check.user.name, 'delete', 'avatarItem', id);
  return NextResponse.json({ success: true });
}
