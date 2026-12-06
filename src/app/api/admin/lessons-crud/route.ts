// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET lessons (with topic + subject info), paginated + searchable
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const subjectId = searchParams.get('subjectId') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (q) where.OR = [{ title: { contains: q } }, { description: { contains: q } }];
  if (subjectId) where.subjectId = subjectId;

  const [topics, total] = await Promise.all([
    db.topic.findMany({
      where,
      orderBy: [{ subjectId: 'asc' }, { order: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        subject: { select: { title: true, color: true } },
        lesson: { select: { id: true, content: true, duration: true, updatedAt: true } },
        _count: { select: { questions: true } },
      },
    }),
    db.topic.count({ where }),
  ]);

  return NextResponse.json({
    items: topics.map(t => ({
      id: t.id,
      title: t.title,
      description: t.description,
      order: t.order,
      subjectId: t.subjectId,
      subject: t.subject,
      lesson: t.lesson ? {
        id: t.lesson.id,
        duration: t.lesson.duration,
        updatedAt: t.lesson.updatedAt,
        contentLength: t.lesson.content.length,
        contentPreview: t.lesson.content.slice(0, 100),
      } : null,
      questionCount: t._count.questions,
    })),
    total,
    page,
    pageSize,
  });
}

// POST: create new topic (optionally with lesson content)
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { subjectId, title, description, order, lessonContent, lessonDuration } = body;

  if (!subjectId || !title) {
    return NextResponse.json({ error: 'subjectId و title الزامی است' }, { status: 400 });
  }

  try {
    const topic = await db.topic.create({
      data: {
        subjectId,
        title,
        description: description || '',
        order: order || 0,
        lesson: lessonContent ? {
          create: {
            content: lessonContent,
            duration: lessonDuration || 10,
          },
        } : undefined,
      },
      include: { lesson: true },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'topic', topic.id, { title });
    return NextResponse.json({ success: true, item: topic });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// PUT: update topic + lesson content
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, title, description, order, subjectId, lessonContent, lessonDuration } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  try {
    const topic = await db.topic.update({
      where: { id },
      data: {
        title, description, order,
        subjectId: subjectId || undefined,
        lesson: lessonContent !== undefined ? {
          upsert: {
            create: { content: lessonContent, duration: lessonDuration || 10 },
            update: { content: lessonContent, duration: lessonDuration || undefined },
          },
        } : undefined,
      },
      include: { lesson: true },
    });
    await logAdminAction(check.user.id, check.user.name, 'update', 'topic', id, { title });
    return NextResponse.json({ success: true, item: topic });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// DELETE
export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  try {
    await db.topic.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete', 'topic', id);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// Also expose subjects list for the filter dropdown
export async function OPTIONS() {
  const subjects = await db.subject.findMany({ orderBy: { order: 'asc' }, select: { id: true, title: true } });
  return NextResponse.json({ subjects });
}
