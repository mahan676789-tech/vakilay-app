import { NextResponse } from 'next/server';
import { getDefaultUser } from '@/lib/auth';
import { updateUserSettings } from '@/lib/gamification';

// PUT: update user settings (sound, vibration)
export async function PUT(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { soundEnabled, vibrationEnabled } = body;

  await updateUserSettings(user.id, {
    soundEnabled: typeof soundEnabled === 'boolean' ? soundEnabled : undefined,
    vibrationEnabled: typeof vibrationEnabled === 'boolean' ? vibrationEnabled : undefined,
  });

  return NextResponse.json({ success: true });
}
