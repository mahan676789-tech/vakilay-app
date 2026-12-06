// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin } from '@/lib/admin';

// GET: list import history with filters
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const dataType = searchParams.get('type') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (dataType) where.dataType = dataType;

  const [items, total] = await Promise.all([
    db.importHistory.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.importHistory.count({ where }),
  ]);

  return NextResponse.json({
    items: items.map(h => ({
      ...h,
      errors: h.errors ? JSON.parse(h.errors) : [],
      importedIds: h.importedIds ? JSON.parse(h.importedIds) : [],
    })),
    total, page, pageSize,
  });
}

// GET single history item's errors as downloadable file
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  const history = await db.importHistory.findUnique({ where: { id } });
  if (!history) return NextResponse.json({ error: 'یافت نشد' }, { status: 404 });

  const errors = history.errors ? JSON.parse(history.errors) : [];
  if (errors.length === 0) {
    return NextResponse.json({ error: 'هیچ خطایی ثبت نشده' }, { status: 400 });
  }

  // Build CSV of errors
  let csv = '\uFEFF'; // BOM
  csv += 'ردیف,دلیل خطا\r\n';
  for (const e of errors) {
    const reason = String(e.reason).replace(/"/g, '""');
    csv += `${e.row},"${reason}"\r\n`;
  }

  const filename = `vakilo-import-errors-${history.dataType}-${history.id.slice(0, 8)}.csv`;
  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
