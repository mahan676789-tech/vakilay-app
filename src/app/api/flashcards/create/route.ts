import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// POST: create a new flashcard (personal or global by admin)
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { front, back, subjectId, isGlobal } = body;

  if (!front || !back) {
    return NextResponse.json({ error: 'front and back required' }, { status: 400 });
  }

  if (front.length < 2 || back.length < 2) {
    return NextResponse.json({ error: 'محتوای کارت خیلی کوتاه است' }, { status: 400 });
  }

  const card = await db.flashcard.create({
    data: {
      userId: user.id,
      subjectId: subjectId || null,
      front,
      back,
      isGlobal: isGlobal && user.isBuilder ? true : false,
    },
  });

  return NextResponse.json({ success: true, card });
}
