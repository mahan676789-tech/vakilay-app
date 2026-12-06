import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

/**
 * POST /api/weak-points/resolve
 * body: { id } | { topicId } — رفع نقطهٔ ضعف (کاربر مرورش کرد)
 */
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as { id?: string; topicId?: string };
  if (body.id) {
    await db.weakPoint.updateMany({
      where: { id: body.id, userId: user.id },
      data: { resolved: true, resolvedAt: new Date() },
    });
  } else if (body.topicId) {
    await db.weakPoint.updateMany({
      where: { topicId: body.topicId, userId: user.id, resolved: false },
      data: { resolved: true, resolvedAt: new Date() },
    });
  } else {
    return NextResponse.json({ error: 'id or topicId required' }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}
