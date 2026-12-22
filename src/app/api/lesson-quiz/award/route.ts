import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateWeeklyStat, updateMissionProgress } from '@/lib/auth';

type AwardBody = {
  topicId: string;
  correct: number;
  total: number;
};

/**
 * امتیاز XP آزمون پایان درسنامه تعاملی — مثل بقیه سوالات وکیلای:
 * ۱۰ امتیاز برای هر پاسخ درست + ۲۰ امتیاز پاداش اگر همه درست باشند.
 * هر کاربر برای هر درسنامه فقط یک‌بار امتیاز می‌گیرد (ضد تکرار).
 */
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as AwardBody;
  const { topicId, correct, total } = body;

  if (!topicId || typeof correct !== 'number' || typeof total !== 'number' || total <= 0 || total > 100 || correct < 0 || correct > total) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
  }

  const topic = await db.topic.findUnique({ where: { id: topicId } });
  if (!topic) return NextResponse.json({ error: 'topic not found' }, { status: 404 });

  // قبلاً امتیاز گرفته؟
  const existing = await db.lessonQuizAward.findUnique({
    where: { userId_topicId: { userId: user.id, topicId } },
  });
  if (existing) {
    return NextResponse.json({ alreadyAwarded: true, xpEarned: 0 });
  }

  const perfect = correct === total;
  const xpEarned = correct * 10 + (perfect ? 20 : 0);

  if (xpEarned > 0) {
    await addXp(user.id, xpEarned);
  }

  await db.lessonQuizAward.create({
    data: { userId: user.id, topicId, correct, total, xpEarned },
  });

  await updateWeeklyStat(user.id, {
    xpEarned,
    correctCount: correct,
    questionsAns: total,
  });
  await updateMissionProgress(user.id, { type: 'correct_count', amount: correct });
  await updateMissionProgress(user.id, { type: 'xp_today', amount: xpEarned });
  if (perfect) {
    await updateMissionProgress(user.id, { type: 'perfect_quiz', amount: 1 });
  }

  return NextResponse.json({ xpEarned, correct, total, perfect });
}
