import { createHash } from 'node:crypto';
import { db } from '@/lib/db';

export type AuthThrottleResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

type Bucket = { scope: string; limit: number; windowMs: number };
type LimitConfig = { global: Bucket; ip: Bucket; identity?: Bucket; lifetime?: Bucket };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CENTURY = 100 * 365 * 24 * HOUR;
const CLEANUP_INTERVAL = 5 * MINUTE;
let lastCleanupAt = 0;

const limits: Record<'login' | 'register' | 'guest', LimitConfig> = {
  login: {
    global: { scope: 'login:global', limit: 1200, windowMs: 10 * MINUTE },
    ip: { scope: 'login:ip', limit: 30, windowMs: 15 * MINUTE },
    identity: { scope: 'login:identity', limit: 8, windowMs: 15 * MINUTE },
  },
  register: {
    global: { scope: 'register:global', limit: 500, windowMs: HOUR },
    ip: { scope: 'register:ip', limit: 8, windowMs: HOUR },
    identity: { scope: 'register:identity', limit: 5, windowMs: HOUR },
  },
  guest: {
    global: { scope: 'guest:global', limit: 500, windowMs: HOUR },
    ip: { scope: 'guest:ip', limit: 4, windowMs: HOUR },
    // Hard ceiling protects the DB from cumulative test-account growth.
    lifetime: { scope: 'guest:lifetime', limit: 50_000, windowMs: CENTURY },
  },
};

function hashKey(scope: string, key: string) {
  return createHash('sha256').update(`${scope}\0${key}`).digest('hex');
}

function clientAddress(request: Request) {
  // Platform proxies should overwrite x-real-ip. Fall back to the first
  // forwarded address; never trust arbitrary long header content as a key.
  const raw = request.headers.get('x-real-ip')
    ?? request.headers.get('cf-connecting-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]
    ?? 'unknown';
  return raw.trim().slice(0, 128) || 'unknown';
}

async function cleanupExpired(now: Date) {
  if (now.getTime() - lastCleanupAt < CLEANUP_INTERVAL) return;
  // Expiry predicates ensure valid sessions/buckets can never be deleted.
  await db.authSession.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.authRateLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  lastCleanupAt = now.getTime();
}

async function consume(bucket: Bucket, rawKey: string, now: Date): Promise<AuthThrottleResult> {
  const keyHash = hashKey(bucket.scope, rawKey);
  const windowStart = now.toISOString();
  const cutoff = new Date(now.getTime() - bucket.windowMs).toISOString();
  const expiresAt = new Date(now.getTime() + bucket.windowMs).toISOString();
  // Lifetime ceilings are cumulative, so their counter must never reset when
  // a time window rolls over. The expiration is only stale-row housekeeping.
  if (bucket.scope === 'guest:lifetime') {
    await db.$executeRawUnsafe(
      `INSERT INTO "AuthRateLimit" ("keyHash", "windowStart", "count", "expiresAt") VALUES (?, ?, 1, ?)\n` +
      `ON CONFLICT("keyHash") DO UPDATE SET ` +
      `"count" = MIN("AuthRateLimit"."count" + 1, ?), "expiresAt" = excluded."expiresAt"`,
      keyHash, windowStart, expiresAt, bucket.limit + 1,
    );
  } else {
    // One SQLite UPSERT is atomic across concurrent requests. Counts are capped
    // at limit+1 so an abusive key cannot grow integer values without bound.
    await db.$executeRawUnsafe(
    `INSERT INTO "AuthRateLimit" ("keyHash", "windowStart", "count", "expiresAt") VALUES (?, ?, 1, ?)\n` +
    `ON CONFLICT("keyHash") DO UPDATE SET ` +
    `"count" = CASE WHEN "AuthRateLimit"."windowStart" <= ? THEN 1 ELSE MIN("AuthRateLimit"."count" + 1, ?) END, ` +
    `"windowStart" = CASE WHEN "AuthRateLimit"."windowStart" <= ? THEN excluded."windowStart" ELSE "AuthRateLimit"."windowStart" END, ` +
    `"expiresAt" = excluded."expiresAt"`,
      keyHash, windowStart, expiresAt, cutoff, bucket.limit + 1, cutoff,
    );
  }
  const row = await db.authRateLimit.findUnique({ where: { keyHash }, select: { count: true, windowStart: true } });
  const count = row?.count ?? bucket.limit + 1;
  const started = row?.windowStart ? new Date(row.windowStart).getTime() : now.getTime();
  const retryAfterSeconds = Math.max(1, Math.ceil((started + bucket.windowMs - now.getTime()) / 1000));
  return count <= bucket.limit ? { allowed: true } : { allowed: false, retryAfterSeconds };
}

/**
 * DB-backed limits are shared across app instances. Only SHA-256 digests of
 * addresses/identifiers are persisted. The global gate runs first to bound
 * the number of per-IP rows an unauthenticated flood can create.
 */
export async function consumeAuthRateLimit(
  request: Request,
  kind: 'login' | 'register' | 'guest',
  identity = '',
): Promise<AuthThrottleResult> {
  const now = new Date();
  await cleanupExpired(now);
  const configured = limits[kind];
  const global = await consume(configured.global, 'all', now);
  if (!global.allowed) return global;
  const ip = await consume(configured.ip, clientAddress(request), now);
  if (!ip.allowed) return ip;
  if (configured.identity && identity) {
    const account = await consume(configured.identity, identity.trim().toLowerCase().slice(0, 254), now);
    if (!account.allowed) return account;
  }
  if (configured.lifetime) return consume(configured.lifetime, 'all', now);
  return { allowed: true };
}
