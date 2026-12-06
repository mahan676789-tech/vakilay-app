import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

/**
 * GET /api/unfinished — v13 «ادامهٔ ناتمام‌ها» (اثر زایگارنیک — lawsofux)
 * نقطه‌های کنترلی پاس‌نشده + درس‌های نیمه‌خوانده، برای بالا آوردن بازگشت کاربر
 */
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  /* نقطه‌های کنترلی که هنوز «پاس» نشده‌اند (بدون نتیجه یا با نمرهٔ زیر حد) */
  const cps = await db.checkpoint.findMany({
    orderBy: { createdAt: 'desc' },
    take: 60,
    include: {
      topic: { include: { subject: { select: { title: true } } } },
      results: { where: { userId: user.id }, select: { passed: true } },
    },
  });
  const checkpoints = cps
    .filter((c) => !c.results.some((r) => r.passed))
    .slice(0, 5)
    .map((c) => ({
      id: c.id,
      title: c.title,
      station: c.station,
      topicId: c.topicId,
      topicTitle: c.topic?.title || '',
      subjectTitle: c.topic?.subject?.title || '',
    }));

  /* درس‌های شروع‌شده ولی کامل‌نخوانده — نیمه‌تمام‌ها اول */
  const progresses = await db.topicProgress.findMany({
    where: {
      userId: user.id,
      isRead: false,
      OR: [{ totalAnswered: { gt: 0 } }, { masteryLevel: { gt: 0 } }],
    },
    orderBy: { lastAttemptAt: 'desc' },
    take: 5,
    include: { topic: { include: { subject: { select: { title: true } } } } },
  });
  const halfReadTopics = progresses.map((p) => ({
    topicId: p.topicId,
    title: p.topic?.title || '',
    subjectTitle: p.topic?.subject?.title || '',
    masteryLevel: p.masteryLevel,
  }));

  return NextResponse.json({ checkpoints, halfReadTopics });
}
