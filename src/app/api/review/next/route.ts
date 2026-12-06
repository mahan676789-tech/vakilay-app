// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: get questions due for review today
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const now = new Date();

  // Get all review items due for review (nextReviewAt <= now)
  const dueItems = await db.reviewItem.findMany({
    where: {
      userId: user.id,
      nextReviewAt: { lte: now },
    },
    include: {
      question: {
        include: {
          topic: {
            select: {
              title: true,
              subject: { select: { title: true, color: true, icon: true, slug: true } },
            },
          },
        },
      },
    },
    orderBy: { nextReviewAt: 'asc' },
    take: 20, // limit to 20 questions per session
  });

  // Also get questions the user answered wrong but hasn't started reviewing yet
  // (i.e., not in ReviewItem table yet but has wrong UserAnswer)
  const wrongAnswers = await db.userAnswer.findMany({
    where: {
      isCorrect: false,
      attempt: { userId: user.id },
      questionId: { notIn: (await db.reviewItem.findMany({ where: { userId: user.id }, select: { questionId: true } })).map((r) => r.questionId) },
    },
    include: {
      question: {
        include: {
          topic: {
            select: {
              title: true,
              subject: { select: { title: true, color: true, icon: true, slug: true } },
            },
          },
        },
      },
    },
    take: 10,
    distinct: ['questionId'],
  });

  // Create review items for newly discovered wrong questions
  for (const ua of wrongAnswers) {
    const existing = await db.reviewItem.findUnique({
      where: { userId_questionId: { userId: user.id, questionId: ua.questionId } },
    });
    if (!existing) {
      await db.reviewItem.create({
        data: {
          userId: user.id,
          questionId: ua.questionId,
          ease: 2.5,
          interval: 0,
          repetitions: 0,
          lapses: 0,
          status: 'learning',
          nextReviewAt: now,
        },
      });
    }
  }

  // Get stats
  const totalReviewItems = await db.reviewItem.count({ where: { userId: user.id } });
  const dueCount = dueItems.length + wrongAnswers.length;
  const learnedCount = await db.reviewItem.count({
    where: { userId: user.id, status: 'review' },
  });
  const learningCount = await db.reviewItem.count({
    where: { userId: user.id, status: 'learning' },
  });

  // Combine due items with newly discovered wrong answers
  const newQuestions = wrongAnswers.map((ua) => ({
    id: 'new-' + ua.questionId,
    questionId: ua.questionId,
    isNew: true,
    ease: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    status: 'learning',
    question: {
      id: ua.question.id,
      stem: ua.question.stem,
      choices: [ua.question.choice1, ua.question.choice2, ua.question.choice3, ua.question.choice4],
      correctChoice: ua.question.correctChoice,
      explanation: ua.question.explanation,
      hint: ua.question.hint,
      difficulty: ua.question.difficulty,
      year: ua.question.year,
      tags: ua.question.tags,
      topic: ua.question.topic,
    },
  }));

  const dueQuestions = dueItems.map((item) => ({
    id: item.id,
    questionId: item.questionId,
    isNew: false,
    ease: item.ease,
    interval: item.interval,
    repetitions: item.repetitions,
    lapses: item.lapses,
    status: item.status,
    lastReviewAt: item.lastReviewAt,
    question: {
      id: item.question.id,
      stem: item.question.stem,
      choices: [item.question.choice1, item.question.choice2, item.question.choice3, item.question.choice4],
      correctChoice: item.question.correctChoice,
      explanation: item.question.explanation,
      hint: item.question.hint,
      difficulty: item.question.difficulty,
      year: item.question.year,
      tags: item.question.tags,
      topic: item.question.topic,
    },
  }));

  return NextResponse.json({
    questions: [...newQuestions, ...dueQuestions],
    dueCount: dueCount,
    stats: {
      totalReviewItems,
      learnedCount,
      learningCount,
      dueToday: dueCount,
    },
  });
}
