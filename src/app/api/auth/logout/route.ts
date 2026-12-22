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
    ? NextResponse.json({ success: false, error: 'کوکی این مرورگر پاک شد، اما باطل‌کردن نشست در سرور ناموفق بود؛ ممکن است نشست همچنان فعال باشد' }, { status: 503 })
    : NextResponse.json({ success: true });
  // Always clear the browser credential, even if server-side revocation failed.
  // The response reports that the token may remain usable elsewhere.
  res.cookies.set(sessionCookieName(), '', sessionCookieOptions(0));
  // Clear the legacy identifier cookie too; it is no longer accepted for auth,
  // but may still be present in browsers from the previous implementation.
  res.cookies.set('vakilo_uid', '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return res;
}
