import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, bumpUserStreak } from '@/lib/auth';

// Start a past exam (all questions from a specific year)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { year, questionCount = 10 } = body;

  if (!year) return NextResponse.json({ error: 'year required' }, { status: 400 });

  await bumpUserStreak(user.id);

  // Fetch all questions for this year
  const allQuestions = await db.question.findMany({
    where: { year },
    include: {
      topic: { select: { subject: { select: { title: true, color: true } } } },
    },
  });

  if (allQuestions.length === 0) {
    return NextResponse.json({ error: 'no questions for this year' }, { status: 404 });
  }

  // Shuffle and pick
  const shuffled = [...allQuestions].sort(() => Math.random() - 0.5).slice(0, Math.min(questionCount, allQuestions.length));

  const attempt = await db.quizAttempt.create({
    data: {
      userId: user.id,
      mode: 'exam',
      totalQuestions: shuffled.length,
      correctCount: 0,
      xpEarned: 0,
      timeLimitSec: shuffled.length * 90, // 90 seconds per question
      isExam: true,
    },
  });

  return NextResponse.json({
    attemptId: attempt.id,
    mode: 'past-exam',
    year,
    timeLimitSec: shuffled.length * 90,
    questions: shuffled.map((q) => ({
      id: q.id,
      topicId: q.topicId,
      stem: q.stem,
      choice1: q.choice1,
      choice2: q.choice2,
      choice3: q.choice3,
      choice4: q.choice4,
      difficulty: q.difficulty,
      year: q.year,
      hint: q.hint,
      subjectTitle: q.topic.subject.title,
      subjectColor: q.topic.subject.color,
    })),
    totalQuestions: shuffled.length,
  });
}
