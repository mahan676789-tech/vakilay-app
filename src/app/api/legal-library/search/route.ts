// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toFaDigitsStr(s: string): string {
  return s.replace(/[0-9٠-٩]/g, (ch) => {
    const i = AR_DIGITS.indexOf(ch);
    if (i >= 0) return FA_DIGITS[i];
    const j = ch.charCodeAt(0) - 48;
    return j >= 0 && j <= 9 ? FA_DIGITS[j] : ch;
  });
}

const sel = {
  id: true, lawSlug: true, lawTitle: true, articleNumber: true,
  title: true, content: true, category: true, tags: true,
} as const;

// GET: legal library list / search
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const lawSlug = searchParams.get('law');
  const limit = Math.min(parseInt(searchParams.get('limit') || '60', 10) || 60, 200);
  const offset = Math.max(parseInt(searchParams.get('offset') || '0', 10) || 0, 0);

  // allLaws for the filter chips (cheap groupBy)
  const allLaws = await db.legalDocument.groupBy({
    by: ['lawSlug', 'lawTitle'],
    _count: { id: true },
    orderBy: { lawSlug: 'asc' },
  });
  const allLawsOut = allLaws.map((l) => ({ slug: l.lawSlug, title: l.lawTitle, count: l._count.id }));

  // --- exact "ماده N [مکرر]" lookup (lesson inline links + direct jumps) ---
  const m = q.match(/^ماده\s+([۰-۹٠-٩0-9]+)(\s+مکرر)?$/);
  if (m) {
    const num = toFaDigitsStr(m[1]);
    const numbers = m[2] ? [`${num} مکرر`] : [num, `${num} مکرر`];
    const exact = await db.legalDocument.findMany({
      where: { articleNumber: { in: numbers } },
      orderBy: [{ lawSlug: 'asc' }, { sortOrder: 'asc' }, { articleNumber: 'asc' }],
      take: 12,
      select: sel,
    });
    return NextResponse.json({ articles: exact, total: exact.length, query: q, allLaws: allLawsOut });
  }

  // --- unsearched list: paginated, numeric order ---
  if (q.length < 2) {
    const where: any = {};
    if (lawSlug) where.lawSlug = lawSlug;
    const [page, total] = await Promise.all([
      db.legalDocument.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { articleNumber: 'asc' }],
        skip: offset,
        take: limit,
        select: sel,
      }),
      db.legalDocument.count({ where }),
    ]);
    return NextResponse.json({
      articles: page, total, offset, limit,
      hasMore: offset + page.length < total,
      query: q, allLaws: allLawsOut,
    });
  }

  // --- full-text search ---
  const where: any = {
    OR: [
      { content: { contains: q } },
      { title: { contains: q } },
      { lawTitle: { contains: q } },
      { articleNumber: { contains: q } },
      { tags: { contains: q } },
    ],
  };
  if (lawSlug) where.lawSlug = lawSlug;

  const articles = await db.legalDocument.findMany({
    where,
    orderBy: [{ lawSlug: 'asc' }, { sortOrder: 'asc' }, { articleNumber: 'asc' }],
    take: 100,
    select: sel,
  });

  // Group by law for display
  const byLaw = new Map<string, { lawSlug: string; lawTitle: string; articles: any[] }>();
  for (const a of articles) {
    if (!byLaw.has(a.lawSlug)) {
      byLaw.set(a.lawSlug, { lawSlug: a.lawSlug, lawTitle: a.lawTitle, articles: [] });
    }
    byLaw.get(a.lawSlug)!.articles.push(a);
  }

  return NextResponse.json({
    laws: Array.from(byLaw.values()),
    total: articles.length,
    query: q,
    allLaws: allLawsOut,
  });
}
