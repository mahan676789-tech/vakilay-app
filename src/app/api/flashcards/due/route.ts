// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: get flashcards due for review today
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const now = new Date();

  // Get user's personal cards + global cards (need to check if global card has a user-specific review state)
  // For global cards, we create a personal copy on first review
  // For now, treat global cards as having default SRS state

  const [personalCards, globalCards] = await Promise.all([
    db.flashcard.findMany({
      where: {
        userId: user.id,
        isGlobal: false,
        nextReviewAt: { lte: now },
      },
      orderBy: { nextReviewAt: 'asc' },
      take: 50,
    }),
    db.flashcard.findMany({
      where: { isGlobal: true },
      take: 50,
    }),
  ]);

  // For global cards, check if user has a personal review record
  // If not, they're "new" (due now). If they have one, use that state.
  const globalCardIds = globalCards.map(c => c.id);
  const reviewedGlobals = await db.flashcard.findMany({
    where: {
      userId: user.id,
      isGlobal: false,
      // Check if user already has a copy of these global cards
      // We use a naming convention: originalGlobalId stored in a field
    },
  });

  // Simpler approach: global cards that haven't been reviewed by this user are "due"
  // We'll track reviewed global cards by creating a personal copy when first reviewed
  const reviewedGlobalIds = new Set(
    reviewedGlobals
      .filter(c => c.front && c.back) // just get all personal cards
      .map(c => c.front + '|' + c.back) // match by content
  );

  // Global cards not yet seen by user are "new" (due now)
  const dueGlobals = globalCards.filter(g =>
    !reviewedGlobalIds.has(g.front + '|' + g.back)
  );

  // Personal cards due are already filtered by nextReviewAt
  const allDue = [
    ...personalCards.map(c => ({ ...c, isNew: false })),
    ...dueGlobals.map(c => ({ ...c, isNew: true, userId: user.id })),
  ];

  return NextResponse.json({
    cards: allDue.map(c => ({
      id: c.id,
      front: c.front,
      back: c.back,
      subjectId: c.subjectId,
      isGlobal: c.isGlobal,
      isNew: c.isNew,
      ease: c.ease,
      interval: c.interval,
      repetitions: c.repetitions,
    })),
    total: allDue.length,
  });
}
