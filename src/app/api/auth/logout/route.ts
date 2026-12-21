import { NextResponse } from 'next/server';
import { getSessionToken, revokeSession, sessionCookieName, sessionCookieOptions } from '@/lib/auth';

export async function POST() {
  const token = await getSessionToken();
  let revokeFailed = false;

  try {
    await revokeSession(token);
  } catch (error) {
    // The browser can still clear its local credential during a DB outage.
    // Server-side revocation is not guaranteed until the store is available.
    console.error('[auth/logout] session revocation failed', error);
    revokeFailed = true;
  }

  const res = revokeFailed
    ? NextResponse.json({ success: false, error: 'خروج انجام شد، اما نشست از سرور باطل نشد' }, { status: 503 })
    : NextResponse.json({ success: true });
  res.cookies.set(sessionCookieName(), '', sessionCookieOptions(0));
  return res;
}
