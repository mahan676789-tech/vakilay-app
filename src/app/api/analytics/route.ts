// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, getMasteryTier } from '@/lib/auth';

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // Get last 30 days of weekly stats
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
  const stats = await db.weeklyStat.findMany({
    where: {
      userId: user.id,
      date: { gte: thirtyDaysAgo.toISOString().slice(0, 10) },
    },
    orderBy: { date: 'asc' },
  });

  // Subject mastery stats
  const subjects = await db.subject.findMany({
    orderBy: { order: 'asc' },
    include: {
      topics: {
        include: {
          _count: { select: { questions: true } },
        },
      },
    },
  });

  // Get user's progress per subject
  const progress = await db.topicProgress.findMany({
    where: { userId: user.id },
    select: {
      topicId: true,
      isRead: true,
      correctCount: true,
      totalAnswered: true,
      masteryLevel: true,
      topic: { select: { subjectId: true } },
    },
  });

  const subjectsWithMastery = subjects.map((s) => {
    const topicIds = s.topics.map((t) => t.id);
    const subjectProgress = progress.filter((p) => topicIds.includes(p.topicId));
    const totalAnswered = subjectProgress.reduce((a, p) => a + p.totalAnswered, 0);
    const totalCorrect = subjectProgress.reduce((a, p) => a + p.correctCount, 0);
    const totalTopics = s.topics.length;
    const readTopics = subjectProgress.filter((p) => p.isRead).length;
    const avgMastery = subjectProgress.length > 0
      ? Math.round(subjectProgress.reduce((a, p) => a + p.masteryLevel, 0) / subjectProgress.length)
      : 0;
    const totalQuestions = s.topics.reduce((a, t) => a + t._count.questions, 0);

    return {
      id: s.id,
      slug: s.slug,
      title: s.title,
      icon: s.icon,
      color: s.color,
      order: s.order,
      totalTopics,
      readTopics,
      totalQuestions,
      totalAnswered,
      totalCorrect,
      accuracy: totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0,
      mastery: avgMastery,
      masteryTier: getMasteryTier(avgMastery),
    };
  });

  // Difficulty breakdown
  const allUserAnswers = await db.userAnswer.findMany({
    where: { attempt: { userId: user.id } },
    include: { question: { select: { difficulty: true } } },
  });
  const difficultyStats = {
    easy: { total: 0, correct: 0 },
    medium: { total: 0, correct: 0 },
    hard: { total: 0, correct: 0 },
  };
  for (const ua of allUserAnswers) {
    const diff = (ua.question.difficulty || 'medium') as keyof typeof difficultyStats;
    if (difficultyStats[diff]) {
      difficultyStats[diff].total++;
      if (ua.isCorrect) difficultyStats[diff].correct++;
    }
  }

  // Recent attempts (last 10)
  const recentAttempts = await db.quizAttempt.findMany({
    where: { userId: user.id, finishedAt: { not: null } },
    orderBy: { finishedAt: 'desc' },
    take: 10,
  });

  // Fetch related subject and topic titles separately
  const subjectIds = recentAttempts.filter(a => a.subjectId).map(a => a.subjectId!);
  const topicIds = recentAttempts.filter(a => a.topicId).map(a => a.topicId!);
  const [subjects2, topics2] = await Promise.all([
    subjectIds.length > 0 ? db.subject.findMany({ where: { id: { in: subjectIds } }, select: { id: true, title: true } }) : [],
    topicIds.length > 0 ? db.topic.findMany({ where: { id: { in: topicIds } }, select: { id: true, title: true } }) : [],
  ]);
  const subjectMap = new Map(subjects2.map(s => [s.id, s.title]));
  const topicMap = new Map(topics2.map(t => [t.id, t.title]));

  // Calculate trends (compare this week vs last week)
  const today = new Date();
  const weekAgo = new Date(today.getTime() - 7 * 86400000);
  const twoWeeksAgo = new Date(today.getTime() - 14 * 86400000);

  const thisWeekStats = stats.filter((s) => new Date(s.date) >= weekAgo);
  const lastWeekStats = stats.filter((s) => {
    const d = new Date(s.date);
    return d >= twoWeeksAgo && d < weekAgo;
  });

  const sumField = (arr: typeof stats, field: keyof typeof stats[0]) =>
    arr.reduce((acc, s) => acc + (s[field] as number), 0);

  const thisWeekXp = sumField(thisWeekStats, 'xpEarned');
  const lastWeekXp = sumField(lastWeekStats, 'xpEarned');
  const xpTrend = lastWeekXp > 0 ? Math.round(((thisWeekXp - lastWeekXp) / lastWeekXp) * 100) : 100;

  return NextResponse.json({
    user: {
      name: user.name,
      level: user.level,
      xp: user.xp,
      streak: user.streak,
      totalQuizzes: user.totalQuizzes,
      totalCorrect: user.totalCorrect,
      totalQuestions: user.totalQuestions,
      totalLessons: user.totalLessons,
      accuracy: user.totalQuestions > 0 ? Math.round((user.totalCorrect / user.totalQuestions) * 100) : 0,
    },
    weeklyStats: stats.map((s) => ({
      date: s.date,
      xpEarned: s.xpEarned,
      quizzesTaken: s.quizzesTaken,
      correctCount: s.correctCount,
      questionsAns: s.questionsAns,
      lessonsRead: s.lessonsRead,
    })),
    subjects: subjectsWithMastery,
    difficultyStats,
    recentAttempts: recentAttempts.map((a) => ({
      id: a.id,
      mode: a.mode,
      subjectTitle: a.subjectId ? subjectMap.get(a.subjectId) : undefined,
      topicTitle: a.topicId ? topicMap.get(a.topicId) : undefined,
      startedAt: a.startedAt,
      finishedAt: a.finishedAt,
      durationSec: a.durationSec,
      totalQuestions: a.totalQuestions,
      correctCount: a.correctCount,
      accuracy: a.totalQuestions > 0 ? Math.round((a.correctCount / a.totalQuestions) * 100) : 0,
      xpEarned: a.xpEarned,
      isExam: a.isExam,
    })),
    trends: {
      thisWeekXp,
      lastWeekXp,
      xpTrend,
      thisWeekQuizzes: sumField(thisWeekStats, 'quizzesTaken'),
      thisWeekCorrect: sumField(thisWeekStats, 'correctCount'),
    },
  });
}
