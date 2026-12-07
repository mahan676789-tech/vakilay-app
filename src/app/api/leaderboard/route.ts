// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  const entries = await db.leaderboardEntry.findMany({
    orderBy: { xp: 'desc' },
    take: 50,
  });

  const list = entries.map((e, idx) => ({
    id: e.id,
    rank: idx + 1,
    name: e.name,
    avatar: e.avatar,
    xp: e.xp,
    level: e.level,
    isUser: e.isUser,
  }));

  return NextResponse.json({
    leaderboard: list,
    userRank: list.find((e) => e.isUser)?.rank || null,
  });
}
