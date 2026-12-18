import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';
import { issueSession, sessionCookieName, sessionCookieOptions } from '@/lib/auth';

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
  const token = await issueSession(user.id);
  res.cookies.set(sessionCookieName(), token, sessionCookieOptions());
  return res;
}
