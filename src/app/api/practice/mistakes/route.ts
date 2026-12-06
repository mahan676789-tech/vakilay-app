// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: get questions user got wrong before and hasn't gotten right since
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // Get all wrong answers
  const wrongAnswers = await db.userAnswer.findMany({
    where: {
      isCorrect: false,
      attempt: { userId: user.id },
    },
    select: { questionId: true },
    distinct: ['questionId'],
  });

  const wrongQuestionIds = wrongAnswers.map(a => a.questionId);

  // Get all correct answers for those same questions
  const correctAnswers = await db.userAnswer.findMany({
    where: {
      isCorrect: true,
      attempt: { userId: user.id },
      questionId: { in: wrongQuestionIds },
    },
    select: { questionId: true },
    distinct: ['questionId'],
  });

  const correctQuestionIds = new Set(correctAnswers.map(a => a.questionId));

  // Questions that were wrong but NOT yet answered correctly
  const stillWrongIds = wrongQuestionIds.filter(id => !correctQuestionIds.has(id));

  if (stillWrongIds.length === 0) {
    return NextResponse.json({ questions: [], total: 0 });
  }

  const questions = await db.question.findMany({
    where: { id: { in: stillWrongIds } },
    include: {
      topic: {
        select: {
          id: true, title: true,
          subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
        },
      },
    },
  });

  return NextResponse.json({
    questions: questions.map(q => ({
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
    })),
    total: questions.length,
  });
}
