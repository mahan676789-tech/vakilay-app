// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list lessons for a subject with read status
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const subjectSlug = searchParams.get('subject');

  if (!subjectSlug) {
    return NextResponse.json({ error: 'subject required' }, { status: 400 });
  }

  const user = await getDefaultUser();

  const subject = await db.subject.findUnique({
    where: { slug: subjectSlug },
    include: {
      topics: {
        orderBy: { order: 'asc' },
        include: {
          lesson: { select: { id: true, content: true, duration: true, legalArticleIds: true, isUserCreated: true } },
        },
      },
    },
  });

  if (!subject) return NextResponse.json({ error: 'subject not found' }, { status: 404 });

  // Get read status for all topics
  let readMap = new Map<string, boolean>();
  if (user) {
    const progress = await db.topicProgress.findMany({
      where: { userId: user.id, topic: { subjectId: subject.id } },
      select: { topicId: true, isRead: true },
    });
    readMap = new Map(progress.map(p => [p.topicId, p.isRead]));
  }

  const lessons = subject.topics
    .filter(t => t.lesson && !t.lesson.isUserCreated)
    .map(t => ({
      topicId: t.id,
      topicTitle: t.title,
      topicDescription: t.description,
      order: t.order,
      lessonId: t.lesson!.id,
      contentPreview: t.lesson!.content.slice(0, 100) + '...',
      duration: t.lesson!.duration,
      legalArticleIds: t.lesson!.legalArticleIds,
      isRead: readMap.get(t.id) || false,
    }));

  const readCount = lessons.filter(l => l.isRead).length;

  return NextResponse.json({
    subject: {
      id: subject.id,
      slug: subject.slug,
      title: subject.title,
      color: subject.color,
      icon: subject.icon,
    },
    lessons,
    readCount,
    totalCount: lessons.length,
    progress: lessons.length > 0 ? Math.round((readCount / lessons.length) * 100) : 0,
  });
}
