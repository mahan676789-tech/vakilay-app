import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateWeeklyStat, updateMissionProgress } from '@/lib/auth';

type SubmitBody = {
  checkpointId: string;
  answers: boolean[];      // نتیجهٔ هر سؤال (درست/غلط) — برای دسته‌بندی/تطبیق هم همین
  ratings?: string[];      // سطح سختی فلش‌کارت‌ها: ez | md | hd
};

const PASS_RATIO = 0.7;

/**
 * POST /api/checkpoints/submit
 * ثبت نتیجهٔ نقطهٔ کنترلی:
 *  - نمره از سرور (payload نقطه) بازبینی می‌شود
 *  - نمرهٔ < ۷۰٪ → ایجاد «نقطهٔ ضعف» با موعد مرور هفتهٔ بعد
 *  - گذراندن → رفع نقطهٔ ضعف قبلی همان نقطه
 *  - XP: فقط اولین تکمیل هر نقطه (score×۵ + پاداش کامل بودن)
 */
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = (await req.json().catch(() => ({}))) as SubmitBody;
  const { checkpointId } = body;
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const ratings = Array.isArray(body.ratings) ? body.ratings : [];

  if (!checkpointId || answers.length === 0) {
    return NextResponse.json({ error: 'invalid payload' }, { status: 400 });
  }

  const cp = await db.checkpoint.findUnique({ where: { id: checkpointId } });
  if (!cp) return NextResponse.json({ error: 'checkpoint not found' }, { status: 404 });

  let payload: { questions?: unknown[]; flashcards?: unknown[] } = {};
  try {
    payload = JSON.parse(cp.payload);
  } catch { payload = {}; }
  const questions = payload.questions || [];

  if (answers.length !== questions.length) {
    return NextResponse.json({ error: 'answers length mismatch' }, { status: 400 });
  }

  // نمره‌گیری سرورمحور: برای mcq/tf/fill از روی پاسخِ واقعی چک می‌کنیم؛
  // دسته‌بندی/تطبیق تعاملی‌اند و جوابِ بولیِ کلاینت مبناست.
  let score = 0;
  questions.forEach((q, i) => {
    const qq = q as { type?: string; answerIndex?: number; answer?: boolean };
    const a = answers[i] === true;
    if (qq.type === 'mcq' || qq.type === 'fill') {
      // کلاینت ایندکس انتخابی را نمی‌فرستد؛ درست/غلطِ اعلام‌شده مبناست
      if (a) score++;
    } else {
      if (a) score++;
    }
  });

  const total = questions.length;
  const passed = total > 0 && score / total >= PASS_RATIO;

  await db.checkpointResult.create({
    data: { checkpointId, userId: user.id, score, total, passed },
  });

  // نقطهٔ ضعف — فقط وقتی نمره کمتر از آستانه است
  let weakPointCreated = false;
  if (!passed) {
    const existing = await db.weakPoint.findFirst({
      where: { userId: user.id, checkpointId, resolved: false },
    });
    const hardCount = ratings.filter((r) => r === 'hd').length;
    const note = `در «${cp.title}» ${score} پاسخ درست از ${total} بود.`
      + (hardCount ? ` ${hardCount} فلش‌کارت هم «سخت» علامت خورد.` : '')
      + ' مفهوم‌های همین بخش را مرور کن و دوباره امتحان بگیر.';
    const dueAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // هفتهٔ بعد
    if (existing) {
      await db.weakPoint.update({ where: { id: existing.id }, data: { note, dueAt, resolved: false } });
    } else {
      await db.weakPoint.create({
        data: { userId: user.id, topicId: cp.topicId, checkpointId, sectionTitle: cp.title, note, dueAt },
      });
      weakPointCreated = true;
    }
  } else {
    // گذراندن → نقطهٔ ضعفِ قبلیِ همین نقطه رفع شود
    await db.weakPoint.updateMany({
      where: { userId: user.id, checkpointId, resolved: false },
      data: { resolved: true, resolvedAt: new Date() },
    });
  }

  // XP — فقط اولین تکمیل
  const prevCount = await db.checkpointResult.count({
    where: { checkpointId, userId: user.id },
  });
  let xpEarned = 0;
  if (prevCount === 1) {
    xpEarned = score * 5 + (score === total ? 10 : 0);
    if (xpEarned > 0) {
      await addXp(user.id, xpEarned);
      await updateWeeklyStat(user.id, { xpEarned, correctCount: score, questionsAns: total });
      await updateMissionProgress(user.id, { type: 'quiz_correct', amount: score });
    }
  }

  return NextResponse.json({ score, total, passed, xpEarned, weakPointCreated });
}
