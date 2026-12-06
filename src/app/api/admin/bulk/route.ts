import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// POST: bulk operations on multiple records
// Body: { type: 'question'|'legal'|'flashcard'|'lesson'|'subject', action: 'delete'|'publish'|'unpublish', ids: string[] }
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { type, action, ids } = body;

  if (!type || !action || !Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: 'type، action و ids (آرایه) الزامی است' }, { status: 400 });
  }

  const modelMap: Record<string, any> = {
    question: db.question,
    legal: db.legalDocument,
    flashcard: db.flashcard,
    lesson: db.topic, // lessons are stored as topics with lesson content
    subject: db.subject,
    achievement: db.achievement,
    mission: db.dailyMission,
    avatar_item: db.avatarItem,
    quote: db.motivationalQuote,
  };

  const model = modelMap[type];
  if (!model) {
    return NextResponse.json({ error: 'نوع نامعتبر' }, { status: 400 });
  }

  try {
    if (action === 'delete') {
      // For lessons, we delete the lesson content but keep the topic
      if (type === 'lesson') {
        // Delete lessons associated with these topic IDs
        const lessons = await db.lesson.findMany({
          where: { topicId: { in: ids } },
          select: { id: true },
        });
        await db.lesson.deleteMany({ where: { id: { in: lessons.map(l => l.id) } } });
        await logAdminAction(check.user.id, check.user.name, 'bulk_delete', 'lesson', undefined, { count: lessons.length });
        return NextResponse.json({ success: true, deletedCount: lessons.length });
      } else {
        const result = await model.deleteMany({ where: { id: { in: ids } } });
        await logAdminAction(check.user.id, check.user.name, 'bulk_delete', type, undefined, { count: result.count });
        return NextResponse.json({ success: true, deletedCount: result.count });
      }
    } else if (action === 'publish') {
      // For exam templates, avatars, missions, quotes, achievements — set isActive/isPublished = true
      const fieldMap: Record<string, string> = {
        exam: 'isPublished',
        avatar_item: 'isSeasonal', // doesn't have isActive, use as proxy
        mission: 'color', // no isActive field
        quote: 'isActive',
        achievement: 'tier', // no isActive
      };
      // For now only support quote (isActive)
      if (type === 'quote') {
        const result = await model.updateMany({ where: { id: { in: ids } }, data: { isActive: true } });
        await logAdminAction(check.user.id, check.user.name, 'bulk_publish', type, undefined, { count: result.count });
        return NextResponse.json({ success: true, updatedCount: result.count });
      } else if (type === 'exam') {
        // exam templates use isPublished
        const result = await db.examTemplate.updateMany({ where: { id: { in: ids } }, data: { isPublished: true } });
        await logAdminAction(check.user.id, check.user.name, 'bulk_publish', 'examTemplate', undefined, { count: result.count });
        return NextResponse.json({ success: true, updatedCount: result.count });
      } else {
        return NextResponse.json({ error: 'عملیات publish برای این نوع پشتیبانی نمی‌شود' }, { status: 400 });
      }
    } else if (action === 'unpublish') {
      if (type === 'quote') {
        const result = await model.updateMany({ where: { id: { in: ids } }, data: { isActive: false } });
        await logAdminAction(check.user.id, check.user.name, 'bulk_unpublish', type, undefined, { count: result.count });
        return NextResponse.json({ success: true, updatedCount: result.count });
      } else if (type === 'exam') {
        const result = await db.examTemplate.updateMany({ where: { id: { in: ids } }, data: { isPublished: false } });
        await logAdminAction(check.user.id, check.user.name, 'bulk_unpublish', 'examTemplate', undefined, { count: result.count });
        return NextResponse.json({ success: true, updatedCount: result.count });
      } else {
        return NextResponse.json({ error: 'عملیات unpublish برای این نوع پشتیبانی نمی‌شود' }, { status: 400 });
      }
    } else {
      return NextResponse.json({ error: 'action نامعتبر (delete|publish|unpublish)' }, { status: 400 });
    }
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
