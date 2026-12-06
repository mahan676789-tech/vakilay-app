import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp } from '@/lib/auth';

// POST: vote on a user question (upvote or downvote)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, vote } = body;

  if (!questionId || ![1, -1].includes(vote)) {
    return NextResponse.json({ error: 'invalid vote' }, { status: 400 });
  }

  // Check if question exists
  const question = await db.userQuestion.findUnique({ where: { id: questionId } });
  if (!question) {
    return NextResponse.json({ error: 'سوال یافت نشد' }, { status: 404 });
  }

  // Check existing vote
  const existingVote = await db.questionVote.findUnique({
    where: { userId_questionId: { userId: user.id, questionId } },
  });

  if (existingVote) {
    if (existingVote.vote === vote) {
      // Remove vote (toggle off)
      await db.questionVote.delete({ where: { id: existingVote.id } });
      if (vote === 1) {
        await db.userQuestion.update({ where: { id: questionId }, data: { upvotes: { decrement: 1 } } });
      } else {
        await db.userQuestion.update({ where: { id: questionId }, data: { downvotes: { decrement: 1 } } });
      }
      return NextResponse.json({ success: true, action: 'removed', newVote: 0 });
    } else {
      // Change vote
      await db.questionVote.update({ where: { id: existingVote.id }, data: { vote } });
      if (vote === 1) {
        await db.userQuestion.update({
          where: { id: questionId },
          data: { upvotes: { increment: 1 }, downvotes: { decrement: 1 } },
        });
      } else {
        await db.userQuestion.update({
          where: { id: questionId },
          data: { upvotes: { decrement: 1 }, downvotes: { increment: 1 } },
        });
      }
      return NextResponse.json({ success: true, action: 'changed', newVote: vote });
    }
  }

  // New vote
  await db.questionVote.create({ data: { userId: user.id, questionId, vote } });
  if (vote === 1) {
    await db.userQuestion.update({ where: { id: questionId }, data: { upvotes: { increment: 1 } } });
    // Award XP to voter for participation
    await addXp(user.id, 2);
    // Award XP to author
    if (question.authorId !== user.id) {
      await addXp(question.authorId, 5);
    }
  } else {
    await db.userQuestion.update({ where: { id: questionId }, data: { downvotes: { increment: 1 } } });
  }

  // Auto-approve if score >= 3 and not already approved
  if (vote === 1 && question.status === 'pending') {
    const updated = await db.userQuestion.findUnique({ where: { id: questionId } });
    if (updated && (updated.upvotes - updated.downvotes) >= 3) {
      await db.userQuestion.update({ where: { id: questionId }, data: { status: 'approved' } });
      // Notify author
      if (question.authorId !== user.id) {
        await addXp(question.authorId, 50);
      }
      return NextResponse.json({
        success: true,
        action: 'created',
        newVote: vote,
        autoApproved: true,
      });
    }
  }

  return NextResponse.json({ success: true, action: 'created', newVote: vote });
}
