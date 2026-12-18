import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { awardXp, bumpStreak, updateMissionProgress, updateLeagueXp } from '@/lib/gamification';

// POST: mark a lesson as read
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { topicId } = body;
  if (!topicId) return NextResponse.json({ error: 'topicId required' }, { status: 400 });
  const allowedLesson = await db.lesson.findUnique({ where: { topicId }, select: { isUserCreated: true } });
  if (!allowedLesson || allowedLesson.isUserCreated) return NextResponse.json({ error: 'lesson not found' }, { status: 404 });

  const existing = await db.topicProgress.findUnique({
    where: { userId_topicId: { userId: user.id, topicId } },
  });

  let isFresh = false;
  if (!existing) {
    await db.topicProgress.create({
      data: { userId: user.id, topicId, isRead: true, readAt: new Date() },
    });
    isFresh = true;
  } else if (!existing.isRead) {
    await db.topicProgress.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: new Date() },
    });
    isFresh = true;
  }

  // Always log lesson time for analytics (even on re-reads), using lesson duration estimate
  let topicSubjectId: string | null = null;
  try {
    const topic = await db.topic.findUnique({
      where: { id: topicId },
      select: { subjectId: true, lesson: { select: { duration: true } } },
    });
    if (topic) {
      topicSubjectId = topic.subjectId;
      const lessonDurationMin = topic.lesson?.duration || 5;
      await db.timeLog.create({
        data: {
          userId: user.id,
          topicId,
          subjectId: topic.subjectId,
          activityType: 'lesson',
          durationSec: Math.max(60, lessonDurationMin * 60),
        },
      });
    }
  } catch {
    // best-effort
  }

  // ===== Gamification =====
  let xpResult: any = null;
  if (isFresh) {
    // Update user totalLessons
    await db.user.update({
      where: { id: user.id },
      data: { totalLessons: { increment: 1 } },
    });

    // Award XP via gamification service
    xpResult = await awardXp(user.id, 'lesson_read');

    // Update mission progress
    await updateMissionProgress(user.id, { type: 'lesson_count', amount: 1 });

    // Bump streak
    await bumpStreak(user.id);

    // Update league XP
    if (xpResult && xpResult.xpEarned > 0) {
      await updateLeagueXp(user.id, xpResult.xpEarned);
    }
  }

  // Get next unread lesson in same subject
  const currentTopic = await db.topic.findUnique({
    where: { id: topicId },
    select: { subjectId: true, order: true },
  });
  if (currentTopic) {
    const nextTopic = await db.topic.findFirst({
      where: {
        subjectId: currentTopic.subjectId,
        order: { gt: currentTopic.order },
        lesson: { is: { isUserCreated: false } },
      },
      orderBy: { order: 'asc' },
      select: { id: true, title: true, lesson: { select: { id: true } } },
    });
    return NextResponse.json({
      success: true,
      xpEarned: xpResult?.xpEarned || 0,
      coinsEarned: xpResult?.coinsEarned || 0,
      leveledUp: xpResult?.leveledUp || false,
      levelUps: xpResult?.levelUps || [],
      achievementsUnlocked: xpResult?.achievementsUnlocked || [],
      nextLesson: nextTopic?.lesson ? { topicId: nextTopic.id, title: nextTopic.title } : null,
    });
  }

  return NextResponse.json({
    success: true,
    xpEarned: 0,
    nextLesson: null,
  });
}
