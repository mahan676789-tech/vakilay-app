// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: get review statistics
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000);

  const [
    totalItems,
    dueToday,
    dueTomorrow,
    learnedItems,
    learningItems,
    relearningItems,
  ] = await Promise.all([
    db.reviewItem.count({ where: { userId: user.id } }),
    db.reviewItem.count({ where: { userId: user.id, nextReviewAt: { lte: now } } }),
    db.reviewItem.count({ where: { userId: user.id, nextReviewAt: { gt: now, lte: tomorrow } } }),
    db.reviewItem.count({ where: { userId: user.id, status: 'review' } }),
    db.reviewItem.count({ where: { userId: user.id, status: 'learning' } }),
    db.reviewItem.count({ where: { userId: user.id, status: 'relearning' } }),
  ]);

  // Calculate retention rate (correct answers in last 7 days)
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);
  const recentReviews = await db.reviewItem.findMany({
    where: {
      userId: user.id,
      lastReviewAt: { gte: sevenDaysAgo },
    },
    select: { repetitions: true, lapses: true },
  });

  let totalReviews = 0;
  let successfulReviews = 0;
  for (const item of recentReviews) {
    totalReviews += item.repetitions + item.lapses;
    successfulReviews += item.repetitions;
  }
  const retentionRate = totalReviews > 0 ? Math.round((successfulReviews / totalReviews) * 100) : 0;

  // Forecast: items due in next 7 days
  const sevenDaysLater = new Date(now.getTime() + 7 * 86400000);
  const upcomingReviews = await db.reviewItem.findMany({
    where: {
      userId: user.id,
      nextReviewAt: { gte: now, lte: sevenDaysLater },
    },
    select: { nextReviewAt: true },
  });

  const forecast: Record<string, number> = {};
  for (const item of upcomingReviews) {
    const dayKey = item.nextReviewAt.toISOString().slice(0, 10);
    forecast[dayKey] = (forecast[dayKey] || 0) + 1;
  }

  return NextResponse.json({
    totalItems,
    dueToday,
    dueTomorrow,
    learnedItems,
    learningItems,
    relearningItems,
    retentionRate,
    forecast: Object.entries(forecast)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  });
}
