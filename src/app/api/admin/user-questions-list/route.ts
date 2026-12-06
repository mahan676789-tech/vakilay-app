// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';
import { awardXp } from '@/lib/gamification';

// GET pending user questions
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'pending';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = { status };
  const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);

  const [items, total] = await Promise.all([
    db.userQuestion.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { author: { select: { name: true } } },
    }),
    db.userQuestion.count({ where }),
  ]);

  return NextResponse.json({
    items: items.map(q => ({
      id: q.id,
      stem: q.stem,
      choice1: q.choice1, choice2: q.choice2, choice3: q.choice3, choice4: q.choice4,
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      status: q.status,
      reviewNote: q.reviewNote,
      createdAt: q.createdAt,
      author: q.author ? { name: q.author.name } : null,
      isExpired: new Date(q.createdAt) < sevenDaysAgo,
      daysUntilExpiry: Math.ceil((new Date(q.createdAt).getTime() + 7 * 86400000 - Date.now()) / 86400000),
    })),
    total, page, pageSize,
  });
}

// PUT: approve or reject
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, action, reason } = body;

  if (!id || !['approve', 'reject'].includes(action)) {
    return NextResponse.json({ error: 'id و action (approve/reject) الزامی است' }, { status: 400 });
  }

  const userQuestion = await db.userQuestion.findUnique({ where: { id } });
  if (!userQuestion) return NextResponse.json({ error: 'یافت نشد' }, { status: 404 });
  if (userQuestion.status !== 'pending') {
    return NextResponse.json({ error: 'این سوال قبلاً پردازش شده' }, { status: 400 });
  }

  if (action === 'approve') {
    // Promote to a real Question
    const newQuestion = await db.question.create({
      data: {
        topicId: userQuestion.topicId || '',
        stem: userQuestion.stem,
        choice1: userQuestion.choice1,
        choice2: userQuestion.choice2,
        choice3: userQuestion.choice3,
        choice4: userQuestion.choice4,
        correctChoice: userQuestion.correctChoice,
        explanation: userQuestion.explanation,
        hint: userQuestion.hint,
        difficulty: userQuestion.difficulty || 'medium',
        tags: 'user-created',
      },
    });

    await db.userQuestion.update({
      where: { id },
      data: {
        status: 'approved',
        reviewedAt: new Date(),
        reviewerId: check.user.id,
        reviewNote: reason || null,
        promotedQuestionId: newQuestion.id,
      },
    });

    // Award XP + coins to the original author
    await awardXp(userQuestion.authorId, 'user_question_approved');

    await logAdminAction(check.user.id, check.user.name, 'approve', 'userQuestion', id, { promotedQuestionId: newQuestion.id });
    return NextResponse.json({ success: true, action: 'approved', newQuestionId: newQuestion.id });
  } else {
    await db.userQuestion.update({
      where: { id },
      data: {
        status: 'rejected',
        reviewedAt: new Date(),
        reviewerId: check.user.id,
        reviewNote: reason || null,
      },
    });
    await logAdminAction(check.user.id, check.user.name, 'reject', 'userQuestion', id, { reason });
    return NextResponse.json({ success: true, action: 'rejected' });
  }
}
