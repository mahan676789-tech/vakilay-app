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

// GET: list all lessons
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const lessons = await db.lesson.findMany({
    orderBy: { updatedAt: 'desc' },
    include: {
      topic: {
        select: {
          id: true,
          title: true,
          subject: { select: { id: true, title: true, color: true } },
        },
      },
    },
  });

  return NextResponse.json({
    lessons: lessons.map((l) => ({
      id: l.id,
      topicId: l.topicId,
      topic: l.topic,
      content: l.content,
      contentLength: l.content.length,
      duration: l.duration,
      updatedAt: l.updatedAt,
    })),
  });
}

// POST: create / update / delete a lesson
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.lesson.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.lesson.update({
      where: { id },
      data: {
        content: data.content,
        duration: data.duration,
      },
    });
    return NextResponse.json({ success: true, lesson: updated });
  }

  // Create new
  const created = await db.lesson.create({
    data: {
      topicId: data.topicId,
      content: data.content,
      duration: data.duration || 10,
    },
  });
  return NextResponse.json({ success: true, lesson: created });
}
