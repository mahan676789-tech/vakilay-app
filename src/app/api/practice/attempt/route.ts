import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { awardXp, bumpStreak, updateMissionProgress, updateLeagueXp } from '@/lib/gamification';

// POST: submit a single question attempt (answer)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, selectedChoice, correctChoice, selectedText, claim, questionKey, timeSpentMs } = body;

  if (!questionId || selectedChoice === undefined) {
    return NextResponse.json({ error: 'questionId and selectedChoice required' }, { status: 400 });
  }

  /* ═══ F-09 — سرور خودش تصمیم می‌گیرد، نه کلاینت ═══
     قبلاً: isCorrect = selectedChoice === correctChoice
     یعنی هر کلاینتی می‌توانست correctChoice را برابر انتخاب خودش بفرستد و همیشه «درست» بگیرد
     (XP، استریک، مأموریت، لیگ و آمار کاربر باد می‌کرد).

     حالا پاسخ درست از دیتابیس خوانده می‌شود. قرارداد شماره‌گذاری: ۱‑مبنا
     (PracticeQuestion.correctChoice در DB ۱..۴ است و پلیر ایندکس ۰‑مبنا را قبل از ارسال +۱ می‌کند). */
  const rawKey = String(questionKey || questionId);
  const baseId = rawKey.split('#')[0];
  const variant = rawKey.slice(baseId.length); // '' | '#bl3' | '#tfy2'

  const q = await db.question.findUnique({
    where: { id: baseId },
    select: {
      id: true, correctChoice: true,
      choice1: true, choice2: true, choice3: true, choice4: true,
      topicId: true, topic: { select: { subjectId: true } },
    },
  });
  if (!q) return NextResponse.json({ error: 'question not found' }, { status: 404 });

  const dbChoices = [q.choice1, q.choice2, q.choice3, q.choice4].map((c) => (c || '').trim());
  const dbCorrectText = dbChoices[q.correctChoice - 1] || '';
  const pickedText = typeof selectedText === 'string' ? selectedText.trim() : '';
  const claimText = typeof claim === 'string' ? claim.trim() : '';

  let isCorrect: boolean;
  let verifiedBy: 'db' | 'db-text' | 'client';

  if (!variant) {
    // چهارگزینه‌ای ساده: مقایسهٔ ۱‑مبنا با پاسخِ دیتابیس. correctChoice کلاینت نادیده گرفته می‌شود.
    isCorrect = Number(selectedChoice) === q.correctChoice;
    verifiedBy = 'db';
  } else if (variant.startsWith('#bl') && pickedText) {
    // جای خالی: ترتیب گزینه‌ها در هر نشست شافل می‌شود، پس «متنی» که انتخاب شده با پاسخ دیتابیس مقایسه می‌شود.
    isCorrect = pickedText === dbCorrectText;
    verifiedBy = 'db-text';
  } else if (variant.startsWith('#tf') && claimText) {
    // درست/غلط: کلاینت ادعا (claim) را می‌فرستد؛ ۱ = «درست»، ۲ = «غلط».
    const claimIsTrue = claimText === dbCorrectText;
    const answeredTrue = Number(selectedChoice) === 1;
    isCorrect = claimIsTrue === answeredTrue;
    verifiedBy = 'db-text';
  } else {
    // کلاینت قدیمی (بدون سیگنال قابل‌بازبینی): رفتار قبلی حفظ می‌شود تا چیزی نشکند.
    isCorrect = Number(selectedChoice) === Number(correctChoice);
    verifiedBy = 'client';
  }

  // v21: سیستم قلب حذف شد (درخواست کاربر) — تمرین بدون محدودیت قلب انجام می‌شود

  // Find or create a "practice" attempt for today
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let attempt = await db.quizAttempt.findFirst({
    where: {
      userId: user.id,
      mode: 'practice',
      startedAt: { gte: today },
      finishedAt: null,
    },
  });

  if (!attempt) {
    attempt = await db.quizAttempt.create({
      data: {
        userId: user.id,
        mode: 'practice',
        totalQuestions: 0,
        correctCount: 0,
      },
    });
  }

  // Record the answer
  await db.userAnswer.create({
    data: {
      attemptId: attempt.id,
      questionId: q.id,
      selectedChoice,
      isCorrect,
      timeSpentSec: Math.round((timeSpentMs || 0) / 1000),
    },
  });

  // Update attempt totals
  const updated = await db.quizAttempt.update({
    where: { id: attempt.id },
    data: {
      totalQuestions: { increment: 1 },
      correctCount: { increment: isCorrect ? 1 : 0 },
    },
  });

  // Update user totals (totalQuizzes, totalCorrect, totalQuestions)
  await db.user.update({
    where: { id: user.id },
    data: {
      totalQuestions: { increment: 1 },
      totalCorrect: { increment: isCorrect ? 1 : 0 },
      totalQuizzes: { increment: 1 },
    },
  });

  // ===== Gamification: award XP =====
  let xpResult: any = null;

  if (isCorrect) {
    xpResult = await awardXp(user.id, 'correct_answer');
    await updateMissionProgress(user.id, { type: 'correct_count', amount: 1 });
  }

  // Always count toward quiz_count mission
  await updateMissionProgress(user.id, { type: 'quiz_count', amount: 1 });

  // Bump streak (this also recovers hearts if applicable)
  await bumpStreak(user.id);

  // Update league XP
  if (xpResult && xpResult.xpEarned > 0) {
    await updateLeagueXp(user.id, xpResult.xpEarned);
  }

  // Log time spent on this question (for analytics dashboard)
  const secs = Math.max(1, Math.round((timeSpentMs || 0) / 1000));
  // F-09: موضوع و درس از همان کوئری بالا استفاده می‌شود (قبلاً یک کوئری تکراری بود)
  try {
    await db.timeLog.create({
      data: {
        userId: user.id,
        topicId: q.topicId || null,
        subjectId: q.topic?.subjectId || null,
        activityType: 'quiz',
        durationSec: Math.min(secs, 300), // cap at 5 minutes per question
      },
    });
  } catch {
    // best-effort; do not fail the request
  }

  // Check for "perfect_quiz" mission
  // (simplified: if 5 in a row correct, count 1 perfect quiz)
  if (isCorrect && updated.totalQuestions >= 5 && updated.correctCount === updated.totalQuestions && updated.totalQuestions % 5 === 0) {
    await updateMissionProgress(user.id, { type: 'perfect_quiz', amount: 1 });
  }

  return NextResponse.json({
    success: true,
    isCorrect,
    verifiedBy,
    attemptId: attempt.id,
    totalAnswered: updated.totalQuestions,
    correctCount: updated.correctCount,
    xpEarned: xpResult?.xpEarned || 0,
    coinsEarned: xpResult?.coinsEarned || 0,
    leveledUp: xpResult?.leveledUp || false,
    levelUps: xpResult?.levelUps || [],
    hearts: user.hearts,
    heartLost: false,
    outOfHearts: false,
    achievementsUnlocked: xpResult?.achievementsUnlocked || [],
  });
}

// POST to /report: report a question error
export async function PUT(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, reason, description } = body;

  if (!questionId || !reason) {
    return NextResponse.json({ error: 'questionId and reason required' }, { status: 400 });
  }

  const report = await db.questionReport.create({
    data: {
      questionId,
      userId: user.id,
      reason,
      description: description || null,
    },
  });

  return NextResponse.json({ success: true, reportId: report.id });
}
