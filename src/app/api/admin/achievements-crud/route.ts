// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });
  const items = await db.achievement.findMany({ orderBy: [{ tier: 'asc' }, { title: 'asc' }] });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { slug, title, description, icon, tier, requirement, requirementValue, xpReward } = body;
  if (!slug || !title || !requirement) {
    return NextResponse.json({ error: 'slug، title و requirement الزامی است' }, { status: 400 });
  }

  const item = await db.achievement.create({
    data: {
      slug, title, description: description || '',
      icon: icon || 'star', tier: tier || 'bronze',
      requirement, requirementValue: requirementValue || 1,
      xpReward: xpReward || 50,
    },
  });
  await logAdminAction(check.user.id, check.user.name, 'create', 'achievement', item.id, { title });
  return NextResponse.json({ success: true, item });
}

export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });
  if (data.requirementValue) data.requirementValue = parseInt(data.requirementValue, 10);
  if (data.xpReward) data.xpReward = parseInt(data.xpReward, 10);

  const item = await db.achievement.update({ where: { id }, data });
  await logAdminAction(check.user.id, check.user.name, 'update', 'achievement', id, data);
  return NextResponse.json({ success: true, item });
}

export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  await db.achievement.delete({ where: { id } });
  await logAdminAction(check.user.id, check.user.name, 'delete', 'achievement', id);
  return NextResponse.json({ success: true });
}
