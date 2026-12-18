// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

const DAY_NAMES = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];

// Helper: convert JS getDay() (0=Sun..6=Sat) to Persian week (0=Sat..6=Fri)
function persianDayOfWeek(jsDay: number): number {
  return (jsDay + 1) % 7;
}

// Helper: get today's YYYY-MM-DD in local timezone (Asia/Tehran offset ~+03:30)
function todayLocalISO(): string {
  const now = new Date();
  const tehranOffsetMs = 3.5 * 3600 * 1000; // +03:30
  const shifted = new Date(now.getTime() + tehranOffsetMs);
  return shifted.toISOString().slice(0, 10);
}

// Helper: convert any Date to local YYYY-MM-DD
function dateKey(d: Date): string {
  const tehranOffsetMs = 3.5 * 3600 * 1000;
  const shifted = new Date(d.getTime() + tehranOffsetMs);
  return shifted.toISOString().slice(0, 10);
}

type ActivityKey = 'lesson' | 'quiz' | 'flashcard' | 'exam' | 'review';

function normalizeActivity(t: string): ActivityKey {
  if (t === 'lesson') return 'lesson';
  if (t === 'quiz' || t === 'practice') return 'quiz';
  if (t === 'flashcard') return 'flashcard';
  if (t === 'exam') return 'exam';
  if (t === 'review') return 'review';
  return 'quiz';
}

export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // ===== 1. Fetch all relevant data in parallel =====
  const today = todayLocalISO();
  const todayStart = new Date(today + 'T00:00:00Z');

  const [timeLogs, quizAttempts, examAttempts, userAnswers, flashcards, topicProgress, subjects] = await Promise.all([
    db.timeLog.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    }),
    db.quizAttempt.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: 'asc' },
    }),
    db.examAttempt.findMany({
      where: { userId: user.id, status: 'completed' },
      orderBy: { startedAt: 'asc' },
    }),
    db.userAnswer.findMany({
      where: { attempt: { userId: user.id } },
      include: {
        question: {
          select: {
            difficulty: true,
            topic: {
              select: {
                subjectId: true,
                subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
              },
            },
          },
        },
      },
    }),
    db.flashcard.findMany({
      where: { userId: user.id },
      select: { id: true, lastReviewAt: true, subjectId: true, repetitions: true, lapses: true, updatedAt: true },
    }),
    db.topicProgress.findMany({
      where: { userId: user.id },
      include: {
        topic: {
          select: {
            subjectId: true,
            subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
            lesson: { select: { duration: true } },
          },
        },
      },
    }),
    db.subject.findMany({
      orderBy: { order: 'asc' },
      include: { topics: { select: { id: true, _count: { select: { questions: true } } } } },
    }),
  ]);

  // ===== 2. Build a unified day-keyed time map =====
  const dayMinutes = new Map<string, number>();
  const activityMinutesTotal: Record<ActivityKey, number> = { lesson: 0, quiz: 0, flashcard: 0, exam: 0, review: 0 };

  function bumpDay(day: string, activityType: string, sec: number) {
    if (sec <= 0) return;
    dayMinutes.set(day, (dayMinutes.get(day) || 0) + sec);
    const key = normalizeActivity(activityType);
    activityMinutesTotal[key] += sec;
  }

  // 2a. Ingest TimeLogs
  for (const log of timeLogs) {
    const day = dateKey(log.createdAt);
    bumpDay(day, log.activityType, log.durationSec);
  }

  // 2b. Ingest QuizAttempts (mode = practice | topic | subject | timed | challenge)
  const quizAnswerTimeByAttempt = new Map<string, number>();
  for (const ua of userAnswers) {
    if (!ua.attemptId) continue;
    quizAnswerTimeByAttempt.set(ua.attemptId, (quizAnswerTimeByAttempt.get(ua.attemptId) || 0) + (ua.timeSpentSec || 0));
  }
  for (const qa of quizAttempts) {
    const day = dateKey(qa.startedAt);
    if (qa.finishedAt && qa.durationSec > 0) {
      bumpDay(day, 'quiz', qa.durationSec);
    } else {
      const est = quizAnswerTimeByAttempt.get(qa.id) || 0;
      if (est > 0) bumpDay(day, 'quiz', est);
    }
  }

  // 2c. Ingest ExamAttempts
  for (const ea of examAttempts) {
    const day = dateKey(ea.startedAt);
    const dur = Math.max(0, ea.durationSec);
    bumpDay(day, 'exam', dur);
  }

  // 2d. Ingest TopicProgress for lesson reads (estimate Lesson.duration if available)
  for (const tp of topicProgress) {
    if (!tp.readAt) continue;
    const day = dateKey(tp.readAt);
    const lessonDuration = tp.topic?.lesson?.duration || 5; // default 5 minutes
    bumpDay(day, 'lesson', lessonDuration * 60);
  }

  // 2e. Ingest Flashcard reviews (estimate 30 sec per review)
  const flashcardReviewsByDay = new Map<string, number>();
  for (const fc of flashcards) {
    if (!fc.lastReviewAt) continue;
    const day = dateKey(fc.lastReviewAt);
    const count = Math.max(1, fc.repetitions);
    flashcardReviewsByDay.set(day, (flashcardReviewsByDay.get(day) || 0) + count * 30);
  }
  for (const [day, sec] of flashcardReviewsByDay.entries()) {
    bumpDay(day, 'flashcard', sec);
  }

  // ===== 3. Live stats cards =====
  const todayMinutes = Math.floor((dayMinutes.get(today) || 0) / 60);
  let weekSec = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(todayStart.getTime() - i * 86400000);
    const day = dateKey(d);
    weekSec += dayMinutes.get(day) || 0;
  }
  const weekMinutes = Math.floor(weekSec / 60);

  const totalAttempts = userAnswers.length;
  const totalCorrect = userAnswers.filter((ua) => ua.isCorrect).length;
  const successRate = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  // ===== 4. Time distribution donut =====
  const totalSecAll =
    activityMinutesTotal.lesson +
    activityMinutesTotal.quiz +
    activityMinutesTotal.flashcard +
    activityMinutesTotal.exam +
    activityMinutesTotal.review;

  const timeDistribution = [
    { type: 'lesson', label: 'درس‌نامه', minutes: Math.round(activityMinutesTotal.lesson / 60), color: '#6C56C9', seconds: activityMinutesTotal.lesson },
    { type: 'quiz', label: 'تمرین سوال', minutes: Math.round(activityMinutesTotal.quiz / 60), color: '#B7A6F6', seconds: activityMinutesTotal.quiz },
    { type: 'flashcard', label: 'فلش‌کارت', minutes: Math.round(activityMinutesTotal.flashcard / 60), color: '#DACEFC', seconds: activityMinutesTotal.flashcard },
    { type: 'exam', label: 'آزمون', minutes: Math.round(activityMinutesTotal.exam / 60), color: '#A1A1AA', seconds: activityMinutesTotal.exam },
  ].filter((d) => d.seconds > 0);

  // ===== 5. Daily minutes bar chart (last 7 days) =====
  const dailyMinutes: Array<{ date: string; day: string; minutes: number; seconds: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(todayStart.getTime() - i * 86400000);
    const day = dateKey(d);
    const sec = dayMinutes.get(day) || 0;
    const jsDay = d.getUTCDay();
    dailyMinutes.push({
      date: day,
      day: DAY_NAMES[persianDayOfWeek(jsDay)],
      minutes: Math.round(sec / 60),
      seconds: sec,
    });
  }

  // ===== 6. Heatmap calendar (90 days) =====
  const heatmap: Array<{ date: string; minutes: number; level: 0 | 1 | 2 | 3 | 4 | 5 }> = [];
  for (let i = 89; i >= 0; i--) {
    const d = new Date(todayStart.getTime() - i * 86400000);
    const day = dateKey(d);
    const sec = dayMinutes.get(day) || 0;
    const minutes = Math.floor(sec / 60);
    let level: 0 | 1 | 2 | 3 | 4 | 5 = 0;
    if (minutes === 0) level = 0;
    else if (minutes < 15) level = 1;
    else if (minutes < 30) level = 2;
    else if (minutes < 60) level = 3;
    else if (minutes < 120) level = 4;
    else level = 5;
    heatmap.push({ date: day, minutes, level });
  }

  // ===== 7. Subject radar (mastery + attempts) =====
  const subjectStats = new Map<string, {
    subjectId: string;
    title: string;
    slug: string;
    color: string;
    icon: string;
    attempts: number;
    correct: number;
    lastAttemptAt: Date | null;
  }>();

  for (const s of subjects) {
    subjectStats.set(s.id, {
      subjectId: s.id,
      title: s.title,
      slug: s.slug,
      color: s.color,
      icon: s.icon,
      attempts: 0,
      correct: 0,
      lastAttemptAt: null,
    });
  }

  for (const ua of userAnswers) {
    const subj = ua.question?.topic?.subject;
    if (!subj) continue;
    const entry = subjectStats.get(subj.id);
    if (!entry) continue;
    entry.attempts++;
    if (ua.isCorrect) entry.correct++;
  }

  // For QuizAttempts, set lastAttemptAt per subject
  for (const qa of quizAttempts) {
    if (qa.subjectId) {
      const entry = subjectStats.get(qa.subjectId);
      if (entry && (!entry.lastAttemptAt || qa.startedAt > entry.lastAttemptAt)) {
        entry.lastAttemptAt = qa.startedAt;
      }
    }
  }

  const subjectRadar = Array.from(subjectStats.values())
    .filter((s) => s.attempts > 0)
    .map((s) => {
      const accuracy = s.attempts > 0 ? Math.round((s.correct / s.attempts) * 100) : 0;
      const isWeak = s.attempts >= 10 && accuracy < 50;
      return {
        subjectId: s.subjectId,
        title: s.title,
        slug: s.slug,
        color: s.color,
        icon: s.icon,
        attempts: s.attempts,
        correct: s.correct,
        accuracy,
        isWeak,
        mastery: accuracy,
      };
    })
    .sort((a, b) => b.attempts - a.attempts);

  // ===== 8. Weaknesses table (subjects with >= 10 attempts, sorted by accuracy asc) =====
  const weaknesses = subjectRadar
    .filter((s) => s.attempts >= 10)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 10)
    .map((s) => ({
      subjectId: s.subjectId,
      title: s.title,
      slug: s.slug,
      color: s.color,
      icon: s.icon,
      accuracy: s.accuracy,
      attempts: s.attempts,
      lastReviewedAt: subjectStats.get(s.subjectId)?.lastAttemptAt || null,
    }));

  // ===== 9. Records =====
  const activeDays = Array.from(dayMinutes.keys()).filter((d) => (dayMinutes.get(d) || 0) > 0).sort();
  let longestStreak = 0;
  let currentStreakCount = 0;
  let prevDay: Date | null = null;
  for (const d of activeDays) {
    const date = new Date(d);
    if (prevDay) {
      const diffDays = Math.round((date.getTime() - prevDay.getTime()) / 86400000);
      if (diffDays === 1) currentStreakCount++;
      else currentStreakCount = 1;
    } else {
      currentStreakCount = 1;
    }
    longestStreak = Math.max(longestStreak, currentStreakCount);
    prevDay = date;
  }
  longestStreak = Math.max(longestStreak, user.streak || 0);

  let bestDayMinutes = 0;
  let bestDayDate: string | null = null;
  for (const [day, sec] of dayMinutes.entries()) {
    const min = Math.floor(sec / 60);
    if (min > bestDayMinutes) {
      bestDayMinutes = min;
      bestDayDate = day;
    }
  }

  const examScores = examAttempts.map((e) => e.score).filter((s) => s > 0);
  const bestExamScore = examScores.length > 0 ? Math.max(...examScores) : 0;

  // ===== 10. hasAnyActivity flag =====
  const hasAnyActivity =
    totalAttempts > 0 ||
    examAttempts.length > 0 ||
    timeLogs.length > 0 ||
    flashcards.some((f) => f.lastReviewAt) ||
    topicProgress.some((tp) => tp.isRead);

  return NextResponse.json({
    hasAnyActivity,
    liveStats: {
      todayMinutes,
      weekMinutes,
      totalAttempts,
      successRate,
      totalCorrect,
    },
    timeDistribution,
    dailyMinutes,
    heatmap,
    subjectRadar,
    weaknesses,
    records: {
      longestStreak,
      bestDayMinutes,
      bestDayDate,
      bestExamScore,
      currentStreak: user.streak || 0,
    },
    totals: {
      totalTimeMinutes: Math.round(totalSecAll / 60),
      activeDays: activeDays.length,
    },
  });
}
