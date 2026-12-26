// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, getMasteryTier } from '@/lib/auth';

// GET: Smart study recommendations based on user's weak areas
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // Get all subjects with their topics and user progress
  const subjects = await db.subject.findMany({
    orderBy: { order: 'asc' },
    include: {
      topics: {
        orderBy: { order: 'asc' },
        include: {
          lesson: { select: { duration: true, isUserCreated: true } },
          _count: { select: { questions: true } },
        },
      },
    },
  });

  const progress = await db.topicProgress.findMany({
    where: { userId: user.id },
    select: {
      topicId: true,
      isRead: true,
      correctCount: true,
      totalAnswered: true,
      masteryLevel: true,
      lastAttemptAt: true,
    },
  });
  const progressMap = new Map(progress.map((p) => [p.topicId, p]));

  // Build topic list with priorities
  const allTopics = subjects.map((s) => {
    const topics = s.topics.filter((t) => t.title !== 'درس‌نامه‌های من' && !t.lesson?.isUserCreated).map((t) => {
      const p = progressMap.get(t.id);
      const mastery = p?.masteryLevel || 0;
      const isRead = p?.isRead || false;
      const totalAnswered = p?.totalAnswered || 0;
      const lastAttemptAt = p?.lastAttemptAt;

      // Priority calculation:
      // - Unread topics with no attempts: highest priority (10)
      // - Topics with low mastery (<50%): high priority (8)
      // - Topics not attempted in last 3 days: medium priority (5)
      // - Topics with decent mastery but not perfect: low priority (3)
      // - Mastered topics: skip (1)

      let priority = 1;
      let reason = '';

      if (!isRead && totalAnswered === 0) {
        priority = 10;
        reason = 'شروع نشده';
      } else if (mastery < 50) {
        priority = 9;
        reason = 'تسلط پایین';
      } else if (mastery < 80) {
        priority = 6;
        reason = 'نیاز به تمرین بیشتر';
      } else if (lastAttemptAt) {
        const daysSinceLastAttempt = Math.floor((Date.now() - lastAttemptAt.getTime()) / 86400000);
        if (daysSinceLastAttempt > 3) {
          priority = 7;
          reason = `مرور (${toFaDays(daysSinceLastAttempt)} روز از آخرین تمرین)`;
        } else {
          priority = 2;
          reason = 'تسلط خوب';
        }
      } else {
        priority = 4;
        reason = 'تسلط خوب';
      }

      return {
        topicId: t.id,
        topicTitle: t.title,
        topicDescription: t.description,
        subjectId: s.id,
        subjectTitle: s.title,
        subjectColor: s.color,
        subjectIcon: s.icon,
        questionCount: t._count.questions,
        duration: t.lesson?.duration || 10,
        hasLesson: !!t.lesson && t.lesson.isUserCreated !== true,
        isRead,
        mastery,
        masteryTier: getMasteryTier(mastery),
        totalAnswered,
        priority,
        reason,
      };
    });
    return topics;
  }).flat();

  // Sort by priority (highest first) and take top 3
  const recommendations = allTopics
    .filter(t => t.hasLesson)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 3);

  // Daily target: 30 minutes of study
  // - 1 unread lesson (10-15 min) + 1 quiz (10 min) + 1 review (5 min) = ~30 min
  const unreadTopics = allTopics.filter((t) => !t.isRead && t.hasLesson).slice(0, 2);
  const lowMasteryTopics = allTopics.filter((t) => t.isRead && t.mastery < 70 && t.totalAnswered > 0).slice(0, 2);
  const reviewTopics = allTopics.filter((t) => t.isRead && t.mastery >= 70).slice(0, 1);

  const todayPlan = [
    ...unreadTopics.map((t, i) => ({ ...t, planType: 'new' as const, planOrder: i + 1, planTime: t.duration })),
    ...lowMasteryTopics.map((t, i) => ({ ...t, planType: 'practice' as const, planOrder: unreadTopics.length + i + 1, planTime: 10 })),
    ...reviewTopics.map((t, i) => ({ ...t, planType: 'review' as const, planOrder: unreadTopics.length + lowMasteryTopics.length + i + 1, planTime: 5 })),
  ];

  const totalTime = todayPlan.reduce((acc, t) => acc + (t.planTime || 0), 0);

  // Get today's actual progress (lessons read + quizzes taken today)
  const today = new Date().toISOString().slice(0, 10);
  const todaysStats = await db.weeklyStat.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
  });

  return NextResponse.json({
    recommendations: recommendations.map((r, idx) => ({
      ...r,
      rank: idx + 1,
    })),
    todayPlan: todayPlan.map((t) => ({
      topicId: t.topicId,
      topicTitle: t.topicTitle,
      subjectTitle: t.subjectTitle,
      subjectColor: t.subjectColor,
      subjectIcon: t.subjectIcon,
      planType: t.planType,
      planOrder: t.planOrder,
      planTime: t.planTime,
      mastery: t.mastery,
      isRead: t.isRead,
      questionCount: t.questionCount,
      reason: t.reason,
    })),
    totalTime,
    todayProgress: {
      lessonsRead: todaysStats?.lessonsRead || 0,
      quizzesTaken: todaysStats?.quizzesTaken || 0,
      xpEarned: todaysStats?.xpEarned || 0,
    },
  });
}

function toFaDays(days: number): string {
  const faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(days).replace(/\d/g, (d) => faDigits[parseInt(d, 10)]);
}
