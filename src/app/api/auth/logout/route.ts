import { NextResponse } from 'next/server';

// POST: logout — clears the session cookie
export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set('vakilo_uid', '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
