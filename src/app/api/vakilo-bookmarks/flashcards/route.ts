// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list user's bookmarked flashcards (from Bookmark model with itemType='flashcard')
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const subjectFilter = searchParams.get('subject');
  const search = searchParams.get('q');

  const bookmarks = await db.bookmark.findMany({
    where: { userId: user.id, itemType: 'flashcard' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      itemId: true,
      note: true,
      createdAt: true,
    },
  });

  const cardIds = bookmarks.map((b) => b.itemId);
  if (cardIds.length === 0) {
    return NextResponse.json({ cards: [], count: 0 });
  }

  const cards = await db.flashcard.findMany({
    where: { id: { in: cardIds } },
  });

  // Fetch subjects in a separate query (Flashcard doesn't have a direct subject relation)
  const subjectIds = Array.from(new Set(cards.map((c) => c.subjectId).filter(Boolean))) as string[];
  const subjects = subjectIds.length > 0
    ? await db.subject.findMany({
        where: { id: { in: subjectIds } },
        select: { id: true, title: true, slug: true, color: true, icon: true },
      })
    : [];
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  // Build a map for quick lookup
  const cardMap = new Map(cards.map((c) => [c.id, c]));

  let mapped = bookmarks
    .map((b) => {
      const card = cardMap.get(b.itemId);
      if (!card) return null;
      const subject = card.subjectId ? subjectMap.get(card.subjectId) || null : null;
      return {
        bookmarkId: b.id,
        cardId: card.id,
        front: card.front,
        back: card.back,
        subjectId: card.subjectId,
        subject,
        ease: card.ease,
        interval: card.interval,
        repetitions: card.repetitions,
        status: card.status,
        nextReviewAt: card.nextReviewAt,
        isGlobal: card.isGlobal,
        note: b.note,
        bookmarkedAt: b.createdAt,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Filter by subject
  if (subjectFilter) {
    mapped = mapped.filter((c) => c.subject?.slug === subjectFilter);
  }

  // Search on front/back/note
  if (search) {
    const q = search.trim();
    mapped = mapped.filter((c) =>
      c.front.includes(q) ||
      c.back.includes(q) ||
      (c.note || '').includes(q)
    );
  }

  return NextResponse.json({ cards: mapped, count: mapped.length });
}

// POST: toggle bookmark for a flashcard
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { cardId, action, note } = body;

  if (!cardId) return NextResponse.json({ error: 'cardId required' }, { status: 400 });

  if (action === 'remove') {
    await db.bookmark.deleteMany({
      where: { userId: user.id, itemType: 'flashcard', itemId: cardId },
    });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  const existing = await db.bookmark.findFirst({
    where: { userId: user.id, itemType: 'flashcard', itemId: cardId },
  });

  if (existing) {
    await db.bookmark.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  await db.bookmark.create({
    data: { userId: user.id, itemType: 'flashcard', itemId: cardId, note: note || null },
  });
  return NextResponse.json({ success: true, bookmarked: true });
}

// PUT: update note on flashcard bookmark
export async function PUT(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { cardId, note } = body;
  if (!cardId) return NextResponse.json({ error: 'cardId required' }, { status: 400 });

  const existing = await db.bookmark.findFirst({
    where: { userId: user.id, itemType: 'flashcard', itemId: cardId },
  });

  if (!existing) {
    return NextResponse.json({ error: 'bookmark not found' }, { status: 404 });
  }

  await db.bookmark.update({
    where: { id: existing.id },
    data: { note: note || null },
  });

  return NextResponse.json({ success: true, note: note || null });
}
