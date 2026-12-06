// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET: list all years with question counts
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const year = searchParams.get('year');

  if (year) {
    // Get questions for a specific year
    const questions = await db.question.findMany({
      where: { year },
      include: {
        topic: {
          select: {
            id: true,
            title: true,
            subject: { select: { id: true, title: true, color: true, icon: true, slug: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return NextResponse.json({
      year,
      count: questions.length,
      questions: questions.map((q) => ({
        id: q.id,
        stem: q.stem,
        choices: [q.choice1, q.choice2, q.choice3, q.choice4],
        correctChoice: q.correctChoice,
        explanation: q.explanation,
        hint: q.hint,
        difficulty: q.difficulty,
        year: q.year,
        tags: q.tags,
        subject: q.topic.subject,
        topic: { id: q.topic.id, title: q.topic.title },
      })),
    });
  }

  // List all years with counts
  const allQuestions = await db.question.findMany({
    where: { year: { not: null } },
    select: { year: true, topic: { select: { subject: { select: { color: true, icon: true, title: true, slug: true } } } } },
  });

  const yearMap = new Map<string, { count: number; subjects: Set<string> }>();
  for (const q of allQuestions) {
    const yr = q.year || 'unknown';
    if (!yearMap.has(yr)) yearMap.set(yr, { count: 0, subjects: new Set() });
    const entry = yearMap.get(yr)!;
    entry.count++;
    if (q.topic.subject?.slug) entry.subjects.add(q.topic.subject.slug);
  }

  const years = Array.from(yearMap.entries())
    .map(([year, data]) => ({
      year,
      count: data.count,
      subjectCount: data.subjects.size,
    }))
    .sort((a, b) => b.year.localeCompare(a.year));

  return NextResponse.json({
    years,
    totalQuestions: allQuestions.length,
  });
}
