// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list user's bookmarked legal articles (from Bookmark model with itemType='legal')
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const lawFilter = searchParams.get('law');
  const search = searchParams.get('q');

  const bookmarks = await db.bookmark.findMany({
    where: { userId: user.id, itemType: 'legal' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, itemId: true, note: true, createdAt: true },
  });

  const articleIds = bookmarks.map((b) => b.itemId);
  if (articleIds.length === 0) {
    return NextResponse.json({ articles: [], count: 0 });
  }

  const articles = await db.legalDocument.findMany({
    where: { id: { in: articleIds } },
  });

  const articleMap = new Map(articles.map((a) => [a.id, a]));

  let mapped = bookmarks
    .map((b) => {
      const article = articleMap.get(b.itemId);
      if (!article) return null;
      return {
        bookmarkId: b.id,
        articleId: article.id,
        lawSlug: article.lawSlug,
        lawTitle: article.lawTitle,
        articleNumber: article.articleNumber,
        title: article.title,
        content: article.content,
        category: article.category,
        tags: article.tags,
        note: b.note,
        bookmarkedAt: b.createdAt,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  // Filter by law
  if (lawFilter) {
    mapped = mapped.filter((a) => a.lawSlug === lawFilter);
  }

  // Search
  if (search) {
    const q = search.trim();
    mapped = mapped.filter((a) =>
      (a.title || '').includes(q) ||
      a.content.includes(q) ||
      (a.note || '').includes(q) ||
      a.articleNumber.includes(q) ||
      a.lawTitle.includes(q)
    );
  }

  // Sort: by lawTitle, then articleNumber (numeric if possible)
  mapped.sort((a, b) => {
    if (a.lawTitle !== b.lawTitle) return a.lawTitle.localeCompare(b.lawTitle, 'fa');
    const aN = parseInt(a.articleNumber.replace(/[^0-9]/g, ''), 10) || 0;
    const bN = parseInt(b.articleNumber.replace(/[^0-9]/g, ''), 10) || 0;
    return aN - bN;
  });

  return NextResponse.json({ articles: mapped, count: mapped.length });
}

// POST: toggle bookmark
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { articleId, action } = body;
  if (!articleId) return NextResponse.json({ error: 'articleId required' }, { status: 400 });

  if (action === 'remove') {
    await db.bookmark.deleteMany({
      where: { userId: user.id, itemType: 'legal', itemId: articleId },
    });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  const existing = await db.bookmark.findFirst({
    where: { userId: user.id, itemType: 'legal', itemId: articleId },
  });

  if (existing) {
    await db.bookmark.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true, bookmarked: false });
  }

  await db.bookmark.create({
    data: { userId: user.id, itemType: 'legal', itemId: articleId },
  });
  return NextResponse.json({ success: true, bookmarked: true });
}

// PUT: update note
export async function PUT(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { articleId, note } = body;
  if (!articleId) return NextResponse.json({ error: 'articleId required' }, { status: 400 });

  const existing = await db.bookmark.findFirst({
    where: { userId: user.id, itemType: 'legal', itemId: articleId },
  });

  if (!existing) {
    return NextResponse.json({ error: 'bookmark not found' }, { status: 404 });
  }

  await db.bookmark.update({
    where: { id: existing.id },
    data: { note: note || null },
  });

  return NextResponse.json({ success: true, note: note || null });
}
