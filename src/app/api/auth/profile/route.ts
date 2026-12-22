// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser, getSessionToken, getSessionTokenHash, hashPassword, verifyPassword, PasswordHashCapacityError } from '@/lib/auth';

// PATCH: update current user's profile (name and/or password)
export async function PATCH(req: Request) {
  const user = await getDefaultUser();
  if (!user) {
    return NextResponse.json({ error: 'ابتدا وارد حسابت شو' }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const data: { name?: string; passwordHash?: string } = {};

  // --- Name change ---
  if (typeof body.name === 'string' && body.name.trim()) {
    const name = body.name.trim();
    if (name.length < 2 || name.length > 30) {
      return NextResponse.json({ error: 'نام باید بین ۲ تا ۳۰ حرف باشد' }, { status: 400 });
    }
    data.name = name;
  }

  // --- Password change ---
  if (typeof body.newPassword === 'string' && body.newPassword.length > 0) {
    const newPassword = body.newPassword;
    if (newPassword.length < 8 || newPassword.length > 72) {
      return NextResponse.json({ error: 'رمز جدید باید بین ۸ تا ۷۲ کاراکتر باشد' }, { status: 400 });
    }
    if (user.passwordHash) {
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      if (!currentPassword) {
        return NextResponse.json({ error: 'رمز عبور فعلی را وارد کن' }, { status: 400 });
      }
      let currentPasswordValid = false;
      try {
        currentPasswordValid = await verifyPassword(currentPassword, user.passwordHash);
      } catch (error) {
        if (!(error instanceof PasswordHashCapacityError)) throw error;
        return NextResponse.json({ error: 'سرور موقتاً مشغول است؛ کمی بعد دوباره تلاش کن' }, { status: 503 });
      }
      if (!currentPasswordValid) {
        return NextResponse.json({ error: 'رمز عبور فعلی اشتباه است' }, { status: 401 });
      }
    }
    try {
      data.passwordHash = await hashPassword(newPassword);
    } catch (error) {
      console.error('[auth/profile] password hashing unavailable', error);
      return NextResponse.json({ error: 'تغییر رمز موقتاً شلوغ است؛ کمی بعد تلاش کن' }, { status: 503 });
    }
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'چیزی برای تغییر ارسال نشد' }, { status: 400 });
  }

  // Password changes and revocation commit together. Keep this verified session
  // so the current UI remains authenticated; revoke every other device.
  const currentToken = data.passwordHash ? await getSessionToken() : null;
  const currentTokenHash = currentToken ? getSessionTokenHash(currentToken) : null;
  let updated;
  try {
    updated = data.passwordHash
      ? await db.$transaction(async (tx) => {
          const changed = await tx.user.updateMany({
            where: { id: user.id, passwordHash: user.passwordHash },
            data,
          });
          if (changed.count !== 1) throw new Error('password changed concurrently');
          const result = await tx.user.findUnique({ where: { id: user.id } });
          if (!result) throw new Error('user disappeared during password change');
          await tx.authSession.deleteMany({
            where: {
              userId: user.id,
              ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
            },
          });
          return result;
        })
      : await db.user.update({ where: { id: user.id }, data });
  } catch (error) {
    if (error instanceof Error && error.message === 'password changed concurrently') {
      return NextResponse.json({ error: 'رمز عبور هم‌زمان تغییر کرد؛ دوباره وارد شو و تلاش کن' }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({
    success: true,
    user: { id: updated.id, name: updated.name, email: updated.email, phone: updated.phone, role: updated.role },
  });
}
