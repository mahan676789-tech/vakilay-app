// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkBuilder } from '@/lib/builder';

// GET: question-level analytics - which questions are most missed, easiest, etc.
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  // Get all user answers with question info
  const answers = await db.userAnswer.findMany({
    select: {
      isCorrect: true,
      questionId: true,
    },
  });

  // Aggregate per question
  const questionStats = new Map<string, { total: number; correct: number }>();
  for (const a of answers) {
    if (!questionStats.has(a.questionId)) {
      questionStats.set(a.questionId, { total: 0, correct: 0 });
    }
    const s = questionStats.get(a.questionId)!;
    s.total++;
    if (a.isCorrect) s.correct++;
  }

  // Get question details for top stats
  const questionIds = Array.from(questionStats.keys());
  const questions = await db.question.findMany({
    where: { id: { in: questionIds } },
    include: {
      topic: {
        select: {
          title: true,
          subject: { select: { title: true, color: true } },
        },
      },
    },
    take: 500,
  });

  const questionsWithStats = questions.map((q) => {
    const s = questionStats.get(q.id) || { total: 0, correct: 0 };
    const accuracy = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
    return {
      id: q.id,
      stem: q.stem.slice(0, 80) + (q.stem.length > 80 ? '...' : ''),
      difficulty: q.difficulty,
      year: q.year,
      correctChoice: q.correctChoice,
      subject: q.topic.subject.title,
      subjectColor: q.topic.subject.color,
      topic: q.topic.title,
      timesAnswered: s.total,
      correctCount: s.correct,
      accuracy,
    };
  });

  // Sort by different criteria
  const hardest = [...questionsWithStats].sort((a, b) => a.accuracy - b.accuracy).slice(0, 20);
  const easiest = [...questionsWithStats].sort((a, b) => b.accuracy - a.accuracy).slice(0, 10);
  const mostAnswered = [...questionsWithStats].sort((a, b) => b.timesAnswered - a.timesAnswered).slice(0, 10);

  // Questions never answered
  const allQuestionIds = await db.question.findMany({ select: { id: true } });
  const neverAnswered = allQuestionIds.filter((q) => !questionStats.has(q.id));

  // Overall stats
  const totalAnswers = answers.length;
  const totalCorrect = answers.filter((a) => a.isCorrect).length;
  const overallAccuracy = totalAnswers > 0 ? Math.round((totalCorrect / totalAnswers) * 100) : 0;

  // By difficulty
  const byDifficulty = { easy: { total: 0, correct: 0 }, medium: { total: 0, correct: 0 }, hard: { total: 0, correct: 0 } };
  for (const q of questionsWithStats) {
    const d = (q.difficulty || 'medium') as keyof typeof byDifficulty;
    if (byDifficulty[d]) {
      byDifficulty[d].total += q.timesAnswered;
      byDifficulty[d].correct += q.correctCount;
    }
  }

  return NextResponse.json({
    overall: {
      totalQuestions: allQuestionIds.length,
      totalAnswers,
      overallAccuracy,
      neverAnsweredCount: neverAnswered.length,
    },
    hardest,
    easiest,
    mostAnswered,
    byDifficulty: {
      easy: { ...byDifficulty.easy, accuracy: byDifficulty.easy.total > 0 ? Math.round((byDifficulty.easy.correct / byDifficulty.easy.total) * 100) : 0 },
      medium: { ...byDifficulty.medium, accuracy: byDifficulty.medium.total > 0 ? Math.round((byDifficulty.medium.correct / byDifficulty.medium.total) * 100) : 0 },
      hard: { ...byDifficulty.hard, accuracy: byDifficulty.hard.total > 0 ? Math.round((byDifficulty.hard.correct / byDifficulty.hard.total) * 100) : 0 },
    },
  });
}
