// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { existsSync } from 'fs';

export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const items = await db.mediaAsset.findMany({ orderBy: { slug: 'asc' } });
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const formData = await req.formData();
  const file = formData.get('file') as File;
  const slug = formData.get('slug') as string;
  const filename = formData.get('filename') as string;

  if (!file || !slug || !filename) {
    return NextResponse.json({ error: 'file، slug و filename الزامی است' }, { status: 400 });
  }

  // Determine target directory based on file type
  const ext = path.extname(filename).toLowerCase();
  let targetDir: string;
  if (['.mp3', '.wav', '.ogg', '.m4a'].includes(ext)) {
    targetDir = path.join(process.cwd(), 'public', 'sounds');
  } else if (['.mp4', '.webm', '.mov'].includes(ext)) {
    targetDir = path.join(process.cwd(), 'public', 'assets');
  } else {
    targetDir = path.join(process.cwd(), 'public', 'assets');
  }

  if (!existsSync(targetDir)) {
    await mkdir(targetDir, { recursive: true });
  }

  const filepath = path.join(targetDir, filename);
  const bytes = await file.arrayBuffer();
  await writeFile(filepath, Buffer.from(bytes));

  // Upsert mediaAsset record
  const category = ['.mp3', '.wav', '.ogg', '.m4a'].includes(ext) ? 'audio' : ['.mp4', '.webm', '.mov'].includes(ext) ? 'video' : 'image';
  const existing = await db.mediaAsset.findUnique({ where: { slug } });
  if (existing) {
    await db.mediaAsset.update({ where: { id: existing.id }, data: { filename, category } });
  } else {
    await db.mediaAsset.create({ data: { slug, filename, category } });
  }

  await logAdminAction(check.user.id, check.user.name, 'upload', 'mediaAsset', slug, { filename });
  return NextResponse.json({ success: true, slug, filename, path: filepath.replace(process.cwd(), '') });
}
