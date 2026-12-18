import { NextResponse } from 'next/server';
import { getSessionToken, revokeSession, sessionCookieName, sessionCookieOptions } from '@/lib/auth';

export async function POST() {
  const token = await getSessionToken();
  await revokeSession(token);
  const res = NextResponse.json({ success: true });
  res.cookies.set(sessionCookieName(), '', sessionCookieOptions(0));
  return res;
}
