// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

async function checkBuilder() {
  const user = await getDefaultUser();
  if (!user) return { error: 'user not found', status: 404 };
  if (!user.isBuilder) return { error: 'دسترسی سازنده ندارید', status: 403 };
  return { user };
}

// GET: list all legal documents
export async function GET() {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const docs = await db.legalDocument.findMany({
    orderBy: [{ lawSlug: 'asc' }, { articleNumber: 'asc' }],
  });

  return NextResponse.json({
    documents: docs.map((d) => ({
      id: d.id,
      lawSlug: d.lawSlug,
      lawTitle: d.lawTitle,
      articleNumber: d.articleNumber,
      title: d.title,
      content: d.content,
      category: d.category,
      tags: d.tags,
    })),
  });
}

// POST: create / update / delete a legal document
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, id, data } = body;

  if (action === 'delete' && id) {
    await db.legalDocument.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }

  if (action === 'update' && id) {
    const updated = await db.legalDocument.update({
      where: { id },
      data: {
        lawSlug: data.lawSlug,
        lawTitle: data.lawTitle,
        articleNumber: data.articleNumber,
        title: data.title,
        content: data.content,
        category: data.category,
        tags: data.tags,
      },
    });
    return NextResponse.json({ success: true, document: updated });
  }

  const created = await db.legalDocument.create({
    data: {
      lawSlug: data.lawSlug,
      lawTitle: data.lawTitle,
      articleNumber: data.articleNumber,
      title: data.title,
      content: data.content,
      category: data.category,
      tags: data.tags,
    },
  });
  return NextResponse.json({ success: true, document: created });
}
