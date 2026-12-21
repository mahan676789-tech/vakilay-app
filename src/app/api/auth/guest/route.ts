import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';
import { createSessionInTransaction, sessionCookieName, sessionCookieOptions } from '@/lib/auth';
import { consumeAuthRateLimit } from '@/lib/auth-rate-limit';

// POST: continue as guest (creates a guest account + session)
export async function POST(req: Request) {
  let throttle;
  try {
    throttle = await consumeAuthRateLimit(req, 'guest');
  } catch (error) {
    console.error('[auth/guest] rate-limit store unavailable', error);
    return NextResponse.json({ error: 'ساخت حساب مهمان موقتاً در دسترس نیست' }, { status: 503 });
  }
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: 'تعداد حساب‌های مهمان زیاد است؛ کمی بعد دوباره تلاش کن' },
      { status: 429, headers: { 'Retry-After': String(throttle.retryAfterSeconds) } },
    );
  }

  const email = `guest-${randomBytes(16).toString('hex')}@guest.vakilo.ir`;

  try {
    const { user, token } = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: 'مهمان',
          email,
          role: 'GUEST',
        },
      });
      const token = await createSessionInTransaction(tx, user.id);
      return { user, token };
    });

    const res = NextResponse.json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
    res.cookies.set(sessionCookieName(), token, sessionCookieOptions());
    return res;
  } catch (error) {
    // The user row and session are in one transaction, so a failed session
    // insert cannot leave an un-authenticated guest behind.
    console.error('[auth/guest] account creation failed', error);
    return NextResponse.json({ error: 'ساخت حساب مهمان ممکن نشد؛ دوباره تلاش کن' }, { status: 503 });
  }
}
