// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';
import { bumpStreak, recoverHearts } from '@/lib/gamification';

// GET: check streak status (call on app load)
// Returns: streak info, heart info, streak-broken flag if applicable
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  // Recover hearts first (time-based)
  await recoverHearts(user.id);

  // Bump streak (this checks if streak should be broken)
  const streakResult = await bumpStreak(user.id);

  return NextResponse.json({
    streak: streakResult.streak,
    streakExtended: streakResult.extended,
    streakBroken: streakResult.broken,
    freezeUsed: streakResult.freezeUsed,
  });
}
