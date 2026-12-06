// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });
  const items = await db.examTemplate.findMany({ orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { title, description, questionCount, durationMin, scoringRule, isPublished, examYear, examSession } = body;
  if (!title) return NextResponse.json({ error: 'title الزامی است' }, { status: 400 });

  const item = await db.examTemplate.create({
    data: {
      title,
      description: description || null,
      questionCount: questionCount || 30,
      durationMin: durationMin || 60,
      scoringRule: scoringRule || 'standard',
      isPublished: isPublished || false,
      examYear: examYear || null,
      examSession: examSession || null,
    },
  });
  await logAdminAction(check.user.id, check.user.name, 'create', 'examTemplate', item.id, { title });
  return NextResponse.json({ success: true, item });
}

export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });
  if (data.questionCount) data.questionCount = parseInt(data.questionCount, 10);
  if (data.durationMin) data.durationMin = parseInt(data.durationMin, 10);

  const item = await db.examTemplate.update({ where: { id }, data });
  await logAdminAction(check.user.id, check.user.name, 'update', 'examTemplate', id, data);
  return NextResponse.json({ success: true, item });
}

export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  await db.examTemplate.delete({ where: { id } });
  await logAdminAction(check.user.id, check.user.name, 'delete', 'examTemplate', id);
  return NextResponse.json({ success: true });
}
