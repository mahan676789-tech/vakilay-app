// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword, issueSession, sessionCookieName, sessionCookieOptions } from '@/lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^(?:\+98|0098|98|0)?9\d{9}$/;

// Normalize Iranian mobile numbers to 09xxxxxxxxx
function normalizePhone(raw: string): string | null {
  const m = raw.replace(/[\s-]/g, '').match(MOBILE_RE);
  if (!m) return null;
  const digits = m[0].replace(/^\+98|^0098|^98/, '0');
  return digits.startsWith('0') ? digits : `0${digits}`;
}

// POST: register a new account
// identifier = شماره موبایل ایرانی OR ایمیل (English username no longer required)
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const identifier = typeof (body.identifier ?? body.username) === 'string'
    ? String(body.identifier ?? body.username).trim()
    : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 30) {
    return NextResponse.json({ error: 'نام باید بین ۲ تا ۳۰ حرف باشد' }, { status: 400 });
  }
  if (password.length < 4) {
    return NextResponse.json({ error: 'رمز عبور باید حداقل ۴ کاراکتر باشد' }, { status: 400 });
  }

  let email: string | null = null;
  let phone: string | null = null;

  if (identifier.includes('@')) {
    if (!EMAIL_RE.test(identifier)) {
      return NextResponse.json({ error: 'ایمیل واردشده معتبر نیست' }, { status: 400 });
    }
    email = identifier.toLowerCase();
  } else {
    phone = normalizePhone(identifier);
    if (!phone) {
      return NextResponse.json(
        { error: 'شماره موبایل را به صورت ۰۹xxxxxxxxx وارد کن یا ایمیل بده' },
        { status: 400 },
      );
    }
  }

  // Uniqueness checks
  if (phone) {
    const byPhone = await db.user.findFirst({ where: { phone } });
    if (byPhone) {
      return NextResponse.json({ error: 'این شماره موبایل قبلاً ثبت شده است' }, { status: 409 });
    }
  }
  if (email) {
    const byEmail = await db.user.findUnique({ where: { email } });
    if (byEmail) {
      return NextResponse.json({ error: 'این ایمیل قبلاً ثبت شده است' }, { status: 409 });
    }
  }

  // email column is unique+required: phone users get a synthetic email
  if (!email) {
    const suffix = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    email = `u${suffix}@phone.vakilo.ir`;
  }

  const user = await db.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash: hashPassword(password),
      role: 'USER',
    },
  });

  const res = NextResponse.json({
    success: true,
    user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
  });
  const token = await issueSession(user.id);
  res.cookies.set(sessionCookieName(), token, sessionCookieOptions());
  return res;
}
