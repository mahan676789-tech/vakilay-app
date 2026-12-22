import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { awardXp, bumpStreak, updateMissionProgress, updateLeagueXp } from '@/lib/gamification';

// POST: submit exam answers and calculate score with negative marking
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { attemptId, answers } = body;

  if (!attemptId || !Array.isArray(answers)) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
  }

  const attempt = await db.examAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: true },
  });

  if (!attempt || attempt.userId !== user.id) {
    return NextResponse.json({ error: 'attempt not found' }, { status: 404 });
  }

  if (attempt.status === 'completed') {
    return NextResponse.json({ error: 'already submitted' }, { status: 400 });
  }

  // Get questions for scoring
  const questionIds = answers.map((a: any) => a.questionId);
  const questions = await db.question.findMany({
    where: { id: { in: questionIds } },
    include: {
      topic: { select: { subject: { select: { title: true, color: true, slug: true } } } },
    },
  });
  const qMap = new Map(questions.map(q => [q.id, q]));

  // Get config
  const configs = await db.appConfig.findMany();
  const configMap = new Map(configs.map(c => [c.key, c.value]));
  const negativeRatio = parseInt(configMap.get('exam_negative_score_ratio') || '3', 10);
  const correctScore = parseInt(configMap.get('exam_correct_score') || '1', 10);

  // Score calculation
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;
  const answerRecords: any[] = [];
  const bySubject: Record<string, { correct: number; wrong: number; unanswered: number; total: number }> = {};

  for (const a of answers) {
    const q = qMap.get(a.questionId);
    if (!q) continue;

    const selected = a.selectedChoice ?? null;
    const isCorrect = selected !== null && selected === q.correctChoice;
    const isAnswered = selected !== null;

    if (isCorrect) correctCount++;
    else if (isAnswered) wrongCount++;
    else unansweredCount++;

    // Track by subject
    const subjectTitle = q.topic.subject.title;
    if (!bySubject[subjectTitle]) {
      bySubject[subjectTitle] = { correct: 0, wrong: 0, unanswered: 0, total: 0 };
    }
    bySubject[subjectTitle].total++;
    if (isCorrect) bySubject[subjectTitle].correct++;
    else if (isAnswered) bySubject[subjectTitle].wrong++;
    else bySubject[subjectTitle].unanswered++;

    answerRecords.push({
      examAttemptId: attemptId,
      questionId: a.questionId,
      selectedChoice: selected,
      isCorrect,
      timeSpentMs: a.timeSpentMs || 0,
    });
  }

  // Calculate score with negative marking
  // Score = (correct × correctScore) - (wrong / negativeRatio × correctScore)
  const positiveScore = correctCount * correctScore;
  const negativeScore = Math.floor(wrongCount / negativeRatio) * correctScore;
  const finalScore = Math.max(0, positiveScore - negativeScore);

  // Calculate duration
  /* ═══ باگ ۳۱ — مدت واقعیِ فعال بودن، نه ساعت دیواری ═══
     finishedAt − startedAt شامل زمان «خروج موقت» هم می‌شد.
     کلاینت شمارندهٔ واقعی را می‌فرستد؛ اگر نبود، به همان روش قبلی
     برمی‌گردیم. مقدار با سقف دیواری و کف ۱ ثانیه محدود می‌شود
     تا یک عدد ساختگی نتواند آمار را خراب کند یا از سقف آزمون بگذرد. */
  const finishedAt = new Date();
  const wallSec = Math.max(1, Math.floor((finishedAt.getTime() - attempt.startedAt.getTime()) / 1000));
  /* ExamAttempt فیلد durationMin ندارد (مدل طرح آزمون دارد).
     پس سقف را از خودِ زمان دیواری می‌گیریم و عدد کلاینت را
     بین ۱ ثانیه و آن سقف نگه می‌داریم — همیشه ≤ زمان دیواری،
     چون زمان فعال هرگز نمی‌تواند از کل زمان از شروع بیشتر باشد. */
  const rawClient = Number((body as { durationSec?: unknown })?.durationSec);
  const durationSec = Number.isFinite(rawClient) && rawClient > 0
    ? Math.max(1, Math.min(Math.floor(rawClient), wallSec))
    : wallSec;

  // Clear old answers and save new ones
  if (attempt.answers.length > 0) {
    await db.examAnswer.deleteMany({ where: { examAttemptId: attemptId } });
  }
  await db.examAnswer.createMany({ data: answerRecords });

  // Update attempt
  await db.examAttempt.update({
    where: { id: attemptId },
    data: {
      finishedAt,
      correctCount,
      score: finalScore,
      status: 'completed',
      durationSec,
    },
  });

  // Log exam time for analytics (best-effort)
  try {
    await db.timeLog.create({
      data: {
        userId: user.id,
        subjectId: null, // exam may span multiple subjects
        activityType: 'exam',
        durationSec: Math.max(1, durationSec),
      },
    });
  } catch {
    // best-effort
  }

  // Award XP via gamification service (max 150, proportional to score)
  const examAccuracy = attempt.totalQuestions > 0
    ? Math.round((correctCount / attempt.totalQuestions) * 100)
    : 0;
  const xpResult = await awardXp(user.id, 'exam_completion', {
    examScore: finalScore,
    examMaxScore: attempt.totalQuestions, // score = correctCount (approx)
    examAccuracy,
  });

  // Update mission progress
  await updateMissionProgress(user.id, { type: 'exam_count', amount: 1 });

  // Bump streak
  await bumpStreak(user.id);

  // Update league XP
  if (xpResult.xpEarned > 0) {
    await updateLeagueXp(user.id, xpResult.xpEarned);
  }

  // Get question details for review
  const reviewQuestions = questions.map(q => {
    const answer = answerRecords.find(a => a.questionId === q.id);
    return {
      id: q.id,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      difficulty: q.difficulty,
      year: q.year,
      subject: q.topic.subject,
      selectedChoice: answer?.selectedChoice ?? null,
      isCorrect: answer?.isCorrect ?? false,
      isAnswered: answer?.selectedChoice !== null && answer?.selectedChoice !== undefined,
    };
  });

  // Get user's exam history for comparison
  const history = await db.examAttempt.findMany({
    where: { userId: user.id, status: 'completed', mode: { in: ['full', 'custom'] } },
    orderBy: { startedAt: 'asc' },
    select: { id: true, score: true, title: true, startedAt: true, totalQuestions: true, correctCount: true },
  });

  const bestScore = history.length > 0 ? Math.max(...history.map(h => h.score)) : 0;

  return NextResponse.json({
    attemptId,
    totalQuestions: attempt.totalQuestions,
    correctCount,
    wrongCount,
    unansweredCount,
    score: finalScore,
    maxScore: attempt.totalQuestions * correctScore,
    negativeScore,
    negativeRatio,
    correctScore,
    accuracy: attempt.totalQuestions > 0 ? Math.round((correctCount / attempt.totalQuestions) * 100) : 0,
    durationSec,
    xpEarned: xpResult.xpEarned,
    coinsEarned: xpResult.coinsEarned,
    leveledUp: xpResult.leveledUp,
    levelUps: xpResult.levelUps,
    bySubject: Object.entries(bySubject).map(([subject, stats]) => ({
      subject,
      ...stats,
      percentage: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
    })),
    reviewQuestions,
    history: history.map(h => ({
      id: h.id,
      score: h.score,
      title: h.title,
      date: h.startedAt,
      totalQuestions: h.totalQuestions,
      correctCount: h.correctCount,
    })),
    bestScore,
    isBestScore: finalScore >= bestScore,
  });
}
