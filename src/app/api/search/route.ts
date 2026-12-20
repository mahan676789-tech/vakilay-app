// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: global search across subjects, topics, questions, legal docs
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';

  if (q.length < 2) {
    return NextResponse.json({ results: [], total: 0 });
  }

  const user = await getDefaultUser();

  // Search subjects
  const subjects = await db.subject.findMany({
    where: {
      OR: [
        { title: { contains: q } },
        { description: { contains: q } },
      ],
    },
    take: 5,
  });

  // Search topics
  const topics = await db.topic.findMany({
    where: {
      OR: [
        { title: { contains: q } },
        { description: { contains: q } },
      ],
    },
    include: { subject: { select: { title: true, slug: true, color: true, icon: true } }, lesson: { select: { isUserCreated: true } } },
    take: 10,
  });

  // Search questions (limited)
  const questions = await db.question.findMany({
    where: {
      OR: [
        { stem: { contains: q } },
        { explanation: { contains: q } },
        { tags: { contains: q } },
      ],
    },
    take: 8,
    include: {
      topic: {
        select: {
          title: true,
          subject: { select: { title: true, color: true } },
        },
      },
    },
  });

  // Search legal documents
  const legalDocs = await db.legalDocument.findMany({
    where: {
      OR: [
        { content: { contains: q } },
        { title: { contains: q } },
        { lawTitle: { contains: q } },
        { articleNumber: { contains: q } },
        { tags: { contains: q } },
      ],
    },
    take: 8,
  });

  // Search lessons (by content)
  const lessons = await db.lesson.findMany({
    where: { content: { contains: q }, isUserCreated: false },
    take: 5,
    include: {
      topic: {
        select: {
          id: true,
          title: true,
          subject: { select: { title: true, slug: true, color: true } },
        },
      },
    },
  });

  const results = [
    ...subjects.map((s) => ({
      type: 'subject' as const,
      id: s.id,
      title: s.title,
      subtitle: s.description,
      icon: s.icon,
      color: s.color,
      slug: s.slug,
    })),
    ...topics.filter((t) => t.title !== 'درس‌نامه‌های من' && !t.lesson?.isUserCreated).map((t) => ({
      type: 'topic' as const,
      id: t.id,
      title: t.title,
      subtitle: `${t.subject?.title || ''} · ${t.description || ''}`,
      icon: 'book-open',
      color: t.subject?.color || 'emerald',
      topicId: t.id,
    })),
    ...questions.map((q) => ({
      type: 'question' as const,
      id: q.id,
      title: q.stem.slice(0, 60) + (q.stem.length > 60 ? '...' : ''),
      subtitle: `${q.topic?.subject?.title || ''} · ${q.topic?.title || ''}`,
      icon: 'brain',
      color: q.topic?.subject?.color || 'amber',
      questionId: q.id,
    })),
    ...legalDocs.map((d) => ({
      type: 'legal' as const,
      id: d.id,
      title: `ماده ${d.articleNumber} - ${d.lawTitle}`,
      subtitle: d.title || d.content.slice(0, 60) + '...',
      icon: 'book-text',
      color: 'slate',
      lawSlug: d.lawSlug,
      articleNumber: d.articleNumber,
    })),
    ...lessons.map((l) => ({
      type: 'lesson' as const,
      id: l.id,
      title: l.topic.title,
      subtitle: `${l.topic.subject?.title || ''} · درس‌نامه`,
      icon: 'book-open',
      color: l.topic.subject?.color || 'emerald',
      topicId: l.topic.id,
    })),
  ];

  return NextResponse.json({
    results,
    total: results.length,
    query: q,
  });
}
