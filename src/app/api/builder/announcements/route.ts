// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkBuilder, logAdminAction } from '@/lib/builder';

// GET: list all announcements
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const announcements = await db.announcement.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  return NextResponse.json({ announcements });
}

// POST: create / update / delete announcement
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.announcement.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete_announcement', 'announcement', id);
    return NextResponse.json({ success: true });
  }

  if (action === 'toggle' && id) {
    const ann = await db.announcement.findUnique({ where: { id } });
    if (!ann) return NextResponse.json({ error: 'not found' }, { status: 404 });
    const updated = await db.announcement.update({ where: { id }, data: { isActive: !ann.isActive } });
    return NextResponse.json({ success: true, isActive: updated.isActive });
  }

  if (action === 'update' && id) {
    const updated = await db.announcement.update({
      where: { id },
      data: {
        title: data.title,
        message: data.message,
        type: data.type,
        examType: data.examType,
        year: data.year || null,
        category: data.category,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      },
    });
    return NextResponse.json({ success: true, announcement: updated });
  }

  // Create new
  const created = await db.announcement.create({
    data: {
      title: data.title,
      message: data.message,
      type: data.type || 'info',
      examType: data.examType || 'general',
      year: data.year || null,
      category: data.category || 'عمومی',
      isActive: data.isActive !== false,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    },
  });
  await logAdminAction(check.user.id, check.user.name, 'create_announcement', 'announcement', created.id, { title: data.title });
  return NextResponse.json({ success: true, announcement: created });
}
