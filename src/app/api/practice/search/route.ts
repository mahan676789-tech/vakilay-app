// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: search questions with server-side filters and pagination
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const subjectSlug = searchParams.get('subject');
  const difficulty = searchParams.get('difficulty'); // easy|medium|hard
  const source = searchParams.get('source'); // official|user
  const limit = Math.min(50, parseInt(searchParams.get('limit') || '20', 10));
  const offset = parseInt(searchParams.get('offset') || '0', 10);

  const where: any = {};
  if (q) {
    where.OR = [
      { stem: { contains: q } },
      { explanation: { contains: q } },
      { tags: { contains: q } },
    ];
  }
  if (difficulty) where.difficulty = difficulty;
  if (source === 'official') where.year = { not: null };
  if (source === 'user') {
    // Questions created by users (UserQuestion promoted)
    where.tags = { contains: 'user-created' };
  }

  // Join subject filter
  if (subjectSlug) {
    where.topic = { subject: { slug: subjectSlug } };
  }

  const [questions, total] = await Promise.all([
    db.question.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        topic: {
          select: {
            id: true,
            title: true,
            subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
          },
        },
      },
    }),
    db.question.count({ where }),
  ]);

  // Get user's bookmarked question IDs
  const user = await getDefaultUser();
  let bookmarkIds = new Set<string>();
  let wrongIds = new Set<string>();
  if (user) {
    const [bookmarks, wrongAnswers] = await Promise.all([
      db.questionBookmark.findMany({ where: { userId: user.id }, select: { questionId: true } }),
      db.userAnswer.findMany({
        where: { isCorrect: false, attempt: { userId: user.id } },
        select: { questionId: true },
        distinct: ['questionId'],
      }),
    ]);
    bookmarkIds = new Set(bookmarks.map(b => b.questionId));
    wrongIds = new Set(wrongAnswers.map(a => a.questionId));
  }

  return NextResponse.json({
    questions: questions.map(q => ({
      id: q.id,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      year: q.year,
      tags: q.tags,
      topic: q.topic,
      isBookmarked: bookmarkIds.has(q.id),
      isWrongBefore: wrongIds.has(q.id),
    })),
    total,
    hasMore: offset + limit < total,
    offset,
    limit,
  });
}
