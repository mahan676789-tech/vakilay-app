// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list user's own questions with status
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const questions = await db.userQuestion.findMany({
    where: { authorId: user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      legalDocument: { select: { id: true, articleNumber: true, lawTitle: true } },
    },
  });

  return NextResponse.json({
    questions: questions.map(q => ({
      id: q.id,
      subjectSlug: q.subjectSlug,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      tags: q.tags,
      legalDocument: q.legalDocument,
      status: q.status,
      rejectReason: q.rejectReason,
      upvotes: q.upvotes,
      downvotes: q.downvotes,
      createdAt: q.createdAt,
      updatedAt: q.updatedAt,
    })),
    total: questions.length,
  });
}

// POST: edit a rejected question and resubmit
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { action, questionId, data } = body;

  if (!questionId) return NextResponse.json({ error: 'questionId required' }, { status: 400 });

  const question = await db.userQuestion.findUnique({ where: { id: questionId } });
  if (!question || question.authorId !== user.id) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  if (action === 'resubmit') {
    // Edit and resubmit a rejected question
    const updated = await db.userQuestion.update({
      where: { id: questionId },
      data: {
        stem: data.stem,
        choice1: data.choice1,
        choice2: data.choice2,
        choice3: data.choice3,
        choice4: data.choice4,
        correctChoice: data.correctChoice,
        explanation: data.explanation,
        hint: data.hint || null,
        difficulty: data.difficulty || 'medium',
        tags: data.tags || null,
        legalDocId: data.legalDocId || null,
        status: 'pending',
        rejectReason: null,
      },
    });
    return NextResponse.json({ success: true, question: updated });
  }

  if (action === 'delete') {
    await db.userQuestion.delete({ where: { id: questionId } });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
