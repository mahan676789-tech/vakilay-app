// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkAdmin, logAdminAction } from '@/lib/admin';

// GET: backup entire database as JSON
export async function GET() {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const tables = [
    'user', 'subject', 'topic', 'lesson', 'question', 'quizAttempt', 'userAnswer',
    'topicProgress', 'badge', 'userBadge', 'activity', 'dailyChallenge',
    'leaderboardEntry', 'dailyMission', 'userMission', 'questionBookmark',
    'lessonNote', 'weeklyStat', 'reviewItem', 'battleRoom', 'battleParticipant',
    'userQuestion', 'questionVote', 'legalDocument', 'timeLog', 'announcement',
    'customQuiz', 'adminLog', 'flashcard', 'studySession', 'examTemplate',
    'examAttempt', 'examAnswer', 'studyPlan', 'planItem', 'achievement',
    'userAchievement', 'leagueStanding', 'avatarItem', 'userAvatarItem',
    'appConfig', 'unit', 'unitItem', 'activityLog', 'bookmark',
    'questionReport', 'motivationalQuote', 'notification', 'themePreset', 'mediaAsset',
  ];

  const backup: Record<string, any> = {};
  for (const table of tables) {
    try {
      // @ts-ignore - dynamic model access
      const rows = await (db as any)[table].findMany();
      backup[table] = rows;
    } catch (e) {
      // Skip tables that don't exist or error
      backup[table] = [];
    }
  }

  const payload = {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    exportedBy: check.user.name,
    tables: Object.keys(backup),
    data: backup,
  };

  await logAdminAction(check.user.id, check.user.name, 'backup', 'database', undefined, { tables: payload.tables.length });

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="vakilo-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}

// POST: restore database from JSON backup
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { data } = body;

  if (!data || typeof data !== 'object') {
    return NextResponse.json({ error: 'invalid backup format' }, { status: 400 });
  }

  const restored: Record<string, number> = {};
  let totalRestored = 0;

  // Restore each table — order matters for foreign keys
  const restoreOrder = [
    'appConfig', 'user', 'subject', 'topic', 'lesson', 'legalDocument',
    'question', 'badge', 'achievement', 'dailyMission', 'avatarItem',
    'themePreset', 'mediaAsset', 'motivationalQuote',
    // ... (other tables can be added but most have relations)
  ];

  for (const table of restoreOrder) {
    const rows = data[table];
    if (!Array.isArray(rows)) continue;
    try {
      // @ts-ignore
      await (db as any)[table].deleteMany({});
      if (rows.length > 0) {
        // @ts-ignore
        await (db as any)[table].createMany({ data: rows.map((r: any) => {
          // Strip relational fields (objects/arrays)
          const clean: any = {};
          for (const [k, v] of Object.entries(r)) {
            if (v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) continue;
            clean[k] = v;
          }
          return clean;
        }) });
      }
      restored[table] = rows.length;
      totalRestored += rows.length;
    } catch (e: any) {
      restored[table] = -1; // error
    }
  }

  await logAdminAction(check.user.id, check.user.name, 'restore', 'database', undefined, { totalRestored });

  return NextResponse.json({
    success: true,
    restored,
    totalRestored,
  });
}
