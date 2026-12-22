// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyPassword, issueSession, sessionCookieName, sessionCookieOptions, PasswordHashCapacityError } from '@/lib/auth';
import { consumeAuthRateLimit } from '@/lib/auth-rate-limit';
import { normalizeIranianPhone } from '@/lib/phone';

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

  const or: Array<Record<string, string>> = [
    { email: identifier.toLowerCase() },
    { email: `${identifier.toLowerCase()}@vakilo.ir` }, // legacy usernames
  ];
  const phone = normalizeIranianPhone(identifier);
  if (phone) or.push({ phone });
  const user = await db.user.findFirst({ where: { OR: or } });

  let throttle;
  try {
    // Use the resolved account ID so accepted aliases share the same bucket.
    throttle = await consumeAuthRateLimit(req, 'login', user?.id ?? '');
  } catch (error) {
    console.error('[auth/login] rate-limit store unavailable', error);
    return NextResponse.json({ error: 'ورود موقتاً در دسترس نیست؛ دوباره تلاش کن' }, { status: 503 });
  }
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'تعداد تلاش‌های ورود زیاد است؛ کمی بعد دوباره امتحان کن' },
      { status: 429, headers: { 'Retry-After': String(throttle.retryAfterSeconds) } },
    );
  }

  if (password.length > 72 && !user) {
    // Bound expensive work for unknown accounts without locking out an existing
    // legacy account whose scrypt hash was made from a longer password.
    return NextResponse.json({ error: 'اطلاعات ورود اشتباه است' }, { status: 401 });
  }

  let passwordValid = false;
  try {
    passwordValid = Boolean(user && await verifyPassword(password, user.passwordHash));
  } catch (error) {
    if (!(error instanceof PasswordHashCapacityError)) throw error;
    return NextResponse.json({ error: 'سرور موقتاً مشغول است؛ کمی بعد دوباره تلاش کن' }, { status: 503 });
  }
  if (!user || !passwordValid) {
    return NextResponse.json({ error: 'اطلاعات ورود اشتباه است' }, { status: 401 });
  }

  const res = NextResponse.json({
    success: true,
    user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
  });
  let token: string;
  try {
    token = await issueSession(user.id, user.passwordHash!);
  } catch (error) {
    if (error instanceof Error && error.message === 'credentials changed') {
      return NextResponse.json({ error: 'اطلاعات ورود اشتباه است' }, { status: 401 });
    }
    throw error;
  }
  res.cookies.set(sessionCookieName(), token, sessionCookieOptions());
  return res;
}
