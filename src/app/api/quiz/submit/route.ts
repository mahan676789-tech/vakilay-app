import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateWeeklyStat, updateMissionProgress } from '@/lib/auth';

type SubmitBody = {
  attemptId: string;
  answers: { questionId: string; selectedChoice: number | null; timeSpentSec?: number; bookmarked?: boolean }[];
};

export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as SubmitBody;
  const { attemptId, answers } = body;

  if (!attemptId || !Array.isArray(answers)) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
  }

  const attempt = await db.quizAttempt.findUnique({
    where: { id: attemptId },
    include: { answers: true },
  });

  if (!attempt || attempt.userId !== user.id) {
    return NextResponse.json({ error: 'attempt not found' }, { status: 404 });
  }

  if (attempt.finishedAt) {
    return NextResponse.json({ error: 'attempt already submitted' }, { status: 400 });
  }

  // Fetch the actual questions
  const questionIds = answers.map((a) => a.questionId);
  const questions = await db.question.findMany({
    where: { id: { in: questionIds } },
  });
  const qMap = new Map(questions.map((q) => [q.id, q]));

  let correctCount = 0;
  const answerRecords: {
    questionId: string;
    selectedChoice: number | null;
    isCorrect: boolean;
    timeSpentSec: number;
    isBookmarked: boolean;
  }[] = [];

  for (const a of answers) {
    const q = qMap.get(a.questionId);
    if (!q) continue;
    const isCorrect = a.selectedChoice === q.correctChoice;
    if (isCorrect) correctCount++;
    answerRecords.push({
      questionId: a.questionId,
      selectedChoice: a.selectedChoice ?? null,
      isCorrect,
      timeSpentSec: a.timeSpentSec || 0,
      isBookmarked: !!a.bookmarked,
    });
  }

  const totalQuestions = attempt.totalQuestions;
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  // Calculate XP: 10 per correct, bonus if perfect, plus difficulty bonus
  let xpEarned = correctCount * 10;
  if (correctCount === totalQuestions) xpEarned += 20;
  if (accuracy >= 80) xpEarned += 5;

  // Exam mode bonus
  if (attempt.isExam) {
    xpEarned = Math.round(xpEarned * 1.5); // 50% bonus for exam mode
    if (accuracy >= 70) xpEarned += 50;
  }

  // Persist answers (delete previous then insert fresh)
  if (attempt.answers.length > 0) {
    await db.userAnswer.deleteMany({ where: { attemptId } });
  }
  await db.userAnswer.createMany({
    data: answerRecords.map((r) => ({
      attemptId,
      questionId: r.questionId,
      selectedChoice: r.selectedChoice,
      isCorrect: r.isCorrect,
      timeSpentSec: r.timeSpentSec,
      isBookmarked: r.isBookmarked,
    })),
  });

  // Finalize attempt
  const finishedAt = new Date();
  const startedAt = attempt.startedAt;
  const durationSec = Math.max(0, Math.floor((finishedAt.getTime() - startedAt.getTime()) / 1000));

  await db.quizAttempt.update({
    where: { id: attemptId },
    data: {
      finishedAt,
      correctCount,
      xpEarned,
      durationSec,
    },
  });

  // Update user totals
  await db.user.update({
    where: { id: user.id },
    data: {
      totalQuizzes: { increment: 1 },
      totalCorrect: { increment: correctCount },
      totalQuestions: { increment: totalQuestions },
    },
  });

  // Update weekly stats
  await updateWeeklyStat(user.id, {
    quizzesTaken: 1,
    correctCount,
    questionsAns: totalQuestions,
  });

  // Award XP
  const updatedUser = await addXp(user.id, xpEarned);
  const leveledUp = updatedUser ? (updatedUser as any).leveledUp : false;

  // Update mission progress
  await updateMissionProgress(user.id, { type: 'quiz_count', amount: 1 });
  await updateMissionProgress(user.id, { type: 'correct_count', amount: correctCount });
  await updateMissionProgress(user.id, { type: 'xp_today', amount: xpEarned });
  if (correctCount === totalQuestions && totalQuestions > 0) {
    await updateMissionProgress(user.id, { type: 'perfect_quiz', amount: 1 });
  }

  // Update topic progress
  const groupedByTopic = new Map<string, { correct: number; total: number }>();
  for (const a of answerRecords) {
    const q = qMap.get(a.questionId);
    if (!q) continue;
    const tId = q.topicId;
    if (!groupedByTopic.has(tId)) groupedByTopic.set(tId, { correct: 0, total: 0 });
    const g = groupedByTopic.get(tId)!;
    g.total += 1;
    if (a.isCorrect) g.correct += 1;
  }

  for (const [topicId, g] of groupedByTopic) {
    const existing = await db.topicProgress.findUnique({
      where: { userId_topicId: { userId: user.id, topicId } },
    });
    const newTotal = (existing?.totalAnswered || 0) + g.total;
    const newCorrect = (existing?.correctCount || 0) + g.correct;
    const mastery = newTotal > 0 ? Math.round((newCorrect / newTotal) * 100) : 0;
    if (existing) {
      await db.topicProgress.update({
        where: { id: existing.id },
        data: { correctCount: newCorrect, totalAnswered: newTotal, masteryLevel: mastery, lastAttemptAt: new Date() },
      });
    } else {
      await db.topicProgress.create({
        data: {
          userId: user.id,
          topicId,
          correctCount: newCorrect,
          totalAnswered: newTotal,
          masteryLevel: mastery,
          isRead: false,
        },
      });
    }
  }

  // Spaced Repetition: Create review items for incorrect answers
  const incorrectQuestionIds = answerRecords.filter((r) => !r.isCorrect).map((r) => r.questionId);
  for (const qId of incorrectQuestionIds) {
    const existingReview = await db.reviewItem.findUnique({
      where: { userId_questionId: { userId: user.id, questionId: qId } },
    });
    if (!existingReview) {
      await db.reviewItem.create({
        data: {
          userId: user.id,
          questionId: qId,
          ease: 2.5,
          interval: 0,
          repetitions: 0,
          lapses: 0,
          status: 'learning',
          nextReviewAt: new Date(),
        },
      });
    }
  }

  // Activity record
  let activityTitle = 'آزمون تکمیلی';
  let activityType: 'quiz' | 'exam' = 'quiz';
  if (attempt.isExam) {
    activityType = 'exam';
    activityTitle = `آزمون شبیه‌ساز (${totalQuestions} سوال)`;
  } else if (attempt.mode === 'topic' && attempt.topicId) {
    const t = await db.topic.findUnique({ where: { id: attempt.topicId }, select: { title: true } });
    activityTitle = `آزمون: ${t?.title || ''}`;
  } else if (attempt.mode === 'subject' && attempt.subjectId) {
    const s = await db.subject.findUnique({ where: { id: attempt.subjectId }, select: { title: true } });
    activityTitle = `آزمون جامع: ${s?.title || ''}`;
  } else if (attempt.mode === 'challenge') {
    activityTitle = 'چالش روزانه';
  }
  await db.activity.create({
    data: {
      userId: user.id,
      type: activityType,
      title: activityTitle,
      detail: `${correctCount} از ${totalQuestions} پاسخ صحیح`,
      xp: xpEarned,
    },
  });

  // Check for new badges
  const newBadges: { slug: string; title: string; tier: string }[] = [];
  const totalQuizzes = (user.totalQuizzes || 0) + 1;
  const totalXp = (updatedUser as any)?.xp ?? user.xp;
  const currentLevel = (updatedUser as any)?.level ?? user.level;
  const currentStreak = (updatedUser as any)?.streak ?? user.streak;

  const badgeChecks: { slug: string; condition: boolean }[] = [
    { slug: 'first-steps', condition: totalQuizzes >= 1 },
    { slug: 'perfect-quiz', condition: correctCount === totalQuestions && totalQuestions > 0 },
    { slug: 'quiz-50', condition: totalQuizzes >= 50 },
    { slug: 'quiz-100', condition: totalQuizzes >= 100 },
    { slug: 'quiz-200', condition: totalQuizzes >= 200 },
    { slug: 'xp-1000', condition: totalXp >= 1000 },
    { slug: 'xp-5000', condition: totalXp >= 5000 },
    { slug: 'level-5', condition: currentLevel >= 5 },
    { slug: 'level-10', condition: currentLevel >= 10 },
    { slug: 'level-20', condition: currentLevel >= 20 },
    { slug: 'streak-7', condition: currentStreak >= 7 },
    { slug: 'streak-30', condition: currentStreak >= 30 },
    { slug: 'streak-100', condition: currentStreak >= 100 },
  ];

  for (const check of badgeChecks) {
    if (!check.condition) continue;
    const b = await db.badge.findUnique({ where: { slug: check.slug } });
    if (!b) continue;
    const already = await db.userBadge.findUnique({
      where: { userId_badgeId: { userId: user.id, badgeId: b.id } },
    });
    if (already) continue;
    await db.userBadge.create({ data: { userId: user.id, badgeId: b.id } });
    newBadges.push({ slug: b.slug, title: b.title, tier: b.tier });
    // Award badge XP bonus
    if (b.xpReward > 0) {
      await addXp(user.id, b.xpReward);
    }
  }

  // Record badge activities
  for (const nb of newBadges) {
    await db.activity.create({
      data: {
        userId: user.id,
        type: 'badge',
        title: `نشان «${nb.title}» را دریافت کردید`,
        detail: nb.tier === 'platinum' ? 'نشان پلاتینی' : nb.tier === 'gold' ? 'نشان طلایی' : nb.tier === 'silver' ? 'نشان نقره‌ای' : 'نشان برنزی',
        xp: 50,
      },
    });
  }

  // Update leaderboard with new xp
  const lbEntry = await db.leaderboardEntry.findFirst({ where: { isUser: true } });
  if (lbEntry && updatedUser) {
    await db.leaderboardEntry.update({
      where: { id: lbEntry.id },
      data: { xp: (updatedUser as any).xp, level: (updatedUser as any).level, name: (updatedUser as any).name },
    });
  }

  return NextResponse.json({
    attemptId,
    totalQuestions,
    correctCount,
    accuracy,
    xpEarned,
    leveledUp,
    newLevel: (updatedUser as any)?.level ?? user.level,
    newBadges,
    durationSec,
    isExam: attempt.isExam,
    details: answerRecords.map((r, idx) => {
      const q = qMap.get(r.questionId);
      return {
        questionId: r.questionId,
        stem: q?.stem,
        selectedChoice: r.selectedChoice,
        correctChoice: q?.correctChoice,
        isCorrect: r.isCorrect,
        explanation: q?.explanation,
        choices: q ? [q.choice1, q.choice2, q.choice3, q.choice4] : [],
        difficulty: q?.difficulty,
        year: q?.year,
        index: idx,
      };
    }),
  });
}
