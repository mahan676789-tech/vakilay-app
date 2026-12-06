// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list user's personal flashcards
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const tab = searchParams.get('tab') || 'mine'; // mine | bookmarked

  if (tab === 'mine') {
    const cards = await db.flashcard.findMany({
      where: { userId: user.id, isGlobal: false },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return NextResponse.json({
      cards: cards.map(c => ({
        id: c.id,
        front: c.front,
        back: c.back,
        subjectId: c.subjectId,
        ease: c.ease,
        interval: c.interval,
        repetitions: c.repetitions,
        status: c.status,
        nextReviewAt: c.nextReviewAt,
        createdAt: c.createdAt,
      })),
      total: cards.length,
    });
  }

  // Bookmarked flashcards
  const bookmarks = await db.bookmark.findMany({
    where: { userId: user.id, itemType: 'flashcard' },
    select: { itemId: true },
  });
  const cardIds = bookmarks.map(b => b.itemId);

  const cards = await db.flashcard.findMany({
    where: { id: { in: cardIds } },
    take: 50,
  });

  return NextResponse.json({
    cards: cards.map(c => ({
      id: c.id,
      front: c.front,
      back: c.back,
      subjectId: c.subjectId,
      isGlobal: c.isGlobal,
    })),
    total: cards.length,
  });
}

// POST: update or delete a personal flashcard
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { action, cardId, data } = body;

  if (action === 'delete' && cardId) {
    const card = await db.flashcard.findUnique({ where: { id: cardId } });
    if (!card || card.userId !== user.id) {
      return NextResponse.json({ error: 'not found' }, { status: 404 });
    }
    await db.flashcard.delete({ where: { id: cardId } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && cardId) {
    const card = await db.flashcard.findUnique({ where: { id: cardId } });
    if (!card || card.userId !== user.id) {
      return NextResponse.json({ error: 'not found' }, { status: 404 });
    }
    const updated = await db.flashcard.update({
      where: { id: cardId },
      data: {
        front: data.front,
        back: data.back,
        subjectId: data.subjectId || null,
      },
    });
    return NextResponse.json({ success: true, card: updated });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
