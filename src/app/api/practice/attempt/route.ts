import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { awardXp, bumpStreak, updateMissionProgress, updateLeagueXp } from '@/lib/gamification';

// POST: submit a single question attempt (answer)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, selectedChoice, correctChoice, timeSpentMs } = body;

  if (!questionId || selectedChoice === undefined) {
    return NextResponse.json({ error: 'questionId and selectedChoice required' }, { status: 400 });
  }

  const isCorrect = selectedChoice === correctChoice;

  // v21: سیستم قلب حذف شد (درخواست کاربر) — تمرین بدون محدودیت قلب انجام می‌شود

  // Find or create a "practice" attempt for today
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let attempt = await db.quizAttempt.findFirst({
    where: {
      userId: user.id,
      mode: 'practice',
      startedAt: { gte: today },
      finishedAt: null,
    },
  });

  if (!attempt) {
    attempt = await db.quizAttempt.create({
      data: {
        userId: user.id,
        mode: 'practice',
        totalQuestions: 0,
        correctCount: 0,
      },
    });
  }

  // Record the answer
  await db.userAnswer.create({
    data: {
      attemptId: attempt.id,
      questionId,
      selectedChoice,
      isCorrect,
      timeSpentSec: Math.round((timeSpentMs || 0) / 1000),
    },
  });

  // Update attempt totals
  const updated = await db.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      totalQuestions: { increment: 1 },
      correctCount: { increment: isCorrect ? 1 : 0 },
    },
  });

  // Update user totals (totalQuizzes, totalCorrect, totalQuestions)
  await db.user.update({
    where: { id: user.id },
    data: {
      totalQuestions: { increment: 1 },
      totalCorrect: { increment: isCorrect ? 1 : 0 },
      totalQuizzes: { increment: 1 },
    },
  });

  // ===== Gamification: award XP =====
  let xpResult: any = null;

  if (isCorrect) {
    xpResult = await awardXp(user.id, 'correct_answer');
    await updateMissionProgress(user.id, { type: 'correct_count', amount: 1 });
  }

  // Always count toward quiz_count mission
  await updateMissionProgress(user.id, { type: 'quiz_count', amount: 1 });

  // Bump streak (this also recovers hearts if applicable)
  await bumpStreak(user.id);

  // Update league XP
  if (xpResult && xpResult.xpEarned > 0) {
    await updateLeagueXp(user.id, xpResult.xpEarned);
  }

  // Log time spent on this question (for analytics dashboard)
  const secs = Math.max(1, Math.round((timeSpentMs || 0) / 1000));
  // Look up subjectId for the question
  try {
    const q = await db.question.findUnique({
      where: { id: questionId },
      select: { topicId: true, topic: { select: { subjectId: true } } },
    });
    await db.timeLog.create({
      data: {
        userId: user.id,
        topicId: q?.topicId || null,
        subjectId: q?.topic?.subjectId || null,
        activityType: 'quiz',
        durationSec: Math.min(secs, 300), // cap at 5 minutes per question
      },
    });
  } catch {
    // best-effort; do not fail the request
  }

  // Check for "perfect_quiz" mission
  // (simplified: if 5 in a row correct, count 1 perfect quiz)
  if (isCorrect && updated.totalQuestions >= 5 && updated.correctCount === updated.totalQuestions && updated.totalQuestions % 5 === 0) {
    await updateMissionProgress(user.id, { type: 'perfect_quiz', amount: 1 });
  }

  return NextResponse.json({
    success: true,
    isCorrect,
    attemptId: attempt.id,
    totalAnswered: updated.totalQuestions,
    correctCount: updated.correctCount,
    xpEarned: xpResult?.xpEarned || 0,
    coinsEarned: xpResult?.coinsEarned || 0,
    leveledUp: xpResult?.leveledUp || false,
    levelUps: xpResult?.levelUps || [],
    hearts: user.hearts,
    heartLost: false,
    outOfHearts: false,
    achievementsUnlocked: xpResult?.achievementsUnlocked || [],
  });
}

// POST to /report: report a question error
export async function PUT(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, reason, description } = body;

  if (!questionId || !reason) {
    return NextResponse.json({ error: 'questionId and reason required' }, { status: 400 });
  }

  const report = await db.questionReport.create({
    data: {
      questionId,
      userId: user.id,
      reason,
      description: description || null,
    },
  });

  return NextResponse.json({ success: true, reportId: report.id });
}
