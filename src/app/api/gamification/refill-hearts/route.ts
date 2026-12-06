import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';
import { refillHeartsWithCoins } from '@/lib/gamification';

// POST: refill 1 heart with coins
export async function POST() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const result = await refillHeartsWithCoins(user.id);

  if (!result.success) {
    return NextResponse.json(
      { success: false, error: result.error, hearts: result.hearts },
      { status: 400 },
    );
  }

  return NextResponse.json({
    success: true,
    hearts: result.hearts,
    coinsSpent: result.coinsSpent,
  });
}
