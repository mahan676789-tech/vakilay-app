import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, bumpUserStreak } from '@/lib/auth';

// POST: start a past exam - fetches questions from the template's questionIds
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { examTemplateId } = body;
  if (!examTemplateId) return NextResponse.json({ error: 'examTemplateId required' }, { status: 400 });

  const template = await db.examTemplate.findUnique({ where: { id: examTemplateId } });
  if (!template || !template.isPublished) {
    return NextResponse.json({ error: 'exam not found' }, { status: 404 });
  }

  await bumpUserStreak(user.id);

  // Get config for negative scoring
  const configs = await db.appConfig.findMany();
  const configMap = new Map(configs.map(c => [c.key, c.value]));
  const negativeRatio = parseInt(configMap.get('exam_negative_score_ratio') || '3', 10);
  const correctScore = parseInt(configMap.get('exam_correct_score') || '1', 10);

  // Get questions from template's questionIds, or random if not set
  let questionIds: string[] = [];
  if (template.questionIds) {
    questionIds = template.questionIds.split(',').filter(Boolean);
  }

  let questions;
  if (questionIds.length > 0) {
    questions = await db.question.findMany({
      where: { id: { in: questionIds } },
      include: { topic: { select: { subject: { select: { title: true, color: true, slug: true, icon: true } } } } },
    });
    // Sort to match template order
    questions.sort((a, b) => questionIds.indexOf(a.id) - questionIds.indexOf(b.id));
  } else {
    // Fallback: random questions
    questions = await db.question.findMany({
      include: { topic: { select: { subject: { select: { title: true, color: true, slug: true, icon: true } } } } },
    });
    questions = [...questions].sort(() => Math.random() - 0.5).slice(0, template.questionCount);
  }

  if (questions.length === 0) {
    return NextResponse.json({ error: 'no questions available' }, { status: 400 });
  }

  // Create exam attempt
  const attempt = await db.examAttempt.create({
    data: {
      userId: user.id,
      examTemplateId: template.id,
      mode: 'past_exam',
      title: template.title,
      totalQuestions: questions.length,
      status: 'in_progress',
      examYear: template.examYear,
    },
  });

  return NextResponse.json({
    attemptId: attempt.id,
    mode: 'past_exam',
    title: template.title,
    examYear: template.examYear,
    totalQuestions: questions.length,
    durationMin: template.durationMin,
    negativeScoreRatio: negativeRatio,
    correctScore,
    questions: questions.map((q, idx) => ({
      id: q.id,
      index: idx + 1,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      difficulty: q.difficulty,
      year: q.year,
      subject: q.topic.subject,
    })),
  });
}
