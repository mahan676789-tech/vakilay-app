import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';
import { SESSION_COOKIE } from '@/lib/auth';

// POST: continue as guest (creates a guest account + session)
export async function POST() {
  const suffix = `${Date.now().toString(36)}${randomBytes(3).toString('hex')}`;
  const user = await db.user.create({
    data: {
      name: 'مهمان',
      email: `guest-${suffix}@guest.vakilo.ir`,
      role: 'GUEST',
    },
  });

  const res = NextResponse.json({
    success: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
  res.cookies.set(SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
