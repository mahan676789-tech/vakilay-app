// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: subjects with per-topic quick-review summaries (مرور سریع نزدیک آزمون)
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
          summary: true,
          chapter: true,
          _count: { select: { questions: true } },
        },
      },
    },
  });

  const progress = await db.topicProgress.findMany({
    where: { userId: user.id, isRead: true },
    select: { topicId: true },
  });
  const readSet = new Set(progress.map((p) => p.topicId));

  const result = subjects.map((s) => {
    const topics = s.topics.map((t) => ({
      id: t.id,
      title: t.title,
      chapter: t.chapter,
      summary: t.summary,
      questionCount: t._count.questions,
      isRead: readSet.has(t.id),
    }));
    return {
      id: s.id,
      slug: s.slug,
      title: s.title,
      icon: s.icon,
      color: s.color,
      totalTopics: topics.length,
      withSummary: topics.filter((t) => !!t.summary).length,
      readTopics: topics.filter((t) => t.isRead).length,
      topics,
    };
  });

  return NextResponse.json({ subjects: result });
}
