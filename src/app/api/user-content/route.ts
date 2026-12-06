// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// GET: list user's personal content
export async function GET(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'lessons';

  let items: any[] = [];

  if (type === 'lessons') {
    items = await db.lesson.findMany({
      where: { isUserCreated: true, createdById: user.id },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });
  } else if (type === 'questions') {
    items = await db.question.findMany({
      where: { isUserCreated: true, createdById: user.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  } else if (type === 'flashcards') {
    items = await db.flashcard.findMany({
      where: { userId: user.id, isGlobal: false, isUserCreated: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  return NextResponse.json({ items });
}

// POST: save/update/submit content
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { action, type, data, id } = body;

  if (action === 'save') {
    if (type === 'lessons') {
      if (id) {
        const updated = await db.lesson.updateMany({ where: { id, createdById: user.id }, data: { title: data.title, content: data.content } });
        return NextResponse.json({ success: true, id });
      }
      // Create - need a topic; find or create a "user lessons" topic
      let topic = await db.topic.findFirst({ where: { title: 'درس‌نامه‌های من' } });
      if (!topic) {
        const firstSubject = await db.subject.findFirst();
        if (!firstSubject) return NextResponse.json({ error: 'no subject' }, { status: 400 });
        topic = await db.topic.create({ data: { subjectId: firstSubject.id, title: 'درس‌نامه‌های من', description: 'درس‌نامه‌های شخصی کاربر' } });
      }
      const created = await db.lesson.create({
        data: { topicId: topic.id, title: data.title, content: data.content, isUserCreated: true, createdById: user.id, status: 'draft' } as any,
      });
      return NextResponse.json({ success: true, id: created.id });
    }
    if (type === 'questions') {
      if (id) {
        await db.question.updateMany({ where: { id, createdById: user.id }, data: { stem: data.stem, choice1: data.choice1, choice2: data.choice2, choice3: data.choice3, choice4: data.choice4, correctChoice: data.correctChoice, explanation: data.explanation } });
        return NextResponse.json({ success: true, id });
      }
      let topic = await db.topic.findFirst({ where: { title: 'سوالات من' } });
      if (!topic) {
        const firstSubject = await db.subject.findFirst();
        if (!firstSubject) return NextResponse.json({ error: 'no subject' }, { status: 400 });
        topic = await db.topic.create({ data: { subjectId: firstSubject.id, title: 'سوالات من', description: 'سوالات شخصی کاربر' } });
      }
      const created = await db.question.create({
        data: { topicId: topic.id, stem: data.stem, choice1: data.choice1, choice2: data.choice2, choice3: data.choice3, choice4: data.choice4, correctChoice: data.correctChoice, explanation: data.explanation, isUserCreated: true, createdById: user.id } as any,
      });
      return NextResponse.json({ success: true, id: created.id });
    }
    if (type === 'flashcards') {
      if (id) {
        await db.flashcard.updateMany({ where: { id, userId: user.id }, data: { front: data.front, back: data.back } });
        return NextResponse.json({ success: true, id });
      }
      const created = await db.flashcard.create({
        data: { userId: user.id, front: data.front, back: data.back, isGlobal: false, isUserCreated: true } as any,
      });
      return NextResponse.json({ success: true, id: created.id });
    }
  }

  if (action === 'submit') {
    // Mark as pending review
    if (type === 'lessons') {
      await db.lesson.updateMany({ where: { id, createdById: user.id }, data: { status: 'submitted' } as any });
    } else if (type === 'questions') {
      await db.question.updateMany({ where: { id, createdById: user.id }, data: { status: 'submitted' } as any });
    } else if (type === 'flashcards') {
      await db.flashcard.updateMany({ where: { id, userId: user.id }, data: { status: 'submitted' } as any });
    }
    // Log activity
    await db.activity.create({
      data: { userId: user.id, type: 'badge', title: `محتوا برای بررسی ارسال شد (${type})`, detail: null, xp: 0 },
    }).catch(() => {});
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}

// DELETE: remove user content
export async function DELETE(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { id, type } = body;

  if (type === 'lessons') {
    await db.lesson.deleteMany({ where: { id, createdById: user.id } });
  } else if (type === 'questions') {
    await db.question.deleteMany({ where: { id, createdById: user.id } });
  } else if (type === 'flashcards') {
    await db.flashcard.deleteMany({ where: { id, userId: user.id } });
  }

  return NextResponse.json({ success: true });
}
