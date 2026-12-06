// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, verifyPassword, SESSION_COOKIE } from '@/lib/auth';

const MOBILE_RE = /^(?:\+98|0098|98|0)?9\d{9}$/;

function normalizePhone(raw: string): string | null {
  const m = raw.replace(/[\s-]/g, '').match(MOBILE_RE);
  if (!m) return null;
  const digits = m[0].replace(/^\+98|^0098|^98/, '0');
  return digits.startsWith('0') ? digits : `0${digits}`;
}

// POST: login with موبایل / ایمیل / نام کاربری قدیمی + رمز عبور
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const identifier = typeof (body.identifier ?? body.username) === 'string'
    ? String(body.identifier ?? body.username).trim()
    : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!identifier || !password) {
    return NextResponse.json({ error: 'شماره/ایمیل و رمز عبور الزامی است' }, { status: 400 });
  }

  // Also ensure a default user exists for fallback scenarios
  await getDefaultUser();

  const or: Array<Record<string, string>> = [
    { email: identifier.toLowerCase() },
    { email: `${identifier.toLowerCase()}@vakilo.ir` }, // legacy usernames
  ];
  const phone = normalizePhone(identifier);
  if (phone) or.push({ phone });

  const user = await db.user.findFirst({ where: { OR: or } });

  if (!user || !verifyPassword(password, user.passwordHash)) {
    return NextResponse.json({ error: 'اطلاعات ورود اشتباه است' }, { status: 401 });
  }

  const res = NextResponse.json({
    success: true,
    user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
  });
  res.cookies.set(SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return res;
}
