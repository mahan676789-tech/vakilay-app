import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

/**
 * GET /api/weak-points
 * نقاط ضعفِ بازِ کاربر — مرتب بر اساس موعد مرور
 */
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const wps = await db.weakPoint.findMany({
    where: { userId: user.id, resolved: false },
    orderBy: { dueAt: 'asc' },
    take: 50,
  });

  const topicIds = [...new Set(wps.map((w) => w.topicId))];
  const topics = topicIds.length
    ? await db.topic.findMany({
        where: { id: { in: topicIds } },
        select: { id: true, title: true, subject: { select: { title: true, color: true, icon: true } } },
      })
    : [];
  const topicMap = new Map(topics.map((t) => [t.id, t]));

  const items = wps.map((w) => {
    const t = topicMap.get(w.topicId);
    return {
      id: w.id,
      sectionTitle: w.sectionTitle,
      note: w.note,
      dueAt: w.dueAt,
      createdAt: w.createdAt,
      topicId: w.topicId,
      topicTitle: t?.title || 'مبحث',
      subjectTitle: t?.subject?.title || '',
      subjectColor: t?.subject?.color || '',
      subjectIcon: t?.subject?.icon || '',
    };
  });

  return NextResponse.json({ items, count: items.length });
}
