// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: list users
export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') || '';
  const role = searchParams.get('role') || '';
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = Math.min(100, parseInt(searchParams.get('pageSize') || '20', 10));

  const where: any = {};
  if (q) where.OR = [{ name: { contains: q } }, { email: { contains: q } }];
  if (role) where.role = role;

  const [items, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true, name: true, email: true, role: true, isBuilder: true,
        xp: true, level: true, coins: true, hearts: true, streak: true,
        freezeCount: true, lastActiveDate: true, createdAt: true,
        totalQuizzes: true, totalCorrect: true, totalQuestions: true, totalLessons: true,
      },
    }),
    db.user.count({ where }),
  ]);

  return NextResponse.json({ items, total, page, pageSize });
}

// PUT: update user (role, coins, hearts, streak, isBuilder)
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  // Only allow specific fields
  const allowed = ['role', 'isBuilder', 'coins', 'hearts', 'streak', 'freezeCount', 'xp', 'level', 'maxHearts'];
  const cleanData: any = {};
  for (const key of allowed) {
    if (data[key] !== undefined) cleanData[key] = data[key];
  }

  try {
    const user = await db.user.update({ where: { id }, data: cleanData, select: { id: true, name: true } });
    await logAdminAction(check.user.id, check.user.name, 'update', 'user', id, cleanData);
    return NextResponse.json({ success: true, item: user });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
