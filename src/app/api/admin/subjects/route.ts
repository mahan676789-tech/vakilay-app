// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: list subjects with pagination + search
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (q) {
    where.OR = [
      { title: { contains: q } },
      { slug: { contains: q } },
      { description: { contains: q } },
    ];
  }

  const [items, total] = await Promise.all([
    db.subject.findMany({
      where,
      orderBy: { order: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { topics: true } } },
    }),
    db.subject.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, pageSize });
}

// POST: create new subject
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { slug, title, description, icon, color, order } = body;

  if (!slug || !title) {
    return NextResponse.json({ error: 'slug و title الزامی است' }, { status: 400 });
  }

  try {
    const subject = await db.subject.create({
      data: {
        slug, title,
        description: description || '',
        icon: icon || 'scale',
        color: color || 'emerald',
        order: order || 0,
      },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'subject', subject.id, { title });
    return NextResponse.json({ success: true, item: subject });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'خطا در ایجاد' }, { status: 400 });
  }
}

// PUT: update
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  try {
    const subject = await db.subject.update({ where: { id }, data });
    await logAdminAction(check.user.id, check.user.name, 'update', 'subject', id, data);
    return NextResponse.json({ success: true, item: subject });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// DELETE
export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  try {
    await db.subject.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete', 'subject', id);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
