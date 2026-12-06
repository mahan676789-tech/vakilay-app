// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkBuilder, logAdminAction } from '@/lib/builder';

// GET: backup entire database as JSON
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const [
    subjects, topics, lessons, questions, badges, missions,
    legalDocs, dailyChallenges, leaderboardEntries, announcements, customQuizzes, adminLogs,
  ] = await Promise.all([
    db.subject.findMany(),
    db.topic.findMany(),
    db.lesson.findMany(),
    db.question.findMany(),
    db.badge.findMany(),
    db.dailyMission.findMany(),
    db.legalDocument.findMany(),
    db.dailyChallenge.findMany(),
    db.leaderboardEntry.findMany(),
    db.announcement.findMany(),
    db.customQuiz.findMany(),
    db.adminLog.findMany({ take: 100, orderBy: { createdAt: 'desc' } }),
  ]);

  return NextResponse.json({
    version: '1.0',
    exportedAt: new Date().toISOString(),
    data: {
      subjects,
      topics,
      lessons,
      questions,
      badges,
      missions,
      legalDocs,
      dailyChallenges,
      leaderboardEntries,
      announcements,
      customQuizzes,
      adminLogs: adminLogs, // last 100 only
    },
    stats: {
      subjects: subjects.length,
      topics: topics.length,
      lessons: lessons.length,
      questions: questions.length,
      badges: badges.length,
      missions: missions.length,
      legalDocs: legalDocs.length,
    },
  });
}

// POST: restore from backup (dangerous - replaces all content)
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, data } = body;

  if (action === 'import-questions') {
    // Bulk import questions from JSON array
    if (!Array.isArray(data)) {
      return NextResponse.json({ error: 'data must be an array of questions' }, { status: 400 });
    }

    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const q of data) {
      try {
        if (!q.topicId && !q.subjectSlug) {
          skipped++;
          continue;
        }
        let topicId = q.topicId;
        if (!topicId && q.subjectSlug) {
          const subject = await db.subject.findUnique({
            where: { slug: q.subjectSlug },
            include: { topics: { take: 1 } },
          });
          topicId = subject?.topics[0]?.id;
        }
        if (!topicId) { skipped++; continue; }

        await db.question.create({
          data: {
            topicId,
            stem: q.stem,
            choice1: q.choice1 || q.choices?.[0] || '',
            choice2: q.choice2 || q.choices?.[1] || '',
            choice3: q.choice3 || q.choices?.[2] || '',
            choice4: q.choice4 || q.choices?.[3] || '',
            correctChoice: q.correctChoice || 1,
            explanation: q.explanation || '',
            hint: q.hint || null,
            difficulty: q.difficulty || 'medium',
            year: q.year || null,
            tags: q.tags || null,
          },
        });
        imported++;
      } catch (e: any) {
        errors.push(`سوال «${(q.stem || '').slice(0, 30)}»: ${e.message}`);
      }
    }

    await logAdminAction(check.user.id, check.user.name, 'import_questions', 'question', undefined, { imported, skipped, errors: errors.length });
    return NextResponse.json({ success: true, imported, skipped, errors: errors.slice(0, 10) });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
