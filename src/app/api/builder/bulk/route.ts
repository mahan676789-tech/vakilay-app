import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkBuilder, logAdminAction } from '@/lib/builder';

// POST: bulk operations on questions
export async function POST(req: Request) {
  const check = await checkBuilder();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { action, ids, data } = body;

  if (!Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: 'ids array required' }, { status: 400 });
  }

  if (action === 'delete') {
    const result = await db.question.deleteMany({ where: { id: { in: ids } } });
    await logAdminAction(check.user.id, check.user.name, 'bulk_delete_questions', 'question', undefined, { count: result.count });
    return NextResponse.json({ success: true, deleted: result.count });
  }

  if (action === 'update-difficulty') {
    const result = await db.question.updateMany({
      where: { id: { in: ids } },
      data: { difficulty: data.difficulty },
    });
    await logAdminAction(check.user.id, check.user.name, 'bulk_update_difficulty', 'question', undefined, { count: result.count, difficulty: data.difficulty });
    return NextResponse.json({ success: true, updated: result.count });
  }

  if (action === 'update-topic') {
    const result = await db.question.updateMany({
      where: { id: { in: ids } },
      data: { topicId: data.topicId },
    });
    await logAdminAction(check.user.id, check.user.name, 'bulk_update_topic', 'question', undefined, { count: result.count, topicId: data.topicId });
    return NextResponse.json({ success: true, updated: result.count });
  }

  if (action === 'add-tag') {
    // Get all questions, append tag
    const questions = await db.question.findMany({
      where: { id: { in: ids } },
      select: { id: true, tags: true },
    });
    let updated = 0;
    for (const q of questions) {
      const existingTags = q.tags ? q.tags.split(',').map((t: string) => t.trim()) : [];
      if (!existingTags.includes(data.tag)) {
        existingTags.push(data.tag);
        await db.question.update({
          where: { id: q.id },
          data: { tags: existingTags.join(',') },
        });
        updated++;
      }
    }
    await logAdminAction(check.user.id, check.user.name, 'bulk_add_tag', 'question', undefined, { count: updated, tag: data.tag });
    return NextResponse.json({ success: true, updated });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}
