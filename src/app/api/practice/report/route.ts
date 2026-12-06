import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// POST: report a question error
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { questionId, reason, description } = body;

  if (!questionId || !reason) {
    return NextResponse.json({ error: 'questionId and reason required' }, { status: 400 });
  }

  const validReasons = ['typo', 'wrong_answer', 'duplicate', 'unclear', 'other'];
  if (!validReasons.includes(reason)) {
    return NextResponse.json({ error: 'invalid reason' }, { status: 400 });
  }

  const report = await db.questionReport.create({
    data: {
      questionId,
      userId: user.id,
      reason,
      description: description || null,
    },
  });

  return NextResponse.json({ success: true, reportId: report.id });
}
