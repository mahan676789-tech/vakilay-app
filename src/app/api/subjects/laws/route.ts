// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

/**
 * API قوانین بخش «مباحث درسی» — قوانین به تفکیک درس و فصل‌بندی
 *
 * GET                                        → درس‌ها + قوانین هر درس + تعداد مواد
 * GET ?law=civil-code                        → فصل‌بندی (ابواب/بخش‌های) آن قانون + تعداد ماده هر فصل
 * GET ?law=civil-code&category=در بیع        → مواد آن فصل (با صفحه‌بندی)
 * GET ?law=civil-code&all=1                  → مواد بدون فیلتر فصل
 */

// نگاشت درس → قوانین مرتبط (دانش دامنه؛ قانون مدنیِ درس حقوق مدنی و ...)
const SUBJECT_LAWS: Record<string, string[]> = {
  'civil-law': ['civil-code'],
  'criminal-law': ['penal-code', 'criminal-procedure'],
  'civil-procedure': ['civil-procedure'],
  'criminal-procedure': ['criminal-procedure'],
  'commercial-law': ['commercial-code'],
  'constitutional-law': ['constitution'],
  'private-international-law': ['private-international-law'],
  'usul-fiqh': [],
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);

  // ============ سطح ۱: درس‌ها + قوانین هر درس ============
  if (!searchParams.get('law')) {
    const subjects = await db.subject.findMany({
      orderBy: { order: 'asc' },
      select: { id: true, slug: true, title: true, description: true, color: true, icon: true },
    });

    const lawTotals = await db.legalDocument.groupBy({
      by: ['lawSlug'],
      _count: { _all: true },
    });
    const totalMap: Record<string, number> = {};
    lawTotals.forEach(l => { totalMap[l.lawSlug] = l._count._all; });

    const lawTitles = await db.legalDocument.groupBy({
      by: ['lawSlug', 'lawTitle'],
      _count: { _all: true },
    });
    const titleMap: Record<string, string> = {};
    lawTitles.forEach(l => { if (!titleMap[l.lawSlug]) titleMap[l.lawSlug] = l.lawTitle; });

    const out = subjects.map(s => ({
      slug: s.slug,
      title: s.title,
      icon: s.icon,
      color: s.color,
      laws: (SUBJECT_LAWS[s.slug] || [])
        .filter(slug => (totalMap[slug] || 0) > 0)
        .map(slug => ({ lawSlug: slug, lawTitle: titleMap[slug] || slug, total: totalMap[slug] || 0 })),
    }));

    return NextResponse.json({ subjects: out });
  }

  const lawSlug = searchParams.get('law')!;
  const category = searchParams.get('category') || undefined;
  const wantAll = searchParams.get('all') === '1';

  const where: any = { lawSlug };
  if (category && !wantAll) where.category = category;

  // ============ سطح ۲: فصل‌بندی قانون ============
  if (!category && !wantAll) {
    const law = await db.legalDocument.findFirst({
      where: { lawSlug },
      select: { lawTitle: true },
    });
    if (!law) return NextResponse.json({ error: 'law not found' }, { status: 404 });

    const groups = await db.legalDocument.groupBy({
      by: ['category'],
      where: { lawSlug },
      _count: { _all: true },
    });

    const chapters = groups
      .map(g => ({ name: g.category || 'مواد متفرقه', count: g._count._all, isMisc: !g.category }))
      .sort((a, b) => {
        // مقدمه اول، بدون بخش آخر، بقیه بر اساس تعداد ماده (نزولی)
        if (a.name === 'مقدمه') return -1;
        if (b.name === 'مقدمه') return 1;
        if (a.isMisc !== b.isMisc) return a.isMisc ? 1 : -1;
        return b.count - a.count;
      });

    const total = await db.legalDocument.count({ where: { lawSlug } });

    return NextResponse.json({
      law: { slug: lawSlug, title: law.lawTitle, total },
      chapters,
    });
  }

  // ============ سطح ۳: مواد یک فصل (یا همه) ============
  const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10));
  const limit = Math.min(60, Math.max(1, parseInt(searchParams.get('limit') || '40', 10)));

  const total = await db.legalDocument.count({ where });
  const articles = await db.legalDocument.findMany({
    where,
    orderBy: { sortOrder: 'asc' },
    skip: offset,
    take: limit,
    select: { id: true, articleNumber: true, title: true, content: true, category: true, tags: true },
  });

  return NextResponse.json({ total, offset, hasMore: offset + articles.length < total, articles });
}
