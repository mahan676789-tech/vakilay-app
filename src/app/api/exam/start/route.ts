import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, bumpUserStreak } from '@/lib/auth';

// Start a full exam: 30 random questions from all subjects, 60 minutes
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const questionCount = Math.min(40, Math.max(10, body.questionCount || 30));
  const timeLimitMin = Math.min(120, Math.max(30, body.timeLimitMin || 60));

  await bumpUserStreak(user.id);

  // Fetch all questions
  const allQuestions = await db.question.findMany({
    take: 200,
    include: {
      topic: { select: { subject: { select: { title: true, color: true } } } },
    },
  });
  if (allQuestions.length < 5) {
    return NextResponse.json({ error: 'not enough questions' }, { status: 400 });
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
      timeLimitSec: timeLimitMin * 60,
      isExam: true,
    },
  });

  return NextResponse.json({
    attemptId: attempt.id,
    mode: 'exam',
    timeLimitSec: timeLimitMin * 60,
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
      subjectTitle: q.topic.subject.title,
      subjectColor: q.topic.subject.color,
    })),
    totalQuestions: shuffled.length,
  });
}
