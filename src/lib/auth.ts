import { COINS_ENABLED } from '@/lib/xp-config';
import { db } from '@/lib/db';
import type { Prisma } from '@prisma/client';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// scrypt is asynchronous and bounded: no synchronous CPU work on the request
// event loop, at most four active jobs, and a finite queue against CPU/memory DoS.
const SCRYPT_CONCURRENCY = 2;
const SCRYPT_QUEUE_LIMIT = 8;
export class PasswordHashCapacityError extends Error {
  constructor() { super('password hashing capacity reached'); this.name = 'PasswordHashCapacityError'; }
}
const scryptWaiters: Array<() => void> = [];
let activeScrypt = 0;

function deriveScrypt(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const start = () => {
      activeScrypt += 1;
      scrypt(password, salt, 64, { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => {
        activeScrypt -= 1;
        const next = scryptWaiters.shift();
        if (next) next();
        if (error) reject(error);
        else resolve(key as Buffer);
      });
    };
    if (activeScrypt < SCRYPT_CONCURRENCY) {
      start();
      return;
    }
    if (scryptWaiters.length >= SCRYPT_QUEUE_LIMIT) {
      reject(new PasswordHashCapacityError());
      return;
    }
    scryptWaiters.push(start);
  });
}

// ---------- Password hashing (async scrypt with per-user salt) ----------
export async function hashPassword(password: string): Promise<string> {
  if (password.length > 72) throw new Error('password too long');
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveScrypt(password, salt);
  return `${salt}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  // Do not apply the new-password length policy to verification: legacy scrypt
  // hashes were created from longer inputs and must remain usable for login.
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  try {
    const test = await deriveScrypt(password, salt);
    const expected = Buffer.from(hash, 'hex');
    return expected.length === test.length && timingSafeEqual(expected, test);
  } catch (error) {
    if (error instanceof PasswordHashCapacityError) throw error;
    return false;
  }
}

// A legacy user ID is never a valid bearer credential.
export const SESSION_COOKIE = '__Host-vakilo_session';
const SESSION_SECONDS = 60 * 60 * 24 * 365;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/; // 32 CSPRNG bytes in canonical base64url
const SESSION_CLEANUP_INTERVAL = 5 * 60 * 1000;
let lastSessionCleanupAt = 0;

export async function cleanupExpiredSessions() {
  const nowMs = Date.now();
  if (nowMs - lastSessionCleanupAt < SESSION_CLEANUP_INTERVAL) return;
  // Reserve the interval before awaiting so concurrent requests skip the write.
  lastSessionCleanupAt = nowMs;
  try {
    await db.authSession.deleteMany({ where: { expiresAt: { lte: new Date(nowMs) } } });
  } catch (error) {
    lastSessionCleanupAt = 0;
    throw error;
  }
}

function tokenHash(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Hash a well-formed bearer token for use in an AuthSession query. */
export function getSessionTokenHash(token: string) {
  if (!TOKEN_PATTERN.test(token)) throw new Error('invalid session token');
  return tokenHash(token);
}

/** Create a session inside a caller-owned transaction (e.g. with a guest user). */
export async function createSessionInTransaction(tx: Prisma.TransactionClient, userId: string) {
  const token = randomBytes(32).toString('base64url');
  await tx.authSession.create({ data: {
    tokenHash: tokenHash(token), userId,
    expiresAt: new Date(Date.now() + SESSION_SECONDS * 1000),
  } });
  return token;
}

export async function issueSession(userId: string, verifiedPasswordHash?: string) {
  // Serialize verification with password change/revocation. A stale successful
  // verification must not create a new session after credentials were changed.
  return db.$transaction(async (tx) => {
    if (verifiedPasswordHash !== undefined) {
      const current = await tx.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
      if (!current || current.passwordHash !== verifiedPasswordHash) throw new Error('credentials changed');
    }
    return createSessionInTransaction(tx, userId);
  });
}

// Secure in all environments; browsers generally require HTTPS (localhost may be exempt).
export function sessionCookieName() { return SESSION_COOKIE; }
export function sessionCookieOptions(maxAge = SESSION_SECONDS) {
  return { httpOnly: true, sameSite: 'lax' as const, secure: true, path: '/', maxAge };
}

export async function getSessionToken() {
  const { cookies } = await import('next/headers');
  const token = (await cookies()).get(sessionCookieName())?.value;
  return token && TOKEN_PATTERN.test(token) ? token : null;
}

export async function revokeSession(token: string | null) {
  if (token && TOKEN_PATTERN.test(token)) {
    await db.authSession.deleteMany({ where: { tokenHash: tokenHash(token) } });
  }
}

export async function getDefaultUser() {
  await cleanupExpiredSessions();
  const token = await getSessionToken();
  if (!token) return null;
  const hash = tokenHash(token);
  const session = await db.authSession.findUnique({
    where: { tokenHash: hash }, include: { user: true },
  });
  if (!session) return null;

  const now = new Date();
  if (session.expiresAt.getTime() <= now.getTime()) {
    // Delete only the expired session observed above. The predicate keeps a
    // concurrent replacement/refresh from being removed accidentally.
    await db.authSession.deleteMany({
      where: { tokenHash: hash, expiresAt: { lte: now } },
    });
    return null;
  }
  return session.user;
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
      coins: { increment: COINS_ENABLED ? Math.floor(amount / 5) : 0 },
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
