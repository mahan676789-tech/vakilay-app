// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const lawSlug = searchParams.get('lawSlug') || '';
  const category = searchParams.get('category') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (q) {
    where.OR = [{ content: { contains: q } }, { title: { contains: q } }, { articleNumber: { contains: q } }];
  }
  if (lawSlug) where.lawSlug = lawSlug;
  if (category) where.category = category;

  const [items, total] = await Promise.all([
    db.legalDocument.findMany({
      where,
      orderBy: [{ lawSlug: 'asc' }, { articleNumber: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.legalDocument.count({ where }),
  ]);

  const allLaws = await db.legalDocument.groupBy({
    by: ['lawSlug', 'lawTitle'],
    _count: { id: true },
    orderBy: { lawSlug: 'asc' },
  });

  const allCategories = await db.legalDocument.groupBy({
    by: ['category'],
    _count: { id: true },
    where: { category: { not: null } },
    orderBy: { category: 'asc' },
  });

  return NextResponse.json({
    items,
    total, page, pageSize,
    laws: allLaws.map(l => ({ slug: l.lawSlug, title: l.lawTitle, count: l._count.id })),
    categories: allCategories.map(c => ({ name: c.category, count: c._count.id })),
  });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { lawSlug, lawTitle, articleNumber, title, content, category, tags } = body;

  if (!lawSlug || !lawTitle || !articleNumber || !content) {
    return NextResponse.json({ error: 'قانون، شماره ماده و متن الزامی است' }, { status: 400 });
  }

  try {
    const doc = await db.legalDocument.create({
      data: { lawSlug, lawTitle, articleNumber, title: title || null, content, category: category || null, tags: tags || null },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'legalDocument', doc.id, { lawTitle, articleNumber });
    return NextResponse.json({ success: true, item: doc });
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

  try {
    const doc = await db.legalDocument.update({ where: { id }, data });
    await logAdminAction(check.user.id, check.user.name, 'update', 'legalDocument', id, data);
    return NextResponse.json({ success: true, item: doc });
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
    await db.legalDocument.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete', 'legalDocument', id);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
