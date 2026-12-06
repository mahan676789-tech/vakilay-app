import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

/**
 * GET /api/checkpoints?topicId=X
 * نقطه‌های کنترلی یک مبحث + آخرین نتیجهٔ کاربر برای هرکدام
 */
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const topicId = searchParams.get('topicId') || '';
  if (!topicId) return NextResponse.json({ error: 'topicId required' }, { status: 400 });

  const cps = await db.checkpoint.findMany({
    where: { topicId },
    orderBy: { order: 'asc' },
  });

  const ids = cps.map((c) => c.id);
  const results = ids.length
    ? await db.checkpointResult.findMany({
        where: { userId: user.id, checkpointId: { in: ids } },
        orderBy: { createdAt: 'desc' },
      })
    : [];

  const latest = new Map<string, { score: number; total: number; passed: boolean }>();
  for (const r of results) {
    if (!latest.has(r.checkpointId)) {
      latest.set(r.checkpointId, { score: r.score, total: r.total, passed: r.passed });
    }
  }

  const checkpoints = cps.map((c) => {
    let payload: unknown = {};
    try {
      payload = JSON.parse(c.payload);
    } catch { payload = {}; }
    return {
      id: c.id,
      order: c.order,
      title: c.title,
      station: c.station,
      payload,
      myResult: latest.get(c.id) || null,
    };
  });

  return NextResponse.json({
    checkpoints,
    total: checkpoints.length,
    done: checkpoints.filter((c) => c.myResult).length,
  });
}
