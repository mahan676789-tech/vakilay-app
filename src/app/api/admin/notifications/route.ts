// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: list notifications
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const [items, total] = await Promise.all([
    db.notification.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    db.notification.count(),
  ]);

  return NextResponse.json({ items, total, page, pageSize });
}

// POST: send notification (broadcast or to specific user)
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { userId, title, message, type } = body;

  if (!title || !message) {
    return NextResponse.json({ error: 'title و message الزامی است' }, { status: 400 });
  }

  if (userId) {
    // Send to single user
    const notif = await db.notification.create({
      data: { userId, title, message, type: type || 'info' },
    });
    await logAdminAction(check.user.id, check.user.name, 'send_notification', 'notification', notif.id, { userId, title });
    return NextResponse.json({ success: true, item: notif, sentTo: 'single' });
  } else {
    // Broadcast to all users
    const users = await db.user.findMany({ select: { id: true } });
    const notifications = await Promise.all(
      users.map(u => db.notification.create({
        data: { userId: u.id, title, message, type: type || 'info' },
      }))
    );
    await logAdminAction(check.user.id, check.user.name, 'broadcast_notification', 'notification', undefined, { count: notifications.length, title });
    return NextResponse.json({ success: true, count: notifications.length, sentTo: 'all' });
  }
}
