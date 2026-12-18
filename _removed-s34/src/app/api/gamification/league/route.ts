// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';
import { getLeagueState } from '@/lib/gamification';

// GET: league state for current week
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const state = await getLeagueState(user.id);
  return NextResponse.json(state);
}
