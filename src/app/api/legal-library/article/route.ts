// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: full article detail with related questions, prev/next articles
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const articleId = searchParams.get('id');

  if (!articleId) {
    return NextResponse.json({ error: 'id required' }, { status: 400 });
  }

  const article = await db.legalDocument.findUnique({
    where: { id: articleId },
    include: {
      questions: {
        select: {
          id: true,
          stem: true,
          difficulty: true,
          year: true,
          topic: {
            select: {
              id: true,
              title: true,
              subject: { select: { title: true, color: true, slug: true } },
            },
          },
        },
        take: 10,
      },
    },
  });

  if (!article) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  // Get prev/next articles in same law (numeric order via sortOrder,
  // with مکرر tie-break: same sortOrder → compare articleNumber strings)
  const [prev, next] = await Promise.all([
    db.legalDocument.findFirst({
      where: {
        lawSlug: article.lawSlug,
        OR: [
          { sortOrder: { lt: article.sortOrder } },
          { sortOrder: article.sortOrder, articleNumber: { lt: article.articleNumber } },
        ],
      },
      orderBy: [{ sortOrder: 'desc' }, { articleNumber: 'desc' }],
      select: { id: true, articleNumber: true, title: true, lawTitle: true },
    }),
    db.legalDocument.findFirst({
      where: {
        lawSlug: article.lawSlug,
        OR: [
          { sortOrder: { gt: article.sortOrder } },
          { sortOrder: article.sortOrder, articleNumber: { gt: article.articleNumber } },
        ],
      },
      orderBy: [{ sortOrder: 'asc' }, { articleNumber: 'asc' }],
      select: { id: true, articleNumber: true, title: true, lawTitle: true },
    }),
  ]);

  // Check if user bookmarked this article
  const user = await getDefaultUser();
  let isBookmarked = false;
  if (user) {
    const existing = await db.questionBookmark.findFirst({
      where: { userId: user.id, questionId: article.id },
    });
    // For legal docs, we use a separate bookmark or reuse Bookmark model
    const bm = await db.bookmark.findFirst({
      where: { userId: user.id, itemType: 'legal', itemId: article.id },
    });
    isBookmarked = !!bm;
  }

  // Find lessons that reference this article
  const lessons = await db.lesson.findMany({
    where: { legalArticleIds: { contains: article.id }, isUserCreated: false },
    include: {
      topic: {
        select: {
          id: true,
          title: true,
          subject: { select: { title: true, slug: true, color: true } },
        },
      },
    },
  });

  return NextResponse.json({
    article: {
      id: article.id,
      lawSlug: article.lawSlug,
      lawTitle: article.lawTitle,
      articleNumber: article.articleNumber,
      title: article.title,
      content: article.content,
      category: article.category,
      tags: article.tags,
    },
    relatedQuestions: article.questions.map(q => ({
      id: q.id,
      stem: q.stem,
      difficulty: q.difficulty,
      year: q.year,
      topic: q.topic,
    })),
    prev: prev || null,
    next: next || null,
    isBookmarked,
    relatedLessons: lessons.map(l => ({
      lessonId: l.id,
      topicId: l.topic.id,
      topicTitle: l.topic.title,
      subject: l.topic.subject,
    })),
  });
}

// POST: toggle bookmark on article
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { articleId } = body;
  if (!articleId) return NextResponse.json({ error: 'articleId required' }, { status: 400 });

  const existing = await db.bookmark.findFirst({
    where: { userId: user.id, itemType: 'legal', itemId: articleId },
  });

  if (existing) {
    await db.bookmark.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  await db.bookmark.create({
    data: { userId: user.id, itemType: 'legal', itemId: articleId },
  });
  return NextResponse.json({ success: true, bookmarked: true });
}
