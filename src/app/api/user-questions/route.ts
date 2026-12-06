// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateMissionProgress } from '@/lib/auth';

// GET: list user-created questions (approved ones)
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status') || 'approved';
  const subjectSlug = searchParams.get('subject');
  const sort = searchParams.get('sort') || 'newest'; // newest | top
  const authorId = searchParams.get('authorId');

  const where: any = {};
  if (status !== 'all') where.status = status;
  if (subjectSlug) where.subjectSlug = subjectSlug;
  if (authorId) where.authorId = authorId;

  const orderBy = sort === 'top'
    ? [{ upvotes: 'desc' as const }]
    : [{ createdAt: 'desc' as const }];

  const questions = await db.userQuestion.findMany({
    where,
    orderBy,
    take: 50,
    include: {
      author: { select: { id: true, name: true, level: true } },
    },
  });

  const user = await getDefaultUser();
  let userVotesMap = new Map<string, number>();
  if (user) {
    const votes = await db.questionVote.findMany({
      where: { userId: user.id, questionId: { in: questions.map((q) => q.id) } },
    });
    userVotesMap = new Map(votes.map((v) => [v.questionId, v.vote]));
  }

  return NextResponse.json({
    questions: questions.map((q) => ({
      id: q.id,
      subjectSlug: q.subjectSlug,
      stem: q.stem,
      choices: [q.choice1, q.choice2, q.choice3, q.choice4],
      correctChoice: q.correctChoice,
      explanation: q.explanation,
      hint: q.hint,
      difficulty: q.difficulty,
      tags: q.tags,
      status: q.status,
      upvotes: q.upvotes,
      downvotes: q.downvotes,
      createdAt: q.createdAt,
      author: q.author,
      userVote: userVotesMap.get(q.id) || 0,
      score: q.upvotes - q.downvotes,
    })),
    count: questions.length,
  });
}

// POST: create a new user question
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const {
    subjectSlug,
    topicId,
    stem,
    choice1, choice2, choice3, choice4,
    correctChoice,
    explanation,
    hint,
    difficulty = 'medium',
    tags,
  } = body;

  // Validate
  if (!subjectSlug || !stem || !choice1 || !choice2 || !choice3 || !choice4 || !explanation) {
    return NextResponse.json({ error: 'تمامی فیلدها ضروری هستند' }, { status: 400 });
  }
  if (![1, 2, 3, 4].includes(correctChoice)) {
    return NextResponse.json({ error: 'پاسخ صحیح نامعتبر است' }, { status: 400 });
  }
  if (stem.length < 10) {
    return NextResponse.json({ error: 'صورت سوال باید حداقل ۱۰ کاراکتر باشد' }, { status: 400 });
  }
  if (explanation.length < 20) {
    return NextResponse.json({ error: 'تشریح باید حداقل ۲۰ کاراکتر باشد' }, { status: 400 });
  }

  // Verify subject exists
  const subject = await db.subject.findUnique({ where: { slug: subjectSlug } });
  if (!subject) {
    return NextResponse.json({ error: 'درس نامعتبر است' }, { status: 400 });
  }

  // Create question
  const question = await db.userQuestion.create({
    data: {
      authorId: user.id,
      subjectSlug,
      topicId: topicId || null,
      stem,
      choice1, choice2, choice3, choice4,
      correctChoice,
      explanation,
      hint: hint || null,
      difficulty,
      tags: tags || null,
      status: 'pending',
    },
  });

  // Award XP for contribution
  await addXp(user.id, 30);
  await updateMissionProgress(user.id, { type: 'xp_today', amount: 30 });

  // Activity record
  await db.activity.create({
    data: {
      userId: user.id,
      type: 'quiz',
      title: 'سوال جدید در بانک سوالات جامعه ایجاد کردید',
      detail: subject.title,
      xp: 30,
    },
  });

  return NextResponse.json({
    success: true,
    questionId: question.id,
    xpEarned: 30,
    message: 'سوال شما ثبت شد و پس از تأیید، در بانک سوالات منتشر خواهد شد',
  });
}
