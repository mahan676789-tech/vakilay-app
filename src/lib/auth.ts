import { db } from '@/lib/db';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

// ---------- Password hashing (scrypt with per-user salt) ----------
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  try {
    const test = scryptSync(password, salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return expected.length === test.length && timingSafeEqual(expected, test);
  } catch {
    return false;
  }
}

// ---------- Session cookie helpers ----------
export const SESSION_COOKIE = 'vakilo_uid';

// Helper to get the current user.
// 1) If a session cookie (vakilo_uid) exists and matches a user → that user.
// 2) Otherwise fall back to the first (default) user, creating it if needed.
export async function getDefaultUser() {
  // Try session cookie (server-side request scope only)
  try {
    const { cookies } = await import('next/headers');
    const store = await cookies();
    const uid = store.get(SESSION_COOKIE)?.value;
    if (uid) {
      const sessionUser = await db.user.findUnique({ where: { id: uid } });
      if (sessionUser) return sessionUser;
    }
  } catch {
    // Not in a request scope (e.g. script) — fall through
  }

  const user = await db.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!user) {
    return db.user.create({
      data: {
        name: 'دانشجوی حقوق',
        email: 'student@hoghousyar.ir',
      },
    });
  }
  return user;
}

const todayStr = () => new Date().toISOString().slice(0, 10);

// Helper to ensure user's streak is updated for today
export async function bumpUserStreak(userId: string) {
  const today = todayStr();
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  if (user.lastActiveDate === today) return user;

  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const newStreak = user.lastActiveDate === yesterday ? user.streak + 1 : 1;
  const updated = await db.user.update({
    where: { id: userId },
    data: { lastActiveDate: today, streak: newStreak },
  });
  return updated;
}

// Helper to add XP, recompute level, and update today's weekly stat
export async function addXp(userId: string, amount: number) {
  if (amount <= 0) return null;
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  const newXp = user.xp + amount;
  const newLevel = Math.floor(Math.sqrt(newXp / 50)) + 1;
  const leveledUp = newLevel > user.level;

  const updated = await db.user.update({
    where: { id: userId },
    data: {
      xp: newXp,
      level: newLevel,
      coins: { increment: Math.floor(amount / 5) },
    },
  });

  // Update today's weekly stat
  await updateWeeklyStat(userId, { xpEarned: amount });

  return { ...updated, leveledUp };
}

// Update weekly stat for today
export async function updateWeeklyStat(
  userId: string,
  data: { xpEarned?: number; quizzesTaken?: number; correctCount?: number; questionsAns?: number; lessonsRead?: number },
) {
  const today = todayStr();
  const existing = await db.weeklyStat.findUnique({
    where: { userId_date: { userId, date: today } },
  });
  if (existing) {
    return db.weeklyStat.update({
      where: { id: existing.id },
      data: {
        xpEarned: { increment: data.xpEarned || 0 },
        quizzesTaken: { increment: data.quizzesTaken || 0 },
        correctCount: { increment: data.correctCount || 0 },
        questionsAns: { increment: data.questionsAns || 0 },
        lessonsRead: { increment: data.lessonsRead || 0 },
      },
    });
  }
  return db.weeklyStat.create({
    data: {
      userId,
      date: today,
      xpEarned: data.xpEarned || 0,
      quizzesTaken: data.quizzesTaken || 0,
      correctCount: data.correctCount || 0,
      questionsAns: data.questionsAns || 0,
      lessonsRead: data.lessonsRead || 0,
    },
  });
}

// Update user mission progress based on activity type
export async function updateMissionProgress(
  userId: string,
  event: { type: string; amount: number },
) {
  const today = todayStr();
  const missions = await db.dailyMission.findMany({
    where: { type: event.type },
  });
  for (const m of missions) {
    const existing = await db.userMission.findUnique({
      where: {
        userId_missionId_date: { userId, missionId: m.id, date: today },
      },
    });
    if (!existing || existing.completed) continue;
    const newProgress = Math.min(m.target, existing.progress + event.amount);
    const newlyCompleted = newProgress >= m.target && !existing.completed;
    await db.userMission.update({
      where: { id: existing.id },
      data: {
        progress: newProgress,
        completed: newlyCompleted,
        claimedAt: newlyCompleted ? new Date() : null,
      },
    });
  }
}

export function xpForLevel(level: number) {
  return Math.pow(level - 1, 2) * 50;
}

export function levelProgress(xp: number, level: number) {
  const baseXp = xpForLevel(level);
  const nextXp = xpForLevel(level + 1);
  const progress = (xp - baseXp) / (nextXp - baseXp);
  return Math.max(0, Math.min(1, progress));
}

// Get subject mastery level based on overall correct rate across topics
export function getMasteryTier(mastery: number): { label: string; tier: string; color: string } {
  if (mastery >= 90) return { label: 'استاد', tier: 'master', color: 'amber' };
  if (mastery >= 70) return { label: 'متخصص', tier: 'expert', color: 'violet' };
  if (mastery >= 50) return { label: 'ماهر', tier: 'skilled', color: 'sky' };
  if (mastery >= 25) return { label: 'آموزش‌پذیر', tier: 'apprentice', color: 'emerald' };
  return { label: 'مبتدی', tier: 'novice', color: 'slate' };
}
