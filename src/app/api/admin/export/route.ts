// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin } from '@/lib/admin';
import { buildCSV } from '@/lib/import-service';

// GET: export any table as CSV (Excel-compatible)
// ?type=question|legal|flashcard|lesson|subject|user|achievement|mission
// ?q=search &filters
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'question';
  const q = searchParams.get('q') || '';

  let headers: string[] = [];
  let rows: string[][] = [];
  let filename = type;

  switch (type) {
    case 'question': {
      headers = ['subject_slug', 'topic_title', 'stem', 'choice1', 'choice2', 'choice3', 'choice4', 'correct_choice', 'explanation', 'hint', 'difficulty', 'year', 'tags'];
      const where: any = {};
      if (q) where.OR = [{ stem: { contains: q } }, { explanation: { contains: q } }];
      const questions = await db.question.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 1000,
        include: { topic: { include: { subject: { select: { slug: true, title: true } } } } },
      });
      rows = questions.map(q => [
        q.topic?.subject?.slug || '',
        q.topic?.title || '',
        q.stem,
        q.choice1, q.choice2, q.choice3, q.choice4,
        String(q.correctChoice),
        q.explanation,
        q.hint || '',
        q.difficulty,
        q.year || '',
        q.tags || '',
      ]);
      filename = 'questions';
      break;
    }
    case 'legal': {
      headers = ['law_slug', 'law_title', 'article_number', 'title', 'content', 'category', 'tags'];
      const where: any = {};
      if (q) where.OR = [{ content: { contains: q } }, { title: { contains: q } }];
      const docs = await db.legalDocument.findMany({ where, orderBy: { lawSlug: 'asc' }, take: 1000 });
      rows = docs.map(d => [
        d.lawSlug, d.lawTitle, d.articleNumber,
        d.title || '', d.content, d.category || '', d.tags || '',
      ]);
      filename = 'legal-docs';
      break;
    }
    case 'flashcard': {
      headers = ['subject_slug', 'front', 'back'];
      const where: any = { isGlobal: true };
      if (q) where.OR = [{ front: { contains: q } }, { back: { contains: q } }];
      const cards = await db.flashcard.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 1000,
      });
      // Fetch subjects in a separate query (Flashcard doesn't have a direct subject relation)
      const subjectIds = Array.from(new Set(cards.map(c => c.subjectId).filter(Boolean))) as string[];
      const subjects = subjectIds.length > 0
        ? await db.subject.findMany({ where: { id: { in: subjectIds } }, select: { id: true, slug: true } })
        : [];
      const subjectMap = new Map(subjects.map(s => [s.id, s.slug]));
      rows = cards.map(c => [
        c.subjectId ? (subjectMap.get(c.subjectId) || '') : '',
        c.front,
        c.back,
      ]);
      filename = 'flashcards';
      break;
    }
    case 'lesson': {
      headers = ['subject_slug', 'topic_title', 'lesson_content', 'duration_min'];
      const topics = await db.topic.findMany({
        orderBy: [{ subjectId: 'asc' }, { order: 'asc' }],
        take: 1000,
        include: {
          subject: { select: { slug: true } },
          lesson: { select: { content: true, duration: true } },
        },
      });
      rows = topics
        .filter(t => t.lesson)
        .map(t => [
          t.subject?.slug || '',
          t.title,
          t.lesson?.content || '',
          String(t.lesson?.duration || 10),
        ]);
      filename = 'lessons';
      break;
    }
    case 'subject': {
      headers = ['slug', 'title', 'description', 'icon', 'color', 'order'];
      const subjects = await db.subject.findMany({ orderBy: { order: 'asc' } });
      rows = subjects.map(s => [
        s.slug, s.title, s.description, s.icon, s.color, String(s.order),
      ]);
      filename = 'subjects';
      break;
    }
    case 'user': {
      headers = ['name', 'email', 'role', 'xp', 'level', 'coins', 'hearts', 'streak', 'totalQuizzes', 'totalCorrect', 'createdAt'];
      const users = await db.user.findMany({ orderBy: { createdAt: 'desc' }, take: 1000 });
      rows = users.map(u => [
        u.name, u.email, u.role, String(u.xp), String(u.level), String(u.coins),
        String(u.hearts), String(u.streak), String(u.totalQuizzes), String(u.totalCorrect),
        u.createdAt.toISOString(),
      ]);
      filename = 'users';
      break;
    }
    case 'achievement': {
      headers = ['slug', 'title', 'description', 'icon', 'tier', 'requirement', 'requirementValue', 'xpReward'];
      const items = await db.achievement.findMany({ orderBy: { tier: 'asc' } });
      rows = items.map(a => [
        a.slug, a.title, a.description, a.icon, a.tier, a.requirement,
        String(a.requirementValue), String(a.xpReward),
      ]);
      filename = 'achievements';
      break;
    }
    case 'mission': {
      headers = ['slug', 'title', 'description', 'icon', 'color', 'type', 'target', 'xpReward', 'coinReward'];
      const items = await db.dailyMission.findMany({ orderBy: { type: 'asc' } });
      rows = items.map(m => [
        m.slug, m.title, m.description, m.icon, m.color, m.type,
        String(m.target), String(m.xpReward), String(m.coinReward),
      ]);
      filename = 'missions';
      break;
    }
    default:
      return NextResponse.json({ error: 'نوع نامعتبر' }, { status: 400 });
  }

  const csv = buildCSV(headers, rows);
  const fullFilename = `vakilo-${filename}-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${fullFilename}"`,
    },
  });
}
