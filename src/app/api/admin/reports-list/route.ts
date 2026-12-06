// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET error reports
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (status) where.status = status;

  const [items, total] = await Promise.all([
    db.questionReport.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        question: { select: { stem: true, id: true } },
        user: { select: { name: true } },
      },
    }),
    db.questionReport.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, pageSize });
}

// PUT: resolve or dismiss report
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, status } = body;
  if (!id || !['open', 'resolved', 'dismissed'].includes(status)) {
    return NextResponse.json({ error: 'id و status معتبر الزامی است' }, { status: 400 });
  }

  const report = await db.questionReport.update({ where: { id }, data: { status } });
  await logAdminAction(check.user.id, check.user.name, status, 'questionReport', id);
  return NextResponse.json({ success: true, item: report });
}
