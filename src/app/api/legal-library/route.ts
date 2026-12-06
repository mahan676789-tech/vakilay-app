// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET: list legal documents with search
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q');
  const lawSlug = searchParams.get('law');
  const category = searchParams.get('category');
  const articleNumber = searchParams.get('article');

  // If fetching a specific article
  if (lawSlug && articleNumber) {
    const article = await db.legalDocument.findUnique({
      where: { lawSlug_articleNumber: { lawSlug, articleNumber } },
    });
    if (!article) return NextResponse.json({ error: 'not found' }, { status: 404 });
    return NextResponse.json({ article });
  }

  // Build where clause
  const where: any = {};
  if (lawSlug) where.lawSlug = lawSlug;
  if (category) where.category = category;
  if (query) {
    where.OR = [
      { content: { contains: query } },
      { title: { contains: query } },
      { tags: { contains: query } },
      { articleNumber: { contains: query } },
    ];
  }

  const articles = await db.legalDocument.findMany({
    where,
    orderBy: [{ lawSlug: 'asc' }, { sortOrder: 'asc' }, { articleNumber: 'asc' }],
    take: 2000,
  });

  // Group by law
  const byLaw = new Map<string, { lawTitle: string; articles: any[] }>();
  for (const a of articles) {
    if (!byLaw.has(a.lawSlug)) {
      byLaw.set(a.lawSlug, { lawTitle: a.lawTitle, articles: [] });
    }
    byLaw.get(a.lawSlug)!.articles.push({
      id: a.id,
      lawSlug: a.lawSlug,
      lawTitle: a.lawTitle,
      articleNumber: a.articleNumber,
      title: a.title,
      content: a.content,
      category: a.category,
      tags: a.tags,
    });
  }

  // Get list of all laws with counts
  const allLaws = await db.legalDocument.groupBy({
    by: ['lawSlug', 'lawTitle'],
    _count: { id: true },
    orderBy: { lawSlug: 'asc' },
  });

  // Get all categories with counts
  const allCategories = await db.legalDocument.groupBy({
    by: ['category'],
    _count: { id: true },
    orderBy: { category: 'asc' },
  });

  return NextResponse.json({
    laws: Array.from(byLaw.values()).map((l) => ({
      lawSlug: l.lawTitle,
      lawTitle: l.lawTitle,
      articleCount: l.articles.length,
      articles: l.articles,
    })),
    allLaws: allLaws.map((l) => ({
      slug: l.lawSlug,
      title: l.lawTitle,
      count: l._count.id,
    })),
    allCategories: allCategories.map((c) => ({
      name: c.category,
      count: c._count.id,
    })),
    totalResults: articles.length,
    query: query || null,
  });
}
