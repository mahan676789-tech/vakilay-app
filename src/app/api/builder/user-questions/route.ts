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

// GET: list user questions for moderation
export async function GET(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'all';

  const where = status === 'all' ? {} : { status };
  const questions = await db.userQuestion.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      author: { select: { id: true, name: true, level: true } },
    },
  });

  return NextResponse.json({
    questions: questions.map((q) => ({
      id: q.id,
      subjectSlug: q.subjectSlug,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      tags: q.tags,
      status: q.status,
      upvotes: q.upvotes,
      downvotes: q.downvotes,
      reportCount: q.reportCount,
      createdAt: q.createdAt,
      author: q.author,
    })),
  });
}

// POST: approve / reject / delete a user question
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id } = body;

  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  if (action === 'approve') {
    await db.userQuestion.update({ where: { id }, data: { status: 'approved' } });
    return NextResponse.json({ success: true });
  }
  if (action === 'reject') {
    await db.userQuestion.update({ where: { id }, data: { status: 'rejected' } });
    return NextResponse.json({ success: true });
  }
  if (action === 'delete') {
    await db.userQuestion.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }
  // Promote to official question
  if (action === 'promote') {
    const uq = await db.userQuestion.findUnique({ where: { id } });
    if (!uq) return NextResponse.json({ error: 'not found' }, { status: 404 });
    // Find a topic for this subject
    const subject = await db.subject.findUnique({
      where: { slug: uq.subjectSlug },
      include: { topics: { take: 1 } },
    });
    const topicId = uq.topicId || subject?.topics[0]?.id;
    if (!topicId) return NextResponse.json({ error: 'no topic found' }, { status: 400 });

    await db.question.create({
      data: {
        topicId,
        stem: uq.stem,
        choice1: uq.choice1,
        choice2: uq.choice2,
        choice3: uq.choice3,
        choice4: uq.choice4,
        correctChoice: uq.correctChoice,
        explanation: uq.explanation,
        hint: uq.hint,
        difficulty: uq.difficulty,
        tags: uq.tags,
      },
    });
    await db.userQuestion.update({ where: { id }, data: { status: 'approved' } });
    return NextResponse.json({ success: true, promoted: true });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
