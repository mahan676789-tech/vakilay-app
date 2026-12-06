import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// POST: update user's name
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { name } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 30) {
    return NextResponse.json({ error: 'invalid name' }, { status: 400 });
  }

  const updated = await db.user.update({
    where: { id: user.id },
    data: { name: name.trim() },
    select: { id: true, name: true },
  });

  return NextResponse.json({ success: true, name: updated.name });
}
