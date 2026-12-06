// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkBuilder, logAdminAction } from '@/lib/builder';

// GET: list all users with stats
export async function GET(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const search = searchParams.get('q') || '';
  const sort = searchParams.get('sort') || 'xp'; // xp | level | quizzes | recent

  const orderBy = sort === 'level' ? [{ level: 'desc' as const }]
    : sort === 'quizzes' ? [{ totalQuizzes: 'desc' as const }]
    : sort === 'recent' ? [{ createdAt: 'desc' as const }]
    : [{ xp: 'desc' as const }];

  const where = search ? {
    OR: [
      { name: { contains: search } },
      { email: { contains: search } },
    ],
  } : {};

  const users = await db.user.findMany({
    where,
    orderBy,
    take: 100,
    select: {
      id: true,
      name: true,
      email: true,
      xp: true,
      level: true,
      streak: true,
      totalQuizzes: true,
      totalCorrect: true,
      totalQuestions: true,
      totalLessons: true,
      coins: true,
      isBuilder: true,
      createdAt: true,
      lastActiveDate: true,
      _count: {
        select: {
          quizAttempts: true,
          userBadges: true,
          bookmarks: true,
          userQuestions: true,
        },
      },
    },
  });

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      accuracy: u.totalQuestions > 0 ? Math.round((u.totalCorrect / u.totalQuestions) * 100) : 0,
      quizCount: u._count.quizAttempts,
      badgeCount: u._count.userBadges,
      bookmarkCount: u._count.bookmarks,
      createdQuestionCount: u._count.userQuestions,
    })),
    total: users.length,
  });
}

// POST: update user (grant/revoke builder, modify XP/level/coins, etc.)
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, userId, data } = body;

  if (!userId) return NextResponse.json({ error: 'userId required' }, { status: 400 });

  const targetUser = await db.user.findUnique({ where: { id: userId } });
  if (!targetUser) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  if (action === 'toggle-builder') {
    const updated = await db.user.update({
      where: { id: userId },
      data: { isBuilder: !targetUser.isBuilder },
    });
    await logAdminAction(check.user.id, check.user.name, 'toggle_builder', 'user', userId, { newValue: !targetUser.isBuilder });
    return NextResponse.json({ success: true, isBuilder: updated.isBuilder });
  }

  if (action === 'update-stats') {
    const updated = await db.user.update({
      where: { id: userId },
      data: {
        xp: data.xp !== undefined ? data.xp : undefined,
        level: data.level !== undefined ? data.level : undefined,
        coins: data.coins !== undefined ? data.coins : undefined,
        streak: data.streak !== undefined ? data.streak : undefined,
      },
    });
    await logAdminAction(check.user.id, check.user.name, 'update_user_stats', 'user', userId, data);
    return NextResponse.json({ success: true, user: updated });
  }

  if (action === 'add-xp') {
    const newXp = targetUser.xp + (data.amount || 0);
    const newLevel = Math.floor(Math.sqrt(newXp / 50)) + 1;
    await db.user.update({
      where: { id: userId },
      data: { xp: newXp, level: newLevel },
    });
    await logAdminAction(check.user.id, check.user.name, 'add_xp', 'user', userId, { amount: data.amount });
    return NextResponse.json({ success: true, newXp, newLevel });
  }

  if (action === 'delete') {
    if (userId === check.user.id) {
      return NextResponse.json({ error: 'نمی‌توانید خودتان را حذف کنید' }, { status: 400 });
    }
    await db.user.delete({ where: { id: userId } });
    await logAdminAction(check.user.id, check.user.name, 'delete_user', 'user', userId, { name: targetUser.name });
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
