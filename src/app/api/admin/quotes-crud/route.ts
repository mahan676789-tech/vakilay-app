// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });
  const items = await db.motivationalQuote.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { text, author, isActive, category } = body;
  if (!text) return NextResponse.json({ error: 'text الزامی است' }, { status: 400 });

  const item = await db.motivationalQuote.create({
    data: { text, author: author || null, isActive: isActive ?? true, category: category || null },
  });
  await logAdminAction(check.user.id, check.user.name, 'create', 'motivationalQuote', item.id, { text });
  return NextResponse.json({ success: true, item });
}

export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  const item = await db.motivationalQuote.update({ where: { id }, data });
  await logAdminAction(check.user.id, check.user.name, 'update', 'motivationalQuote', id, data);
  return NextResponse.json({ success: true, item });
}

export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  await db.motivationalQuote.delete({ where: { id } });
  await logAdminAction(check.user.id, check.user.name, 'delete', 'motivationalQuote', id);
  return NextResponse.json({ success: true });
}
