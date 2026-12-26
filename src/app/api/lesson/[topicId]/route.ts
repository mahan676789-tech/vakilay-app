import { createHash } from 'crypto';
// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, addXp, bumpUserStreak, updateWeeklyStat, updateMissionProgress } from '@/lib/auth';

/* ---------- helpers: ماده references → LegalDocument ---------- */

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** هر ارقامی (فارسی/عربی/لاتین) → ارقام فارسی (فرمت موجود در کتابخانه قوانین) */
function toFaDigitsStr(s: string): string {
  return s.replace(/[0-9٠-٩]/g, (ch) => {
    const i = AR_DIGITS.indexOf(ch);
    if (i >= 0) return FA_DIGITS[i];
    const j = ch.charCodeAt(0) - 48;
    return j >= 0 && j <= 9 ? FA_DIGITS[j] : ch;
  });
}

/** کلیدواژه‌های تشخیص قانون از متن اطراف «ماده X» */
function lawKeywords(lawTitle: string): string[] {
  const clean = lawTitle.replace(/قانون|آیین‌نامه|آیین نامه|اصلاحی|بسم‌الله/g, '').trim();
  const words = clean.split(/[\s‌]+/).filter((w) => w.length > 2);
  // کلیدواژه کامل + دو کلمه آخر + کلمه آخر (برای تطبیق انعطاف‌پذیر)
  const keys = new Set<string>();
  if (clean.length > 2) keys.add(clean);
  if (words.length >= 2) keys.add(words.slice(-2).join(' '));
  if (words.length >= 1) keys.add(words[words.length - 1]);
  return Array.from(keys);
}

interface LegalRefOut {
  id: string;
  lawTitle: string;
  articleNumber: string;
  title: string | null;
}

/** استخراج مواد قانونی ارجاع‌شده در متن درس و اتصال به کتابخانه قوانین */
async function extractLegalRefs(content: string): Promise<LegalRefOut[]> {
  const matches = Array.from(content.matchAll(/ماده\s*([۰-۹٠-٩0-9]+)/g));
  if (!matches.length) return [];

  const laws = await db.legalDocument.groupBy({ by: ['lawTitle'] });
  const lawList = laws.map((l) => l.lawTitle);

  const out: LegalRefOut[] = [];
  const seen = new Set<string>();

  for (const m of matches) {
    const num = toFaDigitsStr(m[1]);
    const ctxStart = Math.max(0, (m.index || 0) - 110);
    const ctxEnd = Math.min(content.length, (m.index || 0) + m[0].length + 130);
    const ctx = content.slice(ctxStart, ctxEnd);

    // نزدیک‌ترین قانون ذکرشده در اطراف ارجاع
    // (تساوی امتیاز → قانون با عنوان کوتاه‌تر: «قانون مدنی» مقدم بر «قانون آیین دادرسی مدنی»)
    let bestLaw: string | null = null;
    let bestScore = 0;
    for (const lawTitle of lawList) {
      for (const kw of lawKeywords(lawTitle)) {
        const pos = ctx.indexOf(kw);
        if (pos === -1) continue;
        // هرچه کلیدواژه طولانی‌تر و نزدیک‌تر به ارجاع باشد بهتر
        const dist = Math.abs(pos - (m.index! - ctxStart));
        const score = kw.length * 2 + 30 - Math.min(30, dist / 4);
        if (score > bestScore || (score === bestScore && bestLaw && lawTitle.length < bestLaw.length)) {
          bestScore = score; bestLaw = lawTitle;
        }
      }
    }

    let doc: { id: string; lawTitle: string; articleNumber: string; title: string | null } | null = null;
    const sel = { id: true, lawTitle: true, articleNumber: true, title: true } as const;
    if (bestLaw) {
      doc = await db.legalDocument.findFirst({
        where: { lawTitle: bestLaw, articleNumber: num },
        select: sel,
      });
    }
    // fallback: هر قانونی که این شماره ماده را دارد
    if (!doc) {
      doc = await db.legalDocument.findFirst({
        where: { articleNumber: num },
        select: sel,
        orderBy: { lawSlug: 'asc' },
      });
    }

    if (!doc) continue;
    const key = `${doc.lawTitle}|${doc.articleNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ id: doc.id, lawTitle: doc.lawTitle, articleNumber: doc.articleNumber, title: doc.title });
    if (out.length >= 8) break;
  }
  return out;
}

/** پیشنهاد مبحث بعدی (مبحث بعدی در همان سرفصل، وگرنه اولین مبحث نخوانده) */
async function computeNextLesson(topicId: string, userId: string): Promise<{ topicId: string; title: string } | null> {
  try {
    const cur = await db.topic.findUnique({ where: { id: topicId }, select: { subjectId: true, chapterOrder: true, order: true } });
    if (!cur) return null;
    const next = await db.topic.findFirst({
      where: { subjectId: cur.subjectId, lesson: { is: { isUserCreated: false } }, OR: [
        { chapterOrder: { gt: cur.chapterOrder } },
        { chapterOrder: cur.chapterOrder, order: { gt: cur.order } },
        { chapterOrder: cur.chapterOrder, order: cur.order, id: { gt: topicId } },
      ] },
      orderBy: [{ chapterOrder: 'asc' }, { order: 'asc' }, { id: 'asc' }],
      select: { id: true, title: true },
    });
    if (next) return { topicId: next.id, title: next.title };
    // پایان سرفصل: اولین مبحث نخوانده‌ی همان درس
    const firstUnread = await db.topic.findFirst({
      where: {
        subjectId: cur.subjectId,
        id: { not: topicId },
        lesson: { is: { isUserCreated: false } },
        progress: { none: { userId, isRead: true } },
      },
      orderBy: [{ chapterOrder: 'asc' }, { order: 'asc' }, { id: 'asc' }],
      select: { id: true, title: true },
    });
    return firstUnread ? { topicId: firstUnread.id, title: firstUnread.title } : null;
  } catch {
    return null;
  }
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ topicId: string }> },
) {
  const { topicId } = await params;
  const topic = await db.topic.findUnique({
    where: { id: topicId },
    include: {
      lesson: true,
      subject: { select: { id: true, title: true, slug: true, color: true, icon: true } },
    },
  });
  if (!topic || !topic.lesson || topic.lesson.isUserCreated) {
    return NextResponse.json({ error: 'lesson not found' }, { status: 404 });
  }
  const user = await getDefaultUser();
  const progress = user
    ? await db.topicProgress.findUnique({
        where: { userId_topicId: { userId: user.id, topicId } },
      })
    : null;

  // مواد قانونی + سوالات مرتبط + پیشنهاد مبحث بعدی — موازی
  const [legalRefs, relatedQuestions, relatedQuestionCount, nextLesson] = await Promise.all([
    extractLegalRefs(topic.lesson.content),
    db.question.findMany({
      where: { topicId },
      select: { id: true, stem: true, difficulty: true },
      take: 4,
      orderBy: { createdAt: 'asc' },
    }),
    db.question.count({ where: { topicId } }),
    user ? computeNextLesson(topicId, user.id) : Promise.resolve(null),
  ]);

  return NextResponse.json({
    viewerId: user ? createHash('sha256').update(user.id).digest('hex').slice(0, 16) : null,
    topic: {
      id: topic.id,
      title: topic.title,
      description: topic.description,
      order: topic.order,
      subjectId: topic.subjectId,
      subject: topic.subject,
    },
    lesson: {
      id: topic.lesson.id,
      content: topic.lesson.content,
      duration: topic.lesson.duration,
      updatedAt: topic.lesson.updatedAt,
      richHtml: topic.lesson.richHtml,
      richCss: topic.lesson.richCss,
    },
    isRead: progress?.isRead || false,
    legalRefs,
    relatedQuestions,
    relatedQuestionCount,
    nextLesson,
  });
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ topicId: string }> },
) {
  const { topicId } = await params;
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });
  const allowedLesson = await db.lesson.findUnique({ where: { topicId }, select: { isUserCreated: true } });
  if (!allowedLesson || allowedLesson.isUserCreated) return NextResponse.json({ error: 'lesson not found' }, { status: 404 });

  await bumpUserStreak(user.id);

  // Mark topic as read
  const existing = await db.topicProgress.findUnique({
    where: { userId_topicId: { userId: user.id, topicId } },
  });

  let isFreshCompletion = false;
  if (!existing) {
    await db.topicProgress.create({
      data: { userId: user.id, topicId, isRead: true, readAt: new Date() },
    });
    isFreshCompletion = true;
  } else if (!existing.isRead) {
    await db.topicProgress.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: new Date() },
    });
    isFreshCompletion = true;
  }

  // Award XP only on fresh completion
  let earnedXp = 0;
  let leveledUp = false;
  let newLevel = user.level;
  if (isFreshCompletion) {
    // Increment totalLessons count
    await db.user.update({
      where: { id: user.id },
      data: { totalLessons: { increment: 1 } },
    });

    const updated = await addXp(user.id, 20);
    if (updated) {
      earnedXp = 20;
      leveledUp = (updated as any).leveledUp || false;
      newLevel = (updated as any).level ?? user.level;
    }

    // Update weekly stat
    await updateWeeklyStat(user.id, { lessonsRead: 1 });

    // Update mission progress
    await updateMissionProgress(user.id, { type: 'lesson_count', amount: 1 });
    await updateMissionProgress(user.id, { type: 'xp_today', amount: 20 });

    // Activity record
    const topic = await db.topic.findUnique({ where: { id: topicId }, select: { title: true } });
    await db.activity.create({
      data: {
        userId: user.id,
        type: 'lesson',
        title: `درس‌نامه: ${topic?.title || 'مبحث'}`,
        detail: 'مبحث را به پایان رساندید',
        xp: 20,
      },
    });

    // Check for "all-read" badge
    const allLessonsCount = await db.lesson.count({ where: { isUserCreated: false } });
    const readLessonsCount = await db.topicProgress.count({
      where: { userId: user.id, isRead: true, topic: { lesson: { is: { isUserCreated: false } } } },
    });
    if (readLessonsCount >= allLessonsCount) {
      const allReadBadge = await db.badge.findUnique({ where: { slug: 'all-read' } });
      if (allReadBadge) {
        const already = await db.userBadge.findUnique({
          where: { userId_badgeId: { userId: user.id, badgeId: allReadBadge.id } },
        });
        if (!already) {
          await db.userBadge.create({ data: { userId: user.id, badgeId: allReadBadge.id } });
          await addXp(user.id, allReadBadge.xpReward);
        }
      }
    }
  }

  // پیشنهاد قدم بعدی — هم برای تکمیل تازه هم «قبلاً خوانده شده»
  const nextLesson = await computeNextLesson(topicId, user.id);

  return NextResponse.json({
    success: true,
    earnedXp,
    leveledUp,
    newLevel,
    alreadyRead: !isFreshCompletion,
    nextLesson,
  });
}
