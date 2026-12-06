import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, bumpUserStreak } from '@/lib/auth';

// POST: create a new exam (full or custom)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { mode, subjectIds, questionCount, durationMin } = body;

  // Get exam config
  const configs = await db.appConfig.findMany();
  const configMap = new Map(configs.map(c => [c.key, c.value]));

  let finalQuestionCount: number;
  let finalDurationMin: number;
  let title: string;

  if (mode === 'full') {
    finalQuestionCount = parseInt(configMap.get('exam_full_question_count') || '100', 10);
    finalDurationMin = parseInt(configMap.get('exam_full_duration_min') || '190', 10);
    title = 'آزمون کامل شبیه‌ساز';
  } else if (mode === 'custom') {
    finalQuestionCount = Math.min(
      parseInt(configMap.get('exam_custom_max_questions') || '100', 10),
      Math.max(5, questionCount || 30)
    );
    finalDurationMin = Math.min(
      parseInt(configMap.get('exam_custom_max_duration') || '300', 10),
      Math.max(5, durationMin || 60)
    );
    title = 'آزمون سفارشی';
  } else {
    return NextResponse.json({ error: 'invalid mode' }, { status: 400 });
  }

  await bumpUserStreak(user.id);

  // Fetch questions
  let questions;
  if (mode === 'custom' && subjectIds?.length > 0) {
    questions = await db.question.findMany({
      where: { topic: { subjectId: { in: subjectIds } } },
      include: {
        topic: { select: { subject: { select: { title: true, color: true, slug: true, icon: true } } } },
      },
    });
  } else {
    questions = await db.question.findMany({
      include: {
        topic: { select: { subject: { select: { title: true, color: true, slug: true, icon: true } } } },
      },
    });
  }

  if (questions.length < 5) {
    return NextResponse.json({ error: 'سوال کافی وجود ندارد' }, { status: 400 });
  }

  // Shuffle and pick
  const shuffled = [...questions].sort(() => Math.random() - 0.5).slice(0, Math.min(finalQuestionCount, questions.length));

  // Create exam attempt
  const attempt = await db.examAttempt.create({
    data: {
      userId: user.id,
      mode,
      title,
      totalQuestions: shuffled.length,
      status: 'in_progress',
    },
  });

  // Get config values for frontend
  const negativeRatio = parseInt(configMap.get('exam_negative_score_ratio') || '3', 10);
  const correctScore = parseInt(configMap.get('exam_correct_score') || '1', 10);

  return NextResponse.json({
    attemptId: attempt.id,
    mode,
    title,
    totalQuestions: shuffled.length,
    durationMin: finalDurationMin,
    negativeScoreRatio: negativeRatio,
    correctScore,
    questions: shuffled.map((q, idx) => ({
      id: q.id,
      index: idx + 1,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice, // sent only after submit for security
      explanation: q.explanation,
      difficulty: q.difficulty,
      year: q.year,
      subject: q.topic.subject,
    })),
  });
}
