// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, levelProgress, xpForLevel, getMasteryTier, updateMissionProgress } from '@/lib/auth';
import { getTodayView } from '@/lib/smart-planner';

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 401 });

  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();
  const dayOfWeek = (now.getDay() + 1) % 7; // Sat=0 ... Fri=6 (Tehran week)
  const year = now.getFullYear();

  const [subjects, dailyChallenge, activities, badges, leaderboard, userBadges, weeklyStats, missions] = await Promise.all([
    db.subject.findMany({
      orderBy: { order: 'asc' },
      include: {
        topics: {
          select: {
            id: true,
            title: true,
            order: true,
            _count: { select: { questions: true } },
            lesson: { select: { id: true, isUserCreated: true } },
          },
        },
      },
    }),
    db.dailyChallenge.findUnique({ where: { date: today } }),
    db.activity.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    db.badge.findMany({ orderBy: [{ tier: 'asc' }, { title: 'asc' }] }),
    db.leaderboardEntry.findMany({ orderBy: { xp: 'desc' }, take: 10 }),
    db.userBadge.findMany({
      where: { userId: user.id },
      include: { badge: true },
    }),
    db.weeklyStat.findMany({
      where: { userId: user.id, date: { gte: new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10) } },
      orderBy: { date: 'asc' },
    }),
    db.dailyMission.findMany(),
  ]);

  // Topic progress stats
  const progressRows = await db.topicProgress.findMany({
    where: { userId: user.id, isRead: true },
    select: { topicId: true },
  });
  const readTopicIds = new Set(progressRows.map((p) => p.topicId));
  const subjectsWithProgress = subjects.map((s) => {
    const visibleTopics = s.topics.filter(t => t.title !== 'درس‌نامه‌های من' && !t.lesson?.isUserCreated);
    const sortedTopics = [...visibleTopics].sort((a, b) => a.order - b.order);
    const totalTopics = visibleTopics.length;
    const totalQuestions = visibleTopics.reduce((acc, t) => acc + t._count.questions, 0);
    const readTopics = visibleTopics.filter((t) => readTopicIds.has(t.id)).length;
    // Next unread topic WITH a lesson — exact target for «ادامه یادگیری» direct jump
    const nextTopicRaw = sortedTopics.find((t) => !readTopicIds.has(t.id) && t.lesson);
    const nextTopic = nextTopicRaw ? { id: nextTopicRaw.id, title: nextTopicRaw.title } : null;
    return {
      id: s.id,
      slug: s.slug,
      title: s.title,
      description: s.description,
      icon: s.icon,
      color: s.color,
      order: s.order,
      totalTopics,
      readTopics,
      totalQuestions,
      progress: totalTopics > 0 ? Math.round((readTopics / totalTopics) * 100) : 0,
      nextTopic,
    };
  });

  const totalTopics = subjectsWithProgress.reduce((a, s) => a + s.totalTopics, 0);
  const readTopicsAll = subjectsWithProgress.reduce((a, s) => a + s.readTopics, 0);
  const totalQuestionsAvailable = subjectsWithProgress.reduce(
    (a, s) => a + s.totalQuestions,
    0,
  );

  const accuracy =
    user.totalQuestions > 0
      ? Math.round((user.totalCorrect / user.totalQuestions) * 100)
      : 0;

  const userRank = leaderboard.findIndex((e) => e.isUser) + 1;

  // Get user missions for today
  const userMissions = await db.userMission.findMany({
    where: { userId: user.id, date: today },
    include: { mission: true },
  });
  const missionMap = new Map(userMissions.map((um) => [um.missionId, um]));

  // Ensure all missions exist for today
  const missionsWithData = missions.map((m) => {
    const um = missionMap.get(m.id);
    return {
      id: m.id,
      slug: m.slug,
      title: m.title,
      description: m.description,
      icon: m.icon,
      color: m.color,
      type: m.type,
      target: m.target,
      xpReward: m.xpReward,
      coinReward: m.coinReward,
      progress: um?.progress || 0,
      completed: um?.completed || false,
      claimedAt: um?.claimedAt || null,
    };
  });

  // Weekly chart data - fill in missing days
  const weeklyData: Array<{
    date: string;
    dayName: string;
    xpEarned: number;
    quizzesTaken: number;
    correctCount: number;
    questionsAns: number;
    lessonsRead: number;
  }> = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date(Date.now() - i * 86400000);
    const dateStr = date.toISOString().slice(0, 10);
    const stat = weeklyStats.find((s) => s.date === dateStr);
    const dayName = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'][date.getDay()];
    weeklyData.push({
      date: dateStr,
      dayName,
      xpEarned: stat?.xpEarned || 0,
      quizzesTaken: stat?.quizzesTaken || 0,
      correctCount: stat?.correctCount || 0,
      questionsAns: stat?.questionsAns || 0,
      lessonsRead: stat?.lessonsRead || 0,
    });
  }
  const weeklyXpTotal = weeklyData.reduce((a, d) => a + d.xpEarned, 0);
  const weeklyQuizzesTotal = weeklyData.reduce((a, d) => a + d.quizzesTaken, 0);

  // === Today's study plan — سیستم هوشمند (برنامه هدف‌محور + تطبیق خودکار) ===
  const todayView = await getTodayView(user.id);
  const planToday = {
    hasPlan: todayView.hasPlan,
    strategy: todayView.strategy,
    goalInfo: todayView.goalInfo,
    todayItems: todayView.todayItems.map((item) => ({
      id: item.id,
      hour: item.hour,
      activityType: item.activityType,
      isCompleted: item.isCompleted,
      subject: item.subject,
      title: item.title,
      detail: item.detail,
      xpReward: item.xpReward,
      targetCount: item.targetCount,
      doneCount: item.doneCount,
      priority: item.priority,
    })),
  };

  // === Mistake stats (still-wrong questions grouped by subject) ===
  const wrongAnswers = await db.userAnswer.findMany({
    where: { isCorrect: false, attempt: { userId: user.id } },
    select: { questionId: true },
    distinct: ['questionId'],
  });
  const wrongQuestionIds = wrongAnswers.map((a) => a.questionId);
  let mistakes: { total: number; topSubject: { title: string; slug: string; count: number } | null } = { total: 0, topSubject: null };
  if (wrongQuestionIds.length > 0) {
    const correctAnswers = await db.userAnswer.findMany({
      where: { isCorrect: true, attempt: { userId: user.id }, questionId: { in: wrongQuestionIds } },
      select: { questionId: true },
      distinct: ['questionId'],
    });
    const correctSet = new Set(correctAnswers.map((a) => a.questionId));
    const stillWrong = wrongQuestionIds.filter((id) => !correctSet.has(id));
    if (stillWrong.length > 0) {
      const mq = await db.question.findMany({
        where: { id: { in: stillWrong } },
        select: { topic: { select: { subject: { select: { title: true, slug: true } } } } },
      });
      const bySubject = new Map<string, { title: string; slug: string; count: number }>();
      for (const q of mq) {
        const s = q.topic?.subject;
        if (!s) continue;
        const prev = bySubject.get(s.slug);
        if (prev) prev.count++;
        else bySubject.set(s.slug, { title: s.title, slug: s.slug, count: 1 });
      }
      const top = [...bySubject.values()].sort((a, b) => b.count - a.count)[0] || null;
      mistakes = { total: stillWrong.length, topSubject: top };
    }
  }

  // === Flashcards due (personal overdue + unseen global cards) ===
  const [duePersonalCount, globalCards, myCards] = await Promise.all([
    db.flashcard.count({ where: { userId: user.id, isGlobal: false, nextReviewAt: { lte: now } } }),
    db.flashcard.findMany({ where: { isGlobal: true }, select: { front: true, back: true } }),
    db.flashcard.findMany({ where: { userId: user.id, isGlobal: false }, select: { front: true, back: true } }),
  ]);
  const seenKeys = new Set(myCards.map((c) => c.front + '|' + c.back));
  const dueGlobalsCount = globalCards.filter((g) => !seenKeys.has(g.front + '|' + g.back)).length;
  const flashcardsDue = duePersonalCount + dueGlobalsCount;

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      avatar: user.avatar,
      xp: user.xp,
      level: user.level,
      streak: user.streak,
      coins: user.coins,
      accuracy,
      totalQuizzes: user.totalQuizzes,
      totalCorrect: user.totalCorrect,
      totalQuestions: user.totalQuestions,
      totalLessons: user.totalLessons,
    },
    progress: {
      currentLevelXp: xpForLevel(user.level),
      nextLevelXp: xpForLevel(user.level + 1),
      levelProgress: levelProgress(user.xp, user.level),
    },
    stats: {
      totalSubjects: subjectsWithProgress.length,
      totalTopics,
      readTopics: readTopicsAll,
      totalQuestionsAvailable,
      overallProgress: totalTopics > 0 ? Math.round((readTopicsAll / totalTopics) * 100) : 0,
      weeklyXpTotal,
      weeklyQuizzesTotal,
    },
    weeklyChart: weeklyData,
    dailyChallenge,
    recentActivities: activities,
    subjects: subjectsWithProgress,
    leaderboard,
    userRank,
    missions: missionsWithData,
    planToday,
    mistakes,
    flashcardsDue,
    badges: {
      earned: userBadges.map((ub) => ({ ...ub.badge, earnedAt: ub.earnedAt })),
      available: badges,
      totalEarned: userBadges.length,
      totalBadges: badges.length,
    },
  });
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}
