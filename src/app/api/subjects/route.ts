// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const subjects = await db.subject.findMany({
    orderBy: { order: 'asc' },
    include: {
      topics: {
        orderBy: { order: 'asc' },
        select: {
          id: true,
          title: true,
          description: true,
          order: true,
          lesson: { select: { isUserCreated: true } },
          _count: { select: { questions: true } },
        },
      },
    },
  });

  // Get progress for each topic
  const progress = await db.topicProgress.findMany({
    where: { userId: user.id },
    select: { topicId: true, isRead: true, correctCount: true, totalAnswered: true, masteryLevel: true },
  });
  const progressMap = new Map(progress.map((p) => [p.topicId, p]));

  const result = subjects.map((s) => {
    const topics = s.topics.filter((t) => t.title !== 'درس‌نامه‌های من' && !t.lesson?.isUserCreated).map((t) => {
      const p = progressMap.get(t.id);
      const { lesson: _lesson, ...publicTopic } = t;
      return {
        ...publicTopic,
        isRead: p?.isRead || false,
        correctCount: p?.correctCount || 0,
        totalAnswered: p?.totalAnswered || 0,
        masteryLevel: p?.masteryLevel || 0,
        questionCount: t._count.questions,
      };
    });
    const readTopics = topics.filter((t) => t.isRead).length;
    const totalQuestions = topics.reduce((acc, t) => acc + (t.questionCount || 0), 0);
    return {
      id: s.id,
      slug: s.slug,
      title: s.title,
      description: s.description,
      icon: s.icon,
      color: s.color,
      order: s.order,
      totalTopics: topics.length,
      readTopics,
      totalQuestions,
      progress: topics.length > 0 ? Math.round((readTopics / topics.length) * 100) : 0,
      topics,
    };
  });

  return NextResponse.json({ subjects: result });
}
