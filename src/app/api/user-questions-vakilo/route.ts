import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateMissionProgress } from '@/lib/auth';

// POST: create a new user question with validation
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const {
    subjectSlug, topicId, stem,
    choice1, choice2, choice3, choice4,
    correctChoice, explanation, hint,
    difficulty, tags, legalDocId,
  } = body;

  // Validation
  if (!subjectSlug || !stem || !choice1 || !choice2 || !choice3 || !choice4 || !explanation) {
    return NextResponse.json({ error: 'تمامی فیلدهای ضروری را پر کنید' }, { status: 400 });
  }
  if (![1, 2, 3, 4].includes(correctChoice)) {
    return NextResponse.json({ error: 'گزینه درست نامعتبر است' }, { status: 400 });
  }
  if (stem.length < 10) {
    return NextResponse.json({ error: 'متن سوال باید حداقل ۱۰ کاراکتر باشد' }, { status: 400 });
  }
  if (explanation.length < 20) {
    return NextResponse.json({ error: 'تحلیل پاسخ باید حداقل ۲۰ کاراکتر باشد' }, { status: 400 });
  }
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return NextResponse.json({ error: 'سطح دشواری نامعتبر است' }, { status: 400 });
  }

  // Verify subject exists
  const subject = await db.subject.findUnique({ where: { slug: subjectSlug } });
  if (!subject) return NextResponse.json({ error: 'درس نامعتبر است' }, { status: 400 });

  // Verify legal document if provided
  if (legalDocId) {
    const doc = await db.legalDocument.findUnique({ where: { id: legalDocId } });
    if (!doc) return NextResponse.json({ error: 'ماده قانونی نامعتبر است' }, { status: 400 });
  }

  // Create question with status=pending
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
      difficulty: difficulty || 'medium',
      tags: tags || null,
      legalDocId: legalDocId || null,
      status: 'pending',
    },
  });

  // Award small XP for contribution
  await addXp(user.id, 10);
  await updateMissionProgress(user.id, { type: 'xp_today', amount: 10 });

  return NextResponse.json({
    success: true,
    questionId: question.id,
    xpEarned: 10,
    message: 'سوال شما ثبت شد و پس از بررسی در بانک عمومی منتشر خواهد شد',
  });
}
