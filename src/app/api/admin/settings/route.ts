// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: all AppConfig entries grouped by category
export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const configs = await db.appConfig.findMany({ orderBy: { key: 'asc' } });

  const grouped: Record<string, any[]> = {};
  for (const c of configs) {
    let category = 'عمومی';
    if (c.key.startsWith('xp_') || c.key.startsWith('coin_') || c.key.startsWith('hearts_') || c.key.startsWith('streak_') || c.key.startsWith('daily_missions_') || c.key.startsWith('league_')) {
      category = 'گیمیفیکیشن';
    } else if (c.key.startsWith('exam_')) {
      category = 'آزمون';
    } else if (c.key.startsWith('question_')) {
      category = 'محتوا';
    } else if (c.key.includes('sound') || c.key.includes('vibration') || c.key.includes('confetti') || c.key.includes('splash')) {
      category = 'جلوه‌ها';
    }
    if (!grouped[category]) grouped[category] = [];
    grouped[category].push(c);
  }

  return NextResponse.json({ grouped, all: configs });
}

// PUT: update a single config value
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { key, value, description } = body;
  if (!key) return NextResponse.json({ error: 'key الزامی است' }, { status: 400 });

  const existing = await db.appConfig.findUnique({ where: { key } });
  let config;
  if (existing) {
    config = await db.appConfig.update({
      where: { id: existing.id },
      data: { value: String(value), description: description ?? existing.description },
    });
  } else {
    config = await db.appConfig.create({
      data: { key, value: String(value), description: description || null },
    });
  }
  await logAdminAction(check.user.id, check.user.name, 'update', 'appConfig', key, { value });
  return NextResponse.json({ success: true, item: config });
}

// POST: bulk update
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { items } = body;
  if (!Array.isArray(items)) return NextResponse.json({ error: 'items باید آرایه باشد' }, { status: 400 });

  for (const item of items) {
    const existing = await db.appConfig.findUnique({ where: { key: item.key } });
    if (existing) {
      await db.appConfig.update({
        where: { id: existing.id },
        data: { value: String(item.value), description: item.description ?? existing.description },
      });
    } else {
      await db.appConfig.create({
        data: { key: item.key, value: String(item.value), description: item.description || null },
      });
    }
  }
  await logAdminAction(check.user.id, check.user.name, 'bulk_update', 'appConfig', undefined, { count: items.length });
  return NextResponse.json({ success: true, count: items.length });
}
