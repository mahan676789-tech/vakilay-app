// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list published past exams with user's attempt status
export async function GET() {
  const user = await getDefaultUser();

  const exams = await db.examTemplate.findMany({
    where: { isPublished: true, examYear: { not: null } },
    orderBy: { examYear: 'desc' },
  });

  // Get user's attempts for these exams
  let attempts: any[] = [];
  if (user) {
    attempts = await db.examAttempt.findMany({
      where: { userId: user.id, mode: 'past_exam', status: 'completed' },
      orderBy: { startedAt: 'desc' },
      select: { id: true, examTemplateId: true, score: true, correctCount: true, totalQuestions: true, startedAt: true },
    });
  }

  const attemptMap = new Map<string, any>();
  for (const a of attempts) {
    if (a.examTemplateId && !attemptMap.has(a.examTemplateId)) {
      attemptMap.set(a.examTemplateId, a);
    }
  }

  return NextResponse.json({
    exams: exams.map(e => ({
      id: e.id,
      title: e.title,
      description: e.description,
      examYear: e.examYear,
      examSession: e.examSession,
      examCenter: e.examCenter,
      questionCount: e.questionCount,
      durationMin: e.durationMin,
      userAttempt: attemptMap.get(e.id) || null,
    })),
  });
}
