// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

async function checkBuilder() {
  const user = await getDefaultUser();
  if (!user) return { error: 'user not found', status: 404 };
  if (!user.isBuilder) return { error: 'دسترسی سازنده ندارید', status: 403 };
  return { user };
}

// GET: list all topics with subject info
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const topics = await db.topic.findMany({
    orderBy: [{ subject: { order: 'asc' } }, { order: 'asc' }],
    include: {
      subject: { select: { id: true, title: true, slug: true, color: true } },
      lesson: { select: { id: true, duration: true, content: true } },
      _count: { select: { questions: true } },
    },
  });

  return NextResponse.json({
    topics: topics.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      order: t.order,
      subjectId: t.subjectId,
      subject: t.subject,
      questionCount: t._count.questions,
      hasLesson: !!t.lesson,
      lessonDuration: t.lesson?.duration || 0,
      lessonContentLength: t.lesson?.content?.length || 0,
    })),
  });
}

// POST: create / update / delete a topic
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.topic.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.topic.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        order: data.order,
        subjectId: data.subjectId,
      },
    });
    return NextResponse.json({ success: true, topic: updated });
  }

  // Create new
  const created = await db.topic.create({
    data: {
      subjectId: data.subjectId,
      title: data.title,
      description: data.description || '',
      order: data.order || 1,
    },
  });
  return NextResponse.json({ success: true, topic: created });
}
