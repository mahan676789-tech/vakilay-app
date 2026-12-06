// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET: search legal documents for question creation form
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';

  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const docs = await db.legalDocument.findMany({
    where: {
      OR: [
        { content: { contains: q } },
        { title: { contains: q } },
        { articleNumber: { contains: q } },
        { lawTitle: { contains: q } },
      ],
    },
    take: 10,
    select: { id: true, lawTitle: true, articleNumber: true, title: true, content: true },
  });

  return NextResponse.json({
    results: docs.map(d => ({
      id: d.id,
      label: `ماده ${d.articleNumber} - ${d.lawTitle}`,
      title: d.title,
      preview: d.content.slice(0, 80) + '...',
    })),
  });
}
