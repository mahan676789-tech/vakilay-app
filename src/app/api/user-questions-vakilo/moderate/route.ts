import { COINS_ENABLED } from '@/lib/xp-config';
// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, addXp as addXpRaw } from '@/lib/auth';

// GET: moderation queue (admin only)
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });
  if (!user.isBuilder) return NextResponse.json({ error: 'admin access required' }, { status: 403 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'pending';

  const questions = await db.userQuestion.findMany({
    where: status === 'all' ? {} : { status },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      author: { select: { id: true, name: true, level: true } },
      legalDocument: { select: { id: true, articleNumber: true, lawTitle: true } },
    },
  });

  return NextResponse.json({
    questions: questions.map(q => ({
      id: q.id,
      subjectSlug: q.subjectSlug,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      tags: q.tags,
      legalDocument: q.legalDocument,
      status: q.status,
      rejectReason: q.rejectReason,
      upvotes: q.upvotes,
      downvotes: q.downvotes,
      author: q.author,
      createdAt: q.createdAt,
    })),
  });
}

// POST: approve, reject (with reason), or edit+approve
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });
  if (!user.isBuilder) return NextResponse.json({ error: 'admin access required' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { action, questionId, rejectReason, editData } = body;

  if (!questionId || !action) {
    return NextResponse.json({ error: 'questionId and action required' }, { status: 400 });
  }

  const question = await db.userQuestion.findUnique({ where: { id: questionId } });
  if (!question) return NextResponse.json({ error: 'not found' }, { status: 404 });

  if (action === 'approve') {
    // Approve: promote to official Question table
    await db.userQuestion.update({
      where: { id: questionId },
      data: { status: 'approved' },
    });

    // Find a topic for this subject
    const subject = await db.subject.findUnique({
      where: { slug: question.subjectSlug },
      include: { topics: { take: 1 } },
    });
    const topicId = question.topicId || subject?.topics[0]?.id;
    if (topicId) {
      await db.question.create({
        data: {
          topicId,
          stem: question.stem,
          choice1: question.choice1,
          choice2: question.choice2,
          choice3: question.choice3,
          choice4: question.choice4,
          correctChoice: question.correctChoice,
          explanation: question.explanation,
          hint: question.hint,
          difficulty: question.difficulty,
          tags: (question.tags || '') + (question.tags ? ',' : '') + 'user-created',
          legalDocId: question.legalDocId || null,
        },
      });
    }

    // Award contribution XP and coins from AppConfig
    const config = await db.appConfig.findUnique({ where: { key: 'question_contribution_xp' } });
    const xpAmount = config ? parseInt(config.value, 10) : 50;
    const coinConfig = await db.appConfig.findUnique({ where: { key: 'question_contribution_coins' } });
    const coinAmount = coinConfig ? parseInt(coinConfig.value, 10) : 10;

    await addXp(question.authorId, xpAmount);
    await db.user.update({
      where: { id: question.authorId },
      data: { coins: { increment: COINS_ENABLED ? coinAmount : 0 } },
    });

    // Check for "question-creator" badge (3 approved questions)
    const approvedCount = await db.userQuestion.count({
      where: { authorId: question.authorId, status: 'approved' },
    });
    if (approvedCount >= 3) {
      const badge = await db.badge.findFirst({ where: { slug: 'question-creator' } });
      if (badge) {
        const existing = await db.userBadge.findUnique({
          where: { userId_badgeId: { userId: question.authorId, badgeId: badge.id } },
        });
        if (!existing) {
          await db.userBadge.create({ data: { userId: question.authorId, badgeId: badge.id } });
          await addXp(question.authorId, badge.xpReward);
        }
      }
    }

    return NextResponse.json({ success: true, approved: true, xpAwarded: xpAmount, coinsAwarded: coinAmount });
  }

  if (action === 'reject') {
    await db.userQuestion.update({
      where: { id: questionId },
      data: { status: 'rejected', rejectReason: rejectReason || 'نامشخص' },
    });
    return NextResponse.json({ success: true, rejected: true });
  }

  if (action === 'edit_approve') {
    // Edit then approve
    const updated = await db.userQuestion.update({
      where: { id: questionId },
      data: {
        stem: editData.stem,
        choice1: editData.choice1,
        choice2: editData.choice2,
        choice3: editData.choice3,
        choice4: editData.choice4,
        correctChoice: editData.correctChoice,
        explanation: editData.explanation,
        hint: editData.hint || null,
        difficulty: editData.difficulty || 'medium',
        status: 'approved',
      },
    });

    // Promote to official
    const subject = await db.subject.findUnique({
      where: { slug: question.subjectSlug },
      include: { topics: { take: 1 } },
    });
    const topicId = question.topicId || subject?.topics[0]?.id;
    if (topicId) {
      await db.question.create({
        data: {
          topicId,
          stem: updated.stem,
          choice1: updated.choice1,
          choice2: updated.choice2,
          choice3: updated.choice3,
          choice4: updated.choice4,
          correctChoice: updated.correctChoice,
          explanation: updated.explanation,
          hint: updated.hint,
          difficulty: updated.difficulty,
          tags: 'user-created',
          legalDocId: updated.legalDocId || null,
        },
      });
    }

    const config = await db.appConfig.findUnique({ where: { key: 'question_contribution_xp' } });
    const xpAmount = config ? parseInt(config.value, 10) : 50;
    await addXp(question.authorId, xpAmount);

    return NextResponse.json({ success: true, approved: true, edited: true });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
