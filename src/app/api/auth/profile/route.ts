// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashPassword, verifyPassword, getDefaultUser } from '@/lib/auth';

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
    if (newPassword.length < 4) {
      return NextResponse.json({ error: 'رمز جدید باید حداقل ۴ کاراکتر باشد' }, { status: 400 });
    }
    if (user.passwordHash) {
      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      if (!currentPassword) {
        return NextResponse.json({ error: 'رمز عبور فعلی را وارد کن' }, { status: 400 });
      }
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        return NextResponse.json({ error: 'رمز عبور فعلی اشتباه است' }, { status: 401 });
      }
    }
    data.passwordHash = hashPassword(newPassword);
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: 'چیزی برای تغییر ارسال نشد' }, { status: 400 });
  }

  // Password changes and revocation commit together. The current device must log in again.
  const updated = data.passwordHash
    ? await db.$transaction(async (tx) => {
        const result = await tx.user.update({ where: { id: user.id }, data });
        await tx.authSession.deleteMany({ where: { userId: user.id } });
        return result;
      })
    : await db.user.update({ where: { id: user.id }, data });

  return NextResponse.json({
    success: true,
    user: { id: updated.id, name: updated.name, email: updated.email, phone: updated.phone, role: updated.role },
  });
}
