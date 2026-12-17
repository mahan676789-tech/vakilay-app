// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const subject = await db.subject.findUnique({
    where: { slug },
    include: {
      topics: {
        orderBy: { order: 'asc' },
        include: {
          lesson: { select: { duration: true, isUserCreated: true } },
          _count: { select: { questions: true } },
        },
      },
    },
  });

  if (!subject) return NextResponse.json({ error: 'subject not found' }, { status: 404 });

  const progress = await db.topicProgress.findMany({
    where: { userId: user.id, topic: { subjectId: subject.id } },
    select: { topicId: true, isRead: true, correctCount: true, totalAnswered: true, masteryLevel: true },
  });
  const progressMap = new Map(progress.map((p) => [p.topicId, p]));

  const topics = subject.topics.filter((t) => t.title !== 'درس‌نامه‌های من' && !t.lesson?.isUserCreated).map((t) => {
    const p = progressMap.get(t.id);
    return {
      id: t.id,
      title: t.title,
      description: t.description,
      order: t.order,
      chapter: t.chapter,
      chapterDesc: t.chapterDesc,
      chapterOrder: t.chapterOrder,
      duration: t.lesson?.duration || 10,
      questionCount: t._count.questions,
      isRead: p?.isRead || false,
      correctCount: p?.correctCount || 0,
      totalAnswered: p?.totalAnswered || 0,
      masteryLevel: p?.masteryLevel || 0,
    };
  });

  const readTopics = topics.filter((t) => t.isRead).length;

  return NextResponse.json({
    subject: {
      id: subject.id,
      slug: subject.slug,
      title: subject.title,
      description: subject.description,
      icon: subject.icon,
      color: subject.color,
      order: subject.order,
      totalTopics: topics.length,
      readTopics,
      progress: topics.length > 0 ? Math.round((readTopics / topics.length) * 100) : 0,
      topics,
    },
  });
}
