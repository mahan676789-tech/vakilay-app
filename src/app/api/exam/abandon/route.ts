// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// POST: mark one of the current user's in-progress exam attempts as abandoned.
// Only in_progress attempts owned by this user are changed; others are untouched.
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const attemptId = typeof body.attemptId === 'string' ? body.attemptId.trim() : '';
  if (!attemptId) return NextResponse.json({ error: 'attemptId required' }, { status: 400 });

  const result = await db.examAttempt.updateMany({
    where: { id: attemptId, userId: user.id, status: 'in_progress' },
    data: { status: 'abandoned' },
  });
  return NextResponse.json({ success: true, updated: result.count });
}
