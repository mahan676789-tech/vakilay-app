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

// GET: list all questions with topic and subject info
export async function GET(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const topicId = searchParams.get('topicId');
  const limit = Math.min(200, parseInt(searchParams.get('limit') || '100', 10));

  const where = topicId ? { topicId } : {};

  const questions = await db.question.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      topic: {
        select: {
          id: true,
          title: true,
          subject: { select: { id: true, title: true, slug: true, color: true } },
        },
      },
    },
  });

  return NextResponse.json({
    questions: questions.map((q) => ({
      id: q.id,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      year: q.year,
      tags: q.tags,
      topic: q.topic,
      createdAt: q.createdAt,
    })),
    count: questions.length,
  });
}

// POST: create / update / delete a question
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.question.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.question.update({
      where: { id },
      data: {
        topicId: data.topicId,
        stem: data.stem,
        choice1: data.choice1,
        choice2: data.choice2,
        choice3: data.choice3,
        choice4: data.choice4,
        correctChoice: data.correctChoice,
        explanation: data.explanation,
        hint: data.hint,
        difficulty: data.difficulty,
        year: data.year,
        tags: data.tags,
      },
    });
    return NextResponse.json({ success: true, question: updated });
  }

  // Create new
  const created = await db.question.create({
    data: {
      topicId: data.topicId,
      stem: data.stem,
      choice1: data.choice1,
      choice2: data.choice2,
      choice3: data.choice3,
      choice4: data.choice4,
      correctChoice: data.correctChoice,
      explanation: data.explanation,
      hint: data.hint || null,
      difficulty: data.difficulty || 'medium',
      year: data.year || null,
      tags: data.tags || null,
    },
  });
  return NextResponse.json({ success: true, question: created });
}
