// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

async function checkBuilder() {
  const user = await getDefaultUser();
  if (!user) return { error: 'user not found', status: 404 };
  if (!user.isBuilder) return { error: 'دسترسی سازنده ندارید', status: 403 };
  return { user };
}

// GET: builder dashboard stats
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const [
    subjectsCount,
    topicsCount,
    questionsCount,
    lessonsCount,
    badgesCount,
    missionsCount,
    legalDocsCount,
    userQuestionsCount,
    pendingUserQuestionsCount,
    usersCount,
    quizAttemptsCount,
  ] = await Promise.all([
    db.subject.count(),
    db.topic.count(),
    db.question.count(),
    db.lesson.count(),
    db.badge.count(),
    db.dailyMission.count(),
    db.legalDocument.count(),
    db.userQuestion.count(),
    db.userQuestion.count({ where: { status: 'pending' } }),
    db.user.count(),
    db.quizAttempt.count({ where: { finishedAt: { not: null } } }),
  ]);

  // Questions by subject
  const questionsBySubject = await db.question.findMany({
    select: { topic: { select: { subject: { select: { title: true, color: true } } } } },
  });
  const subjectQuestionMap = new Map<string, { count: number; color: string }>();
  for (const q of questionsBySubject) {
    const title = q.topic.subject.title;
    const color = q.topic.subject.color;
    if (!subjectQuestionMap.has(title)) {
      subjectQuestionMap.set(title, { count: 0, color });
    }
    subjectQuestionMap.get(title)!.count++;
  }

  return NextResponse.json({
    stats: {
      subjects: subjectsCount,
      topics: topicsCount,
      questions: questionsCount,
      lessons: lessonsCount,
      badges: badgesCount,
      missions: missionsCount,
      legalDocs: legalDocsCount,
      userQuestions: userQuestionsCount,
      pendingUserQuestions: pendingUserQuestionsCount,
      users: usersCount,
      quizAttempts: quizAttemptsCount,
    },
    questionsBySubject: Array.from(subjectQuestionMap.entries()).map(([title, data]) => ({
      subject: title,
      count: data.count,
      color: data.color,
    })),
  });
}
