import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// POST: update about-us content
export async function POST(req: Request) {
  const auth = await checkAdmin();
  if ('error' in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const body = await req.json().catch(() => ({}));
  const { mission, vision, team, features, contact, version } = body;

  const updates: Array<{ key: string; value: string; description: string }> = [];
  if (typeof mission === 'string') updates.push({ key: 'about_mission', value: mission, description: 'ماموریت صفحه درباره ما' });
  if (typeof vision === 'string') updates.push({ key: 'about_vision', value: vision, description: 'چشم‌انداز صفحه درباره ما' });
  if (Array.isArray(team)) updates.push({ key: 'about_team', value: JSON.stringify(team), description: 'تیم سازنده' });
  if (Array.isArray(features)) updates.push({ key: 'about_features', value: JSON.stringify(features), description: 'امکانات' });
  if (typeof contact === 'string') updates.push({ key: 'about_contact', value: contact, description: 'راه ارتباطی' });
  if (typeof version === 'string') updates.push({ key: 'about_version', value: version, description: 'نسخه' });

  for (const u of updates) {
    const existing = await db.appConfig.findUnique({ where: { key: u.key } });
    if (existing) {
      await db.appConfig.update({ where: { key: u.key }, data: { value: u.value, description: u.description } });
    } else {
      await db.appConfig.create({ data: { key: u.key, value: u.value, description: u.description } });
    }
  }

  for (const update of updates) {
    await logAdminAction(auth.user.id, auth.user.name, 'update', 'appConfig', update.key, { key: update.key });
  }
  return NextResponse.json({ success: true, updated: updates.length });
}
