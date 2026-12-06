// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET all bookmarks for the user (questions only — flashcards/legal have their own endpoints)
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const subjectFilter = searchParams.get('subject');
  const search = searchParams.get('q');

  const bookmarks = await db.questionBookmark.findMany({
    where: { userId: user.id },
    include: {
      question: {
        include: {
          topic: {
            select: {
              id: true, title: true,
              subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  let mapped = bookmarks.map((b) => ({
    id: b.id,
    questionId: b.questionId,
    note: b.note,
    createdAt: b.createdAt,
    question: {
      id: b.question.id,
      stem: b.question.stem,
      choices: [b.question.choice1, b.question.choice2, b.question.choice3, b.question.choice4],
      correctChoice: b.question.correctChoice,
      explanation: b.question.explanation,
      difficulty: b.question.difficulty,
      year: b.question.year,
      topic: b.question.topic,
    },
  }));

  // Server-side filter by subject slug
  if (subjectFilter) {
    mapped = mapped.filter((b) => b.question.topic?.subject?.slug === subjectFilter);
  }

  // Server-side search on stem, explanation, note
  if (search) {
    const q = search.trim();
    mapped = mapped.filter((b) =>
      b.question.stem.includes(q) ||
      b.question.explanation.includes(q) ||
      (b.note || '').includes(q)
    );
  }

  return NextResponse.json({
    bookmarks: mapped,
    count: mapped.length,
  });
}

// POST: toggle bookmark (add/remove)
// PUT: update note for existing bookmark
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, action, note } = body;

  if (!questionId) return NextResponse.json({ error: 'questionId required' }, { status: 400 });

  if (action === 'remove') {
    await db.questionBookmark.deleteMany({
      where: { userId: user.id, questionId },
    });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  // Add or update
  const existing = await db.questionBookmark.findUnique({
    where: { userId_questionId: { userId: user.id, questionId } },
  });

  if (existing) {
    // Toggle off
    await db.questionBookmark.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  // Create new bookmark
  await db.questionBookmark.create({
    data: {
      userId: user.id,
      questionId,
      note: note || null,
    },
  });

  return NextResponse.json({ success: true, bookmarked: true });
}

// PUT: update note only (don't toggle bookmark)
export async function PUT(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, note } = body;

  if (!questionId) return NextResponse.json({ error: 'questionId required' }, { status: 400 });

  const existing = await db.questionBookmark.findUnique({
    where: { userId_questionId: { userId: user.id, questionId } },
  });

  if (!existing) {
    return NextResponse.json({ error: 'bookmark not found' }, { status: 404 });
  }

  await db.questionBookmark.update({
    where: { id: existing.id },
    data: { note: note || null },
  });

  return NextResponse.json({ success: true, note: note || null });
}
