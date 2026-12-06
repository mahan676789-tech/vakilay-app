// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: check if user has an in-progress exam to resume
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const inProgress = await db.examAttempt.findFirst({
    where: { userId: user.id, status: 'in_progress' },
    orderBy: { startedAt: 'desc' },
    include: { answers: { select: { questionId: true, selectedChoice: true } } },
  });

  if (!inProgress) {
    return NextResponse.json({ hasInProgress: false });
  }

  // Get question IDs from this attempt
  const questionIds = inProgress.answers.map(a => a.questionId);
  let questions: any[] = [];
  if (questionIds.length > 0) {
    // We stored answers but not the question list separately
    // For resume, we need to re-fetch the questions
    // In a production app we'd store the question set with the attempt
    questions = await db.question.findMany({
      where: { id: { in: questionIds } },
      include: {
        topic: { select: { subject: { select: { title: true, color: true, slug: true, icon: true } } } },
      },
    });
  }

  // If no answers yet, we don't have question IDs - need to handle differently
  // For simplicity, return the attempt info and let frontend handle
  const configs = await db.appConfig.findMany();
  const configMap = new Map(configs.map(c => [c.key, c.value]));

  return NextResponse.json({
    hasInProgress: true,
    attempt: {
      id: inProgress.id,
      title: inProgress.title,
      mode: inProgress.mode,
      totalQuestions: inProgress.totalQuestions,
      startedAt: inProgress.startedAt,
    },
    answeredCount: inProgress.answers.length,
    answers: inProgress.answers.reduce((acc: any, a) => {
      acc[a.questionId] = a.selectedChoice;
      return acc;
    }, {}),
    questions: questions.map(q => ({
      id: q.id,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      difficulty: q.difficulty,
      year: q.year,
      subject: q.topic.subject,
    })),
    config: {
      negativeScoreRatio: parseInt(configMap.get('exam_negative_score_ratio') || '3', 10),
      correctScore: parseInt(configMap.get('exam_correct_score') || '1', 10),
    },
  });
}

// POST: save exam progress (auto-save)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { attemptId, answers, status } = body;

  if (!attemptId) return NextResponse.json({ error: 'attemptId required' }, { status: 400 });

  const attempt = await db.examAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: true },
  });

  if (!attempt || attempt.userId !== user.id) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  // Clear and re-save answers
  if (attempt.answers.length > 0) {
    await db.examAnswer.deleteMany({ where: { examAttemptId: attemptId } });
  }

  if (Array.isArray(answers) && answers.length > 0) {
    await db.examAnswer.createMany({
      data: answers.map((a: any) => ({
        examAttemptId: attemptId,
        questionId: a.questionId,
        selectedChoice: a.selectedChoice ?? null,
        isCorrect: false, // will be calculated on submit
        timeSpentMs: a.timeSpentMs || 0,
      })),
    });
  }

  if (status === 'abandoned') {
    await db.examAttempt.update({
      where: { id: attemptId },
      data: { status: 'abandoned' },
    });
  }

  return NextResponse.json({ success: true, savedAt: Date.now() });
}
