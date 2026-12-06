import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';
import { buyStreakFreeze } from '@/lib/gamification';

// POST: buy a streak freeze with coins
export async function POST() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const result = await buyStreakFreeze(user.id);

  if (!result.success) {
    return NextResponse.json(
      { success: false, error: result.error, freezeCount: result.freezeCount },
      { status: 400 },
    );
  }

  return NextResponse.json({
    success: true,
    freezeCount: result.freezeCount,
    coinsSpent: result.coinsSpent,
  });
}
