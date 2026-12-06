// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await params;
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const attempt = await db.quizAttempt.findUnique({
    where: { id: attemptId },
    include: {
      answers: {
        include: {
          question: true,
        },
      },
    },
  });
  if (!attempt || attempt.userId !== user.id) {
    return NextResponse.json({ error: 'attempt not found' }, { status: 404 });
  }
  const totalQuestions = attempt.totalQuestions;
  const correctCount = attempt.correctCount;
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  return NextResponse.json({
    attemptId: attempt.id,
    mode: attempt.mode,
    startedAt: attempt.startedAt,
    finishedAt: attempt.finishedAt,
    durationSec: attempt.durationSec,
    totalQuestions,
    correctCount,
    accuracy,
    xpEarned: attempt.xpEarned,
    isExam: attempt.isExam,
    leveledUp: false,
    newLevel: user.level,
    newBadges: [],
    details: attempt.answers.map((a, idx) => ({
      questionId: a.questionId,
      stem: a.question.stem,
      choices: [a.question.choice1, a.question.choice2, a.question.choice3, a.question.choice4],
      selectedChoice: a.selectedChoice,
      correctChoice: a.question.correctChoice,
      isCorrect: a.isCorrect,
      explanation: a.question.explanation,
      difficulty: a.question.difficulty,
      year: a.question.year,
      index: idx,
    })),
  });
}
