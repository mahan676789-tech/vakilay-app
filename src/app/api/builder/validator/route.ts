// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkBuilder } from '@/lib/builder';

// GET: validate content - find issues like duplicate questions, missing lessons, etc.
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const issues: Array<{ type: string; severity: 'error' | 'warning' | 'info'; message: string; entityId?: string }> = [];

  // 1. Topics without lessons
  const topicsWithoutLessons = await db.topic.findMany({
    where: { lesson: null },
    include: { subject: { select: { title: true } } },
  });
  for (const t of topicsWithoutLessons) {
    issues.push({
      type: 'missing-lesson',
      severity: 'warning',
      message: `مبحث «${t.title}» (درس: ${t.subject.title}) درس‌نامه ندارد`,
      entityId: t.id,
    });
  }

  // 2. Topics without questions
  const topicsWithQuestions = await db.topic.findMany({
    include: { _count: { select: { questions: true } } },
  });
  for (const t of topicsWithQuestions) {
    if (t._count.questions === 0) {
      issues.push({
        type: 'no-questions',
        severity: 'warning',
        message: `مبحث «${t.title}» هیچ سوالی ندارد`,
        entityId: t.id,
      });
    } else if (t._count.questions < 3) {
      issues.push({
        type: 'few-questions',
        severity: 'info',
        message: `مبحث «${t.title}» فقط ${t._count.questions} سوال دارد (پیشنهاد: حداقل ۵)`,
        entityId: t.id,
      });
    }
  }

  // 3. Duplicate question stems
  const allQuestions = await db.question.findMany({
    select: { id: true, stem: true, topic: { select: { title: true, subject: { select: { title: true } } } } },
  });
  const stemMap = new Map<string, Array<{ id: string; topic: string; subject: string }>>();
  for (const q of allQuestions) {
    const normalized = q.stem.trim().toLowerCase();
    if (!stemMap.has(normalized)) stemMap.set(normalized, []);
    stemMap.get(normalized)!.push({ id: q.id, topic: q.topic.title, subject: q.topic.subject.title });
  }
  for (const [stem, entries] of stemMap.entries()) {
    if (entries.length > 1) {
      issues.push({
        type: 'duplicate-question',
        severity: 'error',
        message: `${entries.length} سوال تکراری با متن مشابه: «${stem.slice(0, 50)}...» در ${entries.map(e => e.subject).join(', ')}`,
      });
    }
  }

  // 4. Questions without explanations
  const questionsWithoutExplanation = await db.question.findMany({
    where: { explanation: { equals: '' } },
    take: 50,
  });
  for (const q of questionsWithoutExplanation) {
    issues.push({
      type: 'no-explanation',
      severity: 'warning',
      message: `سوال «${q.stem.slice(0, 40)}...» تشریح پاسخ ندارد`,
      entityId: q.id,
    });
  }

  // 5. Questions with very short explanations
  const shortExplanations = await db.question.findMany({
    where: { explanation: { not: '' } },
    select: { id: true, stem: true, explanation: true },
  });
  for (const q of shortExplanations) {
    if (q.explanation.length < 20) {
      issues.push({
        type: 'short-explanation',
        severity: 'info',
        message: `سوال «${q.stem.slice(0, 40)}...» تشریح بسیار کوتاه دارد (${q.explanation.length} کاراکتر)`,
        entityId: q.id,
      });
    }
  }

  // 6. Subjects with very few topics
  const subjects = await db.subject.findMany({
    include: { _count: { select: { topics: true } } },
  });
  for (const s of subjects) {
    if (s._count.topics === 0) {
      issues.push({
        type: 'empty-subject',
        severity: 'error',
        message: `درس «${s.title}» هیچ مبحثی ندارد`,
        entityId: s.id,
      });
    }
  }

  // 7. Badges without any earners (might be too hard)
  const badges = await db.badge.findMany({
    include: { _count: { select: { userBadges: true } } },
  });
  for (const b of badges) {
    if (b._count.userBadges === 0) {
      issues.push({
        type: 'unearned-badge',
        severity: 'info',
        message: `نشان «${b.title}» (${b.tier}) تاکنون توسط هیچ کاربری کسب نشده`,
        entityId: b.id,
      });
    }
  }

  // 8. Pending user questions
  const pendingCount = await db.userQuestion.count({ where: { status: 'pending' } });
  if (pendingCount > 0) {
    issues.push({
      type: 'pending-moderation',
      severity: 'warning',
      message: `${pendingCount} سوال کاربران در انتظار تأیید`,
    });
  }

  // Summary
  const summary = {
    total: issues.length,
    errors: issues.filter((i) => i.severity === 'error').length,
    warnings: issues.filter((i) => i.severity === 'warning').length,
    info: issues.filter((i) => i.severity === 'info').length,
  };

  return NextResponse.json({ issues, summary });
}
