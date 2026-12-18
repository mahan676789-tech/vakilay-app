// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: list all theme presets + active theme
export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const presets = await db.themePreset.findMany({ orderBy: { createdAt: 'asc' } });

  // Ensure default "dark-luxury-gold" preset exists
  const defaultSlug = 'dark-luxury-gold';
  if (!presets.find(p => p.slug === defaultSlug)) {
    const defaultTokens = JSON.stringify({
      '--background': '#09090B',
      '--foreground': '#E4E4E7',
      '--card': '#0F0F12',
      '--primary': '#B7A6F6',
      '--accent': '#C4B5F9',
      '--owl-blue': '#9C8BF0',
      '--muted-foreground': '#8B8B93',
      '--destructive': '#E74C3C',
    });
    const created = await db.themePreset.create({
      data: {
        slug: defaultSlug,
        name: 'دارک لوکس طالیی (پیش‌فرض)',
        tokens: defaultTokens,
        isActive: presets.length === 0, // first one becomes active
      },
    });
    presets.push(created);
  }

  // Re-sort: active first
  presets.sort((a, b) => (b.isActive ? 1 : 0) - (a.isActive ? 1 : 0));

  return NextResponse.json({
    presets: presets.map(p => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      tokens: JSON.parse(p.tokens),
      isActive: p.isActive,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
  });
}

// POST: create new theme preset
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { slug, name, tokens } = body;

  if (!slug || !name || !tokens) {
    return NextResponse.json({ error: 'slug، name و tokens الزامی است' }, { status: 400 });
  }

  try {
    const preset = await db.themePreset.create({
      data: {
        slug,
        name,
        tokens: JSON.stringify(tokens),
        isActive: false,
      },
    });
    await logAdminAction(check.user.id, check.user.name, 'create', 'themePreset', preset.id, { name });
    return NextResponse.json({ success: true, item: preset });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// PUT: update theme (also activate if isActive=true)
export async function PUT(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id, name, tokens, isActive } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  // If activating this theme, deactivate all others
  if (isActive) {
    await db.themePreset.updateMany({ data: { isActive: false } });
    // Also save to AppConfig so the app reads it on next load
    if (tokens) {
      const tokensStr = typeof tokens === 'string' ? tokens : JSON.stringify(tokens);
      const existing = await db.appConfig.findUnique({ where: { key: 'active_theme' } });
      if (existing) {
        await db.appConfig.update({ where: { id: existing.id }, data: { value: tokensStr } });
      } else {
        await db.appConfig.create({ data: { key: 'active_theme', value: tokensStr, description: 'Active theme tokens (JSON)' } });
      }
    }
  }

  try {
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (tokens !== undefined) data.tokens = typeof tokens === 'string' ? tokens : JSON.stringify(tokens);
    if (isActive !== undefined) data.isActive = isActive;

    const preset = await db.themePreset.update({ where: { id }, data });
    await logAdminAction(check.user.id, check.user.name, 'update', 'themePreset', id, { name, isActive });
    return NextResponse.json({ success: true, item: preset });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}

// DELETE: delete theme (cannot delete default or active)
export async function DELETE(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { id } = body;
  if (!id) return NextResponse.json({ error: 'id الزامی است' }, { status: 400 });

  const preset = await db.themePreset.findUnique({ where: { id } });
  if (!preset) return NextResponse.json({ error: 'یافت نشد' }, { status: 404 });
  if (preset.slug === 'dark-luxury-gold') return NextResponse.json({ error: 'مت پیش‌فرض قابل حذف نیست' }, { status: 400 });
  if (preset.isActive) return NextResponse.json({ error: 'مت فعال قابل حذف نیست — ابتدا مت دیگری را فعال کنید' }, { status: 400 });

  try {
    await db.themePreset.delete({ where: { id } });
    await logAdminAction(check.user.id, check.user.name, 'delete', 'themePreset', id);
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
