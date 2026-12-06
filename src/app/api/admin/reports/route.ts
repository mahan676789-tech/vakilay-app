// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list all reports (admin only)
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });
  if (!user.isBuilder) return NextResponse.json({ error: 'admin access required' }, { status: 403 });

  const reports = await db.questionReport.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      question: { select: { id: true, stem: true, topic: { select: { title: true, subject: { select: { title: true } } } } } },
      user: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({
    reports: reports.map(r => ({
      id: r.id,
      questionId: r.questionId,
      questionStem: r.question.stem.slice(0, 80) + (r.question.stem.length > 80 ? '...' : ''),
      subject: r.question.topic.subject.title,
      topic: r.question.topic.title,
      reason: r.reason,
      description: r.description,
      status: r.status,
      reportedBy: r.user.name,
      createdAt: r.createdAt,
    })),
    total: reports.length,
  });
}

// POST: update report status
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });
  if (!user.isBuilder) return NextResponse.json({ error: 'admin access required' }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const { reportId, status } = body;

  if (!reportId || !['open', 'resolved', 'dismissed'].includes(status)) {
    return NextResponse.json({ error: 'invalid params' }, { status: 400 });
  }

  await db.questionReport.update({
    where: { id: reportId },
    data: { status },
  });

  return NextResponse.json({ success: true });
}
