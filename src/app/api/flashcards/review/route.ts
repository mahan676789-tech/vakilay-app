import { HEARTS_ENABLED } from '@/lib/xp-config';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { calculateNextReview, type Quality, DEFAULT_STATE } from '@/lib/srs';
import { awardXp, bumpStreak, updateMissionProgress, updateLeagueXp, recoverHearts } from '@/lib/gamification';

// POST: review a flashcard with quality rating
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { cardId, quality } = body;

  if (!cardId || ![1, 2, 3].includes(quality)) {
    return NextResponse.json({ error: 'cardId and quality (1-3) required' }, { status: 400 });
  }

  // Find the card
  let card = await db.flashcard.findUnique({ where: { id: cardId } });
  if (!card) return NextResponse.json({ error: 'card not found' }, { status: 404 });

  // If it's a global card, create a personal copy for this user
  if (card.isGlobal && card.userId !== user.id) {
    // Check if user already has a personal copy
    const existing = await db.flashcard.findFirst({
      where: {
        userId: user.id,
        isGlobal: false,
        front: card.front,
        back: card.back,
      },
    });

    if (existing) {
      card = existing;
    } else {
      // Create personal copy with current global card content
      card = await db.flashcard.create({
        data: {
          userId: user.id,
          subjectId: card.subjectId,
          front: card.front,
          back: card.back,
          isGlobal: false,
          ease: 2.5,
          interval: 0,
          repetitions: 0,
          nextReviewAt: new Date(),
        },
      });
    }
  }

  // Calculate next review state
  const currentState = {
    easeFactor: card.ease,
    interval: card.interval,
    repetitions: card.repetitions,
    nextReviewAt: card.nextReviewAt.getTime(),
    lastReviewAt: card.lastReviewAt?.getTime() || null,
  };

  const nextState = calculateNextReview(currentState, quality as Quality);

  // Update card
  const updated = await db.flashcard.update({
    where: { id: card.id },
    data: {
      ease: nextState.easeFactor,
      interval: nextState.interval,
      repetitions: nextState.repetitions,
      lapses: quality === 1 ? { increment: 1 } : undefined,
      status: nextState.repetitions >= 3 ? 'review' : 'learning',
      nextReviewAt: new Date(nextState.nextReviewAt),
      lastReviewAt: new Date(nextState.lastReviewAt || Date.now()),
    },
  });

  // Log time for analytics (estimate ~30 sec per flashcard review)
  try {
    await db.timeLog.create({
      data: {
        userId: user.id,
        subjectId: card.subjectId || null,
        activityType: 'flashcard',
        durationSec: 30,
      },
    });
  } catch {
    // best-effort
  }

  // ===== Gamification: award XP for flashcard review =====
  const xpResult = await awardXp(user.id, 'flashcard_review', { count: 1 });
  await updateMissionProgress(user.id, { type: 'flashcard_count', amount: 1 });
  await bumpStreak(user.id);
  if (xpResult.xpEarned > 0) {
    await updateLeagueXp(user.id, xpResult.xpEarned);
  }

  // Every 10 flashcards reviewed, recover 1 heart
  const heartsThreshold = 10;
  const reviewedCount = await db.flashcard.count({
    where: {
      userId: user.id,
      lastReviewAt: { not: null },
    },
  });
  // Use a simpler approach: every 10th flashcard review session grants a heart
  let heartRecovered = false;
  if (HEARTS_ENABLED && reviewedCount > 0 && reviewedCount % heartsThreshold === 0) {
    const result = await recoverHearts(user.id);
    // Note: recoverHearts is for time-based recovery; here we want to FORCE-add 1 heart
    // Actually, the spec says "تمرین مرور فلش‌کارت ده کارتی یک قلب فوری" — review 10 cards = +1 heart instantly
    // So we need a different function — let's just increment hearts directly
    const refreshed = await db.user.findUnique({ where: { id: user.id } });
    if (refreshed && refreshed.hearts < refreshed.maxHearts) {
      await db.user.update({
        where: { id: user.id },
        data: {
          hearts: { increment: 1 },
          // Reset lastHeartLossAt if hearts are now at max
          lastHeartLossAt: refreshed.hearts + 1 >= refreshed.maxHearts ? null : refreshed.lastHeartLossAt,
        },
      });
      heartRecovered = true;
    }
  }

  return NextResponse.json({
    success: true,
    nextInterval: nextState.interval,
    nextReviewAt: nextState.nextReviewAt,
    repetitions: nextState.repetitions,
    ease: nextState.easeFactor,
    status: updated.status,
    xpEarned: xpResult.xpEarned,
    coinsEarned: xpResult.coinsEarned,
    leveledUp: xpResult.leveledUp,
    levelUps: xpResult.levelUps,
    achievementsUnlocked: xpResult.achievementsUnlocked,
    heartRecovered,
  });
}
