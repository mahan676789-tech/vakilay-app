// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin } from '@/lib/admin';

// GET: admin dashboard stats
export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);

  const [
    totalUsers,
    activeToday,
    totalQuestions,
    totalAttempts,
    totalExams,
    questionsLast30Days,
    pendingUserQuestions,
    pendingReports,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { lastActiveDate: todayStart.toISOString().slice(0, 10) } }),
    db.question.count(),
    db.userAnswer.count(),
    db.examAttempt.count({ where: { status: 'completed' } }),
    db.question.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
    db.userQuestion.count({ where: { status: 'pending' } }),
    db.questionReport.count({ where: { status: 'open' } }),
  ]);

  // Weekly user growth: last 8 weeks
  const weeklyGrowth: Array<{ week: string; count: number }> = [];
  for (let i = 7; i >= 0; i--) {
    const weekStart = new Date(now.getTime() - i * 7 * 86400000);
    const weekEnd = new Date(weekStart.getTime() + 7 * 86400000);
    const count = await db.user.count({
      where: { createdAt: { gte: weekStart, lt: weekEnd } },
    });
    weeklyGrowth.push({
      week: weekStart.toISOString().slice(0, 10),
      count,
    });
  }

  // Approval queue: latest 5 pending user questions
  const approvalQueue = await db.userQuestion.findMany({
    where: { status: 'pending' },
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: { author: { select: { name: true } } },
  });

  return NextResponse.json({
    stats: {
      totalUsers,
      activeToday,
      totalQuestions,
      totalAttempts,
      totalExams,
      questionsLast30Days,
      pendingUserQuestions,
      pendingReports,
    },
    weeklyGrowth,
    approvalQueue: approvalQueue.map(q => ({
      id: q.id,
      stem: q.stem,
      author: q.author?.name || 'ناشناس',
      createdAt: q.createdAt,
    })),
  });
}
