import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateWeeklyStat, updateMissionProgress } from '@/lib/auth';

// POST: submit a review (with quality rating 0-5)
// Quality: 0=again, 1=hard, 2=hard, 3=good, 4=easy, 5=perfect
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, quality, isCorrect } = body;

  if (!questionId || typeof quality !== 'number') {
    return NextResponse.json({ error: 'questionId and quality required' }, { status: 400 });
  }

  // Get or create review item
  let item = await db.reviewItem.findUnique({
    where: { userId_questionId: { userId: user.id, questionId } },
  });

  if (!item) {
    item = await db.reviewItem.create({
      data: {
        userId: user.id,
        questionId,
        ease: 2.5,
        interval: 0,
        repetitions: 0,
        lapses: 0,
        status: 'learning',
        nextReviewAt: new Date(),
      },
    });
  }

  // SM-2 algorithm
  let ease = item.ease;
  let interval = item.interval;
  let repetitions = item.repetitions;
  let lapses = item.lapses;
  let status = item.status;

  if (quality >= 3) {
    // Correct response
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * ease);
    }
    repetitions++;
    status = 'review';
    // Update ease factor
    ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ease < 1.3) ease = 1.3;
  } else {
    // Incorrect response (lapse)
    repetitions = 0;
    interval = 1;
    lapses++;
    status = 'relearning';
    // Reduce ease factor
    ease = Math.max(1.3, ease - 0.2);
  }

  // Calculate next review date
  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);

  // Update review item
  await db.reviewItem.update({
    where: { id: item.id },
    data: {
      ease,
      interval,
      repetitions,
      lapses,
      status,
      nextReviewAt,
      lastReviewAt: new Date(),
    },
  });

  // Award XP for reviewing
  const xpEarned = isCorrect ? 5 : 2;
  await addXp(user.id, xpEarned);
  await updateWeeklyStat(user.id, {
    correctCount: isCorrect ? 1 : 0,
    questionsAns: 1,
  });

  // Update mission progress
  await updateMissionProgress(user.id, { type: 'correct_count', amount: isCorrect ? 1 : 0 });
  await updateMissionProgress(user.id, { type: 'xp_today', amount: xpEarned });

  return NextResponse.json({
    success: true,
    nextInterval: interval,
    nextReviewAt,
    status,
    ease,
    repetitions,
    lapses,
    xpEarned,
  });
}
