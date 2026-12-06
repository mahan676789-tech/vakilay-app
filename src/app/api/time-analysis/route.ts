// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: time analysis per subject and topic
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // All time logs for user
  const logs = await db.timeLog.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: 'asc' },
  });

  // Group by activity type
  const byActivity: Record<string, number> = {};
  for (const log of logs) {
    byActivity[log.activityType] = (byActivity[log.activityType] || 0) + log.durationSec;
  }

  // Group by subject
  const subjectsMap = new Map<string, { subjectId: string; totalTime: number; lessonTime: number; quizTime: number }>();
  for (const log of logs) {
    if (log.subjectId) {
      if (!subjectsMap.has(log.subjectId)) {
        subjectsMap.set(log.subjectId, { subjectId: log.subjectId, totalTime: 0, lessonTime: 0, quizTime: 0 });
      }
      const entry = subjectsMap.get(log.subjectId)!;
      entry.totalTime += log.durationSec;
      if (log.activityType === 'lesson') entry.lessonTime += log.durationSec;
      if (log.activityType === 'quiz' || log.activityType === 'exam') entry.quizTime += log.durationSec;
    }
  }

  // Fetch subject details
  const subjectIds = Array.from(subjectsMap.keys());
  const subjects = subjectIds.length > 0
    ? await db.subject.findMany({
        where: { id: { in: subjectIds } },
        select: { id: true, title: true, color: true, icon: true },
      })
    : [];

  const subjectsWithTime = subjects.map((s) => {
    const data = subjectsMap.get(s.id)!;
    return {
      ...s,
      totalTimeSec: data.totalTime,
      lessonTimeSec: data.lessonTime,
      quizTimeSec: data.quizTime,
    };
  }).sort((a, b) => b.totalTimeSec - a.totalTimeSec);

  // Group by topic
  const topicsMap = new Map<string, number>();
  for (const log of logs) {
    if (log.topicId) {
      topicsMap.set(log.topicId, (topicsMap.get(log.topicId) || 0) + log.durationSec);
    }
  }

  const topicIds = Array.from(topicsMap.keys());
  const topics = topicIds.length > 0
    ? await db.topic.findMany({
        where: { id: { in: topicIds } },
        select: {
          id: true,
          title: true,
          subject: { select: { title: true, color: true } },
        },
      })
    : [];

  const topicsWithTime = topics.map((t) => ({
    ...t,
    totalTimeSec: topicsMap.get(t.id) || 0,
  })).sort((a, b) => b.totalTimeSec - a.totalTimeSec);

  // Last 7 days trend
  const sevenDaysAgo = new Date(Date.now() - 6 * 86400000);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  const recentLogs = logs.filter((l) => l.createdAt >= sevenDaysAgo);

  const dailyMap = new Map<string, number>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    dailyMap.set(d.toISOString().slice(0, 10), 0);
  }
  for (const log of recentLogs) {
    const day = log.createdAt.toISOString().slice(0, 10);
    dailyMap.set(day, (dailyMap.get(day) || 0) + log.durationSec);
  }

  const dailyTrend = Array.from(dailyMap.entries()).map(([date, sec]) => ({
    date,
    dayName: ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'][new Date(date).getDay()],
    durationSec: sec,
  }));

  // Total time
  const totalSec = logs.reduce((a, l) => a + l.durationSec, 0);

  return NextResponse.json({
    totalSec,
    byActivity,
    subjects: subjectsWithTime,
    topics: topicsWithTime.slice(0, 20), // top 20
    dailyTrend,
    totalLogs: logs.length,
  });
}
