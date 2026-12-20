import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, updateWeeklyStat, updateMissionProgress } from '@/lib/auth';

type CpQuestionLike = {
  type?: string;
  answerIndex?: number;
  answer?: boolean;
  buckets?: { name: string; cards: string[] }[];
  pairs?: { left: string; right: string }[];
};

type SubmitBody = {
  checkpointId: string;
  answers: boolean[];      // ادعای کلاینت برای هر سؤال (کلاینت قدیمی)
  picks?: (number | boolean | Record<string, number> | null)[]; // انتخابِ واقعی هر سؤال — مبنای نمره‌گیری
  ratings?: string[];      // سطح سختی فلش‌کارت‌ها: ez | md | hd
};

const PASS_RATIO = 0.7;

/**
 * ═══ F-09 (خانوادهٔ همان باگ) ═══
 * پاسخ درست داخل payload خودِ نقطهٔ کنترلی در دیتابیس است، پس سرور می‌تواند
 * خودش نمره بدهد و لازم نیست حرف کلاینت را باور کند.
 * قبلاً فقط `answers: boolean[]` از کلاینت گرفته می‌شد و هر کسی می‌توانست
 * [true,true,true] بفرستد و نقطهٔ کنترل را ۱۰۰٪ قبول بگیرد.
 */
function pickIsCorrect(q: CpQuestionLike, pick: unknown): boolean | null {
  if (pick === undefined || pick === null) return null; // سیگنال قابل‌بازبینی نداریم

  switch (q.type) {
    case 'mcq':
    case 'fill':
      return typeof pick === 'number' && Number.isInteger(pick) && pick === q.answerIndex;

    case 'tf':
      return typeof pick === 'boolean' && pick === q.answer;

    case 'categorize': {
      if (typeof pick !== 'object') return false;
      const buckets = q.buckets || [];
      const expected: Record<string, number> = {};
      let flat = 0;
      buckets.forEach((b, bi) => {
        (b.cards || []).forEach(() => { expected[String(flat)] = bi; flat += 1; });
      });
      const keys = Object.keys(expected);
      if (keys.length === 0) return null;
      const map = pick as Record<string, number>;
      return keys.every(k => Number(map[k]) === expected[k]);
    }

    case 'match': {
      if (typeof pick !== 'object') return false;
      const n = (q.pairs || []).length;
      if (n === 0) return null;
      const map = pick as Record<string, number>;
      const lefts = Object.keys(map);
      if (lefts.length !== n) return false;
      const used = new Set<number>();
      for (const k of lefts) {
        const v = Number(map[k]);
        if (!Number.isInteger(v) || v !== Number(k) || used.has(v)) return false;
        used.add(v);
      }
      return used.size === n;
    }

    default:
      return null;
  }
}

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
  const picks = Array.isArray(body.picks) ? body.picks : [];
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

  /* نمره‌گیری سرورمحور: هر سؤال از روی payloadِ خودِ نقطهٔ کنترلی بازبینی می‌شود.
     فقط اگر کلاینت هیچ سیگنال قابل‌بازبینی نفرستد (نسخهٔ قدیمی) به ادعای او برمی‌گردیم
     تا چیزی نشکند — و آن حالت در پاسخ با verified=false گزارش می‌شود. */
  let score = 0;
  let verifiedCount = 0;
  questions.forEach((raw, i) => {
    const verdict = pickIsCorrect(raw as CpQuestionLike, picks[i]);
    if (verdict === null) {
      if (answers[i] === true) score++;       // سازگاری با کلاینت قدیمی
    } else {
      verifiedCount++;
      if (verdict) score++;
    }
  });
  const allVerified = verifiedCount === questions.length && questions.length > 0;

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

  return NextResponse.json({ score, total, passed, xpEarned, weakPointCreated, verified: allVerified });
}
