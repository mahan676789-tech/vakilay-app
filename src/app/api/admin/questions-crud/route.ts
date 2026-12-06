// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET questions with filters, pagination, and per-question performance stats
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const subjectId = searchParams.get('subjectId') || '';
  const difficulty = searchParams.get('difficulty') || '';
  const year = searchParams.get('year') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (q) where.OR = [{ stem: { contains: q } }, { explanation: { contains: q } }];
  if (difficulty) where.difficulty = difficulty;
  if (year) where.year = year;
  if (subjectId) where.topic = { subjectId };

  const [questions, total] = await Promise.all([
    db.question.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        topic: {
          select: {
            id: true, title: true,
            subject: { select: { id: true, title: true, color: true } },
          },
        },
        _count: { select: { userAnswers: true } },
      },
    }),
    db.question.count({ where }),
  ]);

  // For each question, calculate correct-answer percentage from user answers
  const questionIds = questions.map(q => q.id);
  const answerStats = await db.userAnswer.groupBy({
    by: ['questionId', 'isCorrect'],
    where: { questionId: { in: questionIds } },
    _count: { id: true },
  });

  const statsMap = new Map<string, { total: number; correct: number }>();
  for (const a of answerStats) {
    if (!statsMap.has(a.questionId)) statsMap.set(a.questionId, { total: 0, correct: 0 });
    const s = statsMap.get(a.questionId)!;
    s.total += a._count.id;
    if (a.isCorrect) s.correct += a._count.id;
  }

  return NextResponse.json({
    items: questions.map(q => {
      const s = statsMap.get(q.id) || { total: 0, correct: 0 };
      const correctRate = s.total > 0 ? Math.round((s.correct / s.total) * 100) : null;
      return {
        id: q.id,
        stem: q.stem,
        difficulty: q.difficulty,
        year: q.year,
        topic: q.topic,
        totalAnswers: s.total,
        correctRate,
      };
    }),
    total,
    page,
    pageSize,
  });
}

// POST: create question
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const {
    topicId, stem, choice1, choice2, choice3, choice4, correctChoice,
    explanation, hint, difficulty, year, tags, legalDocId,
  } = body;

  if (!topicId || !stem || !choice1 || !choice2 || !choice3 || !choice4 || !correctChoice || !explanation) {
    return NextResponse.json({ error: 'تمام فیلدهای الزامی را پر کنید' }, { status: 400 });
  }

  try {
    const question = await db.question.create({
      data: {
        topicId, stem,
        choice1, choice2, choice3, choice4,
        correctChoice: parseInt(correctChoice, 10),
        explanation,
        hint: hint || null,
        difficulty: difficulty || 'medium',
        year: year || null,
        tags: tags || null,
        legalDocId: legalDocId || null,
      },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'question', question.id, { stem });
    return NextResponse.json({ success: true, item: question });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// PUT: update
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  if (data.correctChoice) data.correctChoice = parseInt(data.correctChoice, 10);

  try {
    const question = await db.question.update({ where: { id }, data });
    await logAdminAction(check.user.id, check.user.name, 'update', 'question', id, data);
    return NextResponse.json({ success: true, item: question });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// DELETE
export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  try {
    await db.question.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete', 'question', id);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
