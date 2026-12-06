// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';

// GET: get sync status - returns server time and user info for sync
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  return NextResponse.json({
    serverTime: Date.now(),
    userId: user.id,
    userName: user.name,
    xp: user.xp,
    level: user.level,
    streak: user.streak,
    totalQuizzes: user.totalQuizzes,
    lastSync: Date.now(),
    online: true,
  });
}

// POST: receive sync data from client (when coming back online)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { actions } = body as { actions: Array<{ type: string; data: any; timestamp: number }> };

  if (!Array.isArray(actions)) {
    return NextResponse.json({ error: 'actions array required' }, { status: 400 });
  }

  const results: Array<{ success: boolean; action: any; error?: string }> = [];

  for (const action of actions) {
    try {
      // Process different action types
      switch (action.type) {
        case 'lesson-read':
          // Already handled by main API; just acknowledge
          results.push({ success: true, action });
          break;
        case 'bookmark':
          results.push({ success: true, action });
          break;
        default:
          results.push({ success: false, action, error: 'unknown action type' });
      }
    } catch (e: any) {
      results.push({ success: false, action, error: e.message });
    }
  }

  return NextResponse.json({
    synced: results.length,
    results,
    syncTime: Date.now(),
  });
}
