// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';
import { getDefaultUser } from '@/lib/auth';

export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';

  // Global flashcards (no userId — but the model requires userId, so we use the default admin's)
  const user = await getDefaultUser();
  const where: any = { isGlobal: true };
  if (q) where.OR = [{ front: { contains: q } }, { back: { contains: q } }];

  const items = await db.flashcard.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { front, back, isGlobal } = body;
  if (!front || !back) return NextResponse.json({ error: 'front و back الزامی است' }, { status: 400 });

  // Global cards use the admin's userId but are visible to all
  const item = await db.flashcard.create({
    data: { userId: check.user.id, front, back, isGlobal: isGlobal ?? true, ease: 2.5, interval: 0, repetitions: 0 },
  });
  await logAdminAction(check.user.id, check.user.name, 'create', 'flashcard', item.id, { front });
  return NextResponse.json({ success: true, item });
}

export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, front, back, isGlobal } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  const item = await db.flashcard.update({ where: { id }, data: { front, back, isGlobal } });
  await logAdminAction(check.user.id, check.user.name, 'update', 'flashcard', id, { front });
  return NextResponse.json({ success: true, item });
}

export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  await db.flashcard.delete({ where: { id } });
  await logAdminAction(check.user.id, check.user.name, 'delete', 'flashcard', id);
  return NextResponse.json({ success: true });
}
