// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// Helper to check builder access
async function checkBuilder() {
  const user = await getDefaultUser();
  if (!user) return { error: 'user not found', status: 404 };
  if (!user.isBuilder) return { error: 'دسترسی سازنده ندارید', status: 403 };
  return { user };
}

// GET: list all subjects with details
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const subjects = await db.subject.findMany({
    orderBy: { order: 'asc' },
    include: {
      topics: {
        orderBy: { order: 'asc' },
        include: {
          lesson: { select: { id: true, duration: true, updatedAt: true } },
          _count: { select: { questions: true } },
        },
      },
    },
  });

  return NextResponse.json({
    subjects: subjects.map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      description: s.description,
      icon: s.icon,
      color: s.color,
      order: s.order,
      topicCount: s.topics.length,
      questionCount: s.topics.reduce((a, t) => a + t._count.questions, 0),
      topics: s.topics.map((t) => ({
        id: t.id,
        title: t.title,
        description: t.description,
        order: t.order,
        questionCount: t._count.questions,
        hasLesson: !!t.lesson,
        lessonDuration: t.lesson?.duration || 0,
        lessonUpdatedAt: t.lesson?.updatedAt,
      })),
    })),
  });
}

// POST: create or update a subject
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.subject.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.subject.update({
      where: { id },
      data: {
        slug: data.slug,
        title: data.title,
        description: data.description,
        icon: data.icon,
        color: data.color,
        order: data.order,
      },
    });
    return NextResponse.json({ success: true, subject: updated });
  }

  // Create new
  const created = await db.subject.create({
    data: {
      slug: data.slug,
      title: data.title,
      description: data.description || '',
      icon: data.icon || 'book-open',
      color: data.color || 'emerald',
      order: data.order || 0,
    },
  });
  return NextResponse.json({ success: true, subject: created });
}
