// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });
  const items = await db.dailyMission.findMany({ orderBy: { type: 'asc' } });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { slug, title, description, icon, color, type, target, xpReward, coinReward } = body;
  if (!slug || !title || !type || !target) {
    return NextResponse.json({ error: 'slug، title، type و target الزامی است' }, { status: 400 });
  }
  try {
    const item = await db.dailyMission.create({
      data: { slug, title, description: description || '', icon: icon || 'target', color: color || 'amber', type, target: parseInt(target, 10), xpReward: xpReward || 30, coinReward: coinReward || 5 },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'dailyMission', item.id, { title });
    return NextResponse.json({ success: true, item });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });
  if (data.target) data.target = parseInt(data.target, 10);
  if (data.xpReward) data.xpReward = parseInt(data.xpReward, 10);
  if (data.coinReward) data.coinReward = parseInt(data.coinReward, 10);

  try {
    const item = await db.dailyMission.update({ where: { id }, data });
    await logAdminAction(check.user.id, check.user.name, 'update', 'dailyMission', id, data);
    return NextResponse.json({ success: true, item });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  try {
    await db.dailyMission.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete', 'dailyMission', id);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
