// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: flashcard review dashboard - retention rate, weekly chart, due count
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const now = new Date();

  // Count due cards today
  const dueToday = await db.flashcard.count({
    where: {
      userId: user.id,
      isGlobal: false,
      nextReviewAt: { lte: now },
    },
  });

  // Total personal cards
  const totalCards = await db.flashcard.count({
    where: { userId: user.id, isGlobal: false },
  });

  // Cards by status
  const [learning, review, mastered] = await Promise.all([
    db.flashcard.count({ where: { userId: user.id, isGlobal: false, status: 'learning' } }),
    db.flashcard.count({ where: { userId: user.id, isGlobal: false, status: 'review' } }),
    db.flashcard.count({ where: { userId: user.id, isGlobal: false, status: 'mastered' } }),
  ]);

  // Retention rate: cards with repetitions > 0 and last review correct
  // We approximate: cards with ease >= 2.0 and repetitions >= 1
  const remembered = await db.flashcard.count({
    where: {
      userId: user.id,
      isGlobal: false,
      repetitions: { gte: 1 },
      ease: { gte: 2.0 },
    },
  });
  const retentionRate = totalCards > 0 ? Math.round((remembered / totalCards) * 100) : 0;

  // Weekly review forecast: cards due in next 7 days
  const forecast: Array<{ date: string; count: number }> = [];
  for (let i = 0; i < 7; i++) {
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    dayStart.setDate(dayStart.getDate() + i);
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);

    const count = await db.flashcard.count({
      where: {
        userId: user.id,
        isGlobal: false,
        nextReviewAt: { gte: dayStart, lt: dayEnd },
      },
    });
    forecast.push({ date: dayStart.toISOString().slice(0, 10), count });
  }

  return NextResponse.json({
    dueToday,
    totalCards,
    learning,
    review,
    mastered,
    retentionRate,
    forecast,
  });
}
