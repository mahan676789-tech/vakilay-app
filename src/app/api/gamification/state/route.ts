// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';
import { getGamificationState } from '@/lib/gamification';

// GET: full gamification state for HUD
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const state = await getGamificationState(user.id);
  if (!state) return NextResponse.json({ error: 'state not found' }, { status: 500 });

  return NextResponse.json(state);
}
