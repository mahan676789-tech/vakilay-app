import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, bumpUserStreak } from '@/lib/auth';

export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { topicId, subjectId, mode = 'topic', questionCount = 5 } = body;

  if (mode === 'topic' && !topicId) {
    return NextResponse.json({ error: 'topicId required' }, { status: 400 });
  }
  if (mode === 'subject' && !subjectId) {
    return NextResponse.json({ error: 'subjectId required' }, { status: 400 });
  }

  await bumpUserStreak(user.id);

  // Fetch questions
  let questions;
  if (mode === 'topic') {
    questions = await db.question.findMany({
      where: { topicId },
      take: Math.max(1, Math.min(20, questionCount)),
    });
  } else if (mode === 'subject') {
    questions = await db.question.findMany({
      where: { topic: { subjectId } },
      take: Math.max(1, Math.min(20, questionCount)),
    });
  } else {
    // Challenge mode - mixed questions across all subjects
    questions = await db.question.findMany({
      take: Math.max(1, Math.min(20, questionCount)),
    });
  }

  if (questions.length === 0) {
    return NextResponse.json({ error: 'no questions found' }, { status: 404 });
  }

  // Shuffle questions order
  const shuffled = [...questions].sort(() => Math.random() - 0.5).slice(0, Math.min(questions.length, questionCount));

  const attempt = await db.quizAttempt.create({
    data: {
      userId: user.id,
      subjectId: subjectId || null,
      topicId: topicId || null,
      mode,
      totalQuestions: shuffled.length,
      correctCount: 0,
      xpEarned: 0,
    },
  });

  return NextResponse.json({
    attemptId: attempt.id,
    mode,
    questions: shuffled.map((q) => ({
      id: q.id,
      topicId: q.topicId,
      stem: q.stem,
      choice1: q.choice1,
      choice2: q.choice2,
      choice3: q.choice3,
      choice4: q.choice4,
      difficulty: q.difficulty,
      year: q.year,
      hint: q.hint,
    })),
    totalQuestions: shuffled.length,
  });
}
