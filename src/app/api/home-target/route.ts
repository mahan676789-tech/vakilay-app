// The home card stays in civil law; never send the user to a chapter list.
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { GET as getStudyRecommendations } from '../study-plan/route';

export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });
  // Same derivation as lesson/[topicId] viewerId, used as the localStorage key.
  const viewerId = createHash('sha256').update(user.id).digest('hex').slice(0, 16);

  const subject = await db.subject.findUnique({
    where: { slug: 'civil-law' },
    include: {
      topics: {
        orderBy: [{ chapterOrder: 'asc' }, { order: 'asc' }],
        include: {
          lesson: { select: { id: true, isUserCreated: true } },
          progress: { where: { userId: user.id }, select: { isRead: true } },
        },
      },
    },
  });
  if (!subject) return NextResponse.json({ userId: user.id, viewerId, target: null });
  const available = subject.topics.filter(topic => topic.title !== 'درس‌نامه‌های من' && !!topic.lesson && !topic.lesson.isUserCreated);
  const unread = available.filter(topic => !topic.progress.some(row => row.isRead));
  const requested = new URL(req.url).searchParams.get('resume');
  let topic = unread.find(t => t.id === requested);
  let source: 'resume' | 'recommended' | 'next' = 'resume';

  if (!topic && unread.length) {
    const logs = await db.timeLog.findMany({
      where: { userId: user.id, subjectId: subject.id, activityType: 'lesson', topicId: { in: unread.map(t => t.id) } },
      orderBy: { createdAt: 'desc' }, take: 1, select: { topicId: true },
    });
    topic = unread.find(t => t.id === logs[0]?.topicId);
  }
  if (!topic) {
    // Reuse the actual recommendation engine, and reject entries without lessons.
    try {
      const response = await getStudyRecommendations();
      if (response.ok) {
        const data = await response.json();
        const matches = Array.isArray(data.recommendations) ? data.recommendations : [];
        for (const recommendation of matches) {
          topic = available.find(t => t.id === recommendation.topicId);
          if (topic) { source = 'recommended'; break; }
        }
      }
    } catch { /* fall through to a real lesson below */ }
  }
  if (!topic) { topic = unread[0] || available[0]; source = 'next'; }
  return NextResponse.json({
    userId: user.id,
    viewerId,
    target: topic ? { topicId: topic.id, topicTitle: topic.title, subjectTitle: subject.title, source } : null,
  });
}
