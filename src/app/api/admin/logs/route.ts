// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin } from '@/lib/admin';

export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const action = searchParams.get('action') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '50', 10));

  const where: any = {};
  if (action) where.action = action;
  if (q) {
    where.OR = [
      { adminName: { contains: q } },
      { entityType: { contains: q } },
      { action: { contains: q } },
    ];
  }

  const [items, total] = await Promise.all([
    db.adminLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.adminLog.count({ where }),
  ]);

  // Distinct actions for filter dropdown
  const distinctActions = await db.adminLog.findMany({
    distinct: ['action'],
    select: { action: true },
  });

  return NextResponse.json({
    items,
    total, page, pageSize,
    actions: distinctActions.map(a => a.action),
  });
}
