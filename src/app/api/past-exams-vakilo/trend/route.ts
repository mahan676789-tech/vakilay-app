// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: trend analysis for past exams
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // Get all past exam attempts (completed)
  const attempts = await db.examAttempt.findMany({
    where: { userId: user.id, mode: 'past_exam', status: 'completed' },
    orderBy: { startedAt: 'asc' },
    include: {
      answers: {
        include: {
          question: {
            select: {
              topic: { select: { subject: { select: { title: true, slug: true, color: true } } } },
            },
          },
        },
      },
    },
  });

  if (attempts.length === 0) {
    return NextResponse.json({
      attempts: [],
      trend: [],
      bySubject: [],
      motivationalMessages: ['هنوز آزمون گذشته‌ای انجام نداده‌ای. یکی شروع کن!'],
      bestScore: 0,
    });
  }

  // Build trend data (score over time)
  const trend = attempts.map(a => ({
    id: a.id,
    title: a.title,
    examYear: a.examYear,
    score: a.score,
    maxScore: a.totalQuestions,
    percentage: a.totalQuestions > 0 ? Math.round((a.correctCount / a.totalQuestions) * 100) : 0,
    correctCount: a.correctCount,
    totalQuestions: a.totalQuestions,
    date: a.startedAt,
  }));

  const bestScore = Math.max(...trend.map(t => t.score));

  // Per-subject analysis across last 3 exams
  const last3 = attempts.slice(-3);
  const subjectStats: Record<string, { correct: number; total: number; attempts: number }> = {};

  for (const attempt of last3) {
    for (const answer of attempt.answers) {
      const subjectTitle = answer.question?.topic?.subject?.title || 'نامشخص';
      if (!subjectStats[subjectTitle]) {
        subjectStats[subjectTitle] = { correct: 0, total: 0, attempts: 0 };
      }
      subjectStats[subjectTitle].total++;
      subjectStats[subjectTitle].attempts++;
      if (answer.isCorrect) subjectStats[subjectTitle].correct++;
    }
  }

  const bySubject = Object.entries(subjectStats).map(([subject, stats]) => ({
    subject,
    correct: stats.correct,
    total: stats.total,
    percentage: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
  })).sort((a, b) => b.percentage - a.percentage);

  // Compare last two exams per subject
  const motivationalMessages: string[] = [];
  if (attempts.length >= 2) {
    const last = attempts[attempts.length - 1];
    const prev = attempts[attempts.length - 2];

    // Per subject comparison
    const lastBySubject: Record<string, { correct: number; total: number }> = {};
    const prevBySubject: Record<string, { correct: number; total: number }> = {};

    for (const a of last.answers) {
      const s = a.question?.topic?.subject?.title || 'نامشخص';
      if (!lastBySubject[s]) lastBySubject[s] = { correct: 0, total: 0 };
      lastBySubject[s].total++;
      if (a.isCorrect) lastBySubject[s].correct++;
    }
    for (const a of prev.answers) {
      const s = a.question?.topic?.subject?.title || 'نامشخص';
      if (!prevBySubject[s]) prevBySubject[s] = { correct: 0, total: 0 };
      prevBySubject[s].total++;
      if (a.isCorrect) prevBySubject[s].correct++;
    }

    for (const subject of Object.keys(lastBySubject)) {
      const lastPct = lastBySubject[subject].total > 0 ? (lastBySubject[subject].correct / lastBySubject[subject].total) * 100 : 0;
      const prevPct = prevBySubject[subject] && prevBySubject[subject].total > 0
        ? (prevBySubject[subject].correct / prevBySubject[subject].total) * 100 : 0;
      const diff = Math.round(lastPct - prevPct);

      if (diff > 5) {
        motivationalMessages.push(`در ${subject} ${diff}٪ بهتر شدی!`);
      } else if (diff < -5) {
        motivationalMessages.push(`در ${subject} ${Math.abs(diff)}٪ افت داشتی. تمرین بیشتر لازم است.`);
      } else {
        motivationalMessages.push(`در ${subject} ثابت مانده‌ای. ادامه بده!`);
      }
    }
  } else {
    motivationalMessages.push('اولین آزمون گذشته‌ات را انجام دادی! ادامه بده.');
  }

  // Overall trend message
  if (trend.length >= 2) {
    const lastScore = trend[trend.length - 1].percentage;
    const prevScore = trend[trend.length - 2].percentage;
    if (lastScore > prevScore) {
      motivationalMessages.unshift(`جهش ${lastScore - prevScore} درصدی افزایش داشته! عالی پیش می‌روی.`);
    } else if (lastScore < prevScore) {
      motivationalMessages.unshift(`نترس! نمره کمی کاهش داشت. با تمرین بیشتر برمی‌گردی.`);
    }
  }

  return NextResponse.json({
    attempts: trend,
    trend,
    bySubject,
    motivationalMessages,
    bestScore,
    totalExamsTaken: attempts.length,
  });
}
