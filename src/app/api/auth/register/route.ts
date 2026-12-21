// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import { db } from '@/lib/db';
import { createSessionInTransaction, hashPassword, sessionCookieName, sessionCookieOptions } from '@/lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^(?:\+98|0098|98|0)?9\d{9}$/;

// Normalize Iranian mobile numbers to 09xxxxxxxxx
function normalizePhone(raw: string): string | null {
  const m = raw.replace(/[\s-]/g, '').match(MOBILE_RE);
  if (!m) return null;
  const digits = m[0].replace(/^\+98|^0098|^98/, '0');
  return digits.startsWith('0') ? digits : `0${digits}`;
}

function isUniqueConstraintOn(error: unknown, field: string) {
  if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'P2002') return false;
  const meta = 'meta' in error && typeof error.meta === 'object' && error.meta !== null
    ? error.meta as { target?: unknown }
    : undefined;
  const targets = Array.isArray(meta?.target)
    ? meta.target.filter((target): target is string => typeof target === 'string')
    : typeof meta?.target === 'string' ? [meta.target] : [];
  return targets.some((target) => target.split(/[._]/).includes(field));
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
  if (password.length < 8 || password.length > 72) {
    return NextResponse.json({ error: 'رمز عبور باید بین ۸ تا ۷۲ کاراکتر باشد' }, { status: 400 });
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

  // Fast user-facing checks. The unique DB indexes remain the source of truth
  // under concurrent requests.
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

  // email is required+unique; phone users receive a cryptographically random synthetic email.
  if (!email) {
    email = `u${Date.now().toString(36)}${randomBytes(8).toString('hex')}@phone.vakilo.ir`;
  }

  const passwordHash = hashPassword(password);
  try {
    const { user, token } = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email: email!,
          phone,
          passwordHash,
          role: 'USER',
        },
      });
      const token = await createSessionInTransaction(tx, user.id);
      return { user, token };
    });

    const res = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role },
    });
    res.cookies.set(sessionCookieName(), token, sessionCookieOptions());
    return res;
  } catch (error) {
    if (phone && isUniqueConstraintOn(error, 'phone')) {
      return NextResponse.json({ error: 'این شماره موبایل قبلاً ثبت شده است' }, { status: 409 });
    }
    if (email && isUniqueConstraintOn(error, 'email')) {
      return NextResponse.json({ error: 'این ایمیل قبلاً ثبت شده است' }, { status: 409 });
    }
    console.error('[auth/register] account creation failed', error);
    return NextResponse.json({ error: 'ثبت‌نام انجام نشد؛ دوباره تلاش کن' }, { status: 503 });
  }
}
