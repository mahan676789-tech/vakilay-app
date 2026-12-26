import { createHash } from 'node:crypto';
import { isIP } from 'node:net';
import { db } from '@/lib/db';

export type AuthThrottleResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

type Bucket = { scope: string; limit: number; windowMs: number };
type LimitConfig = { ip: Bucket; identity?: Bucket; lifetime?: Bucket; global?: Bucket };
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CENTURY = 100 * 365 * 24 * HOUR;
const CLEANUP_INTERVAL = 5 * MINUTE;
let lastCleanupAt = 0;

// Avoid one shared login/register/hour bucket: a single source must not be able
// to deny authentication for every user. Guest growth has a separate cumulative
// ceiling plus the per-client window.
const limits: Record<'login' | 'register' | 'guest', LimitConfig> = {
  login: {
    ip: { scope: 'login:ip', limit: 30, windowMs: 15 * MINUTE },
    identity: { scope: 'login:account', limit: 8, windowMs: 15 * MINUTE },
  },
  register: {
    ip: { scope: 'register:ip', limit: 8, windowMs: HOUR },
    identity: { scope: 'register:identity-client', limit: 5, windowMs: HOUR },
    global: { scope: 'register:global', limit: 100, windowMs: HOUR },
  },
  guest: {
    ip: { scope: 'guest:ip', limit: 4, windowMs: HOUR },
    global: { scope: 'guest:global', limit: 500, windowMs: HOUR },
    // Hard ceiling protects the DB from cumulative test-account growth.
    lifetime: { scope: 'guest:lifetime', limit: 50_000, windowMs: CENTURY },
  },
};

function hashKey(scope: string, key: string) {
  return createHash('sha256').update(`${scope}\0${key}`).digest('hex');
}

/**
 * Only use an ingress header explicitly configured by the operator. The ingress
 * MUST strip any incoming copy and overwrite it with the observed client IP.
 * Without that trust configuration, IP buckets are skipped rather than trusting
 * arbitrary client-supplied forwarding headers.
 */
let warnedNoTrustedHeader = false;
function clientAddress(request: Request): string | null {
  const header = process.env.AUTH_TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (!header || !/^[a-z0-9-]+$/.test(header)) {
    // Without a trusted IP the login lockout is account-wide (see consumeAuthRateLimit).
    if (process.env.NODE_ENV === 'production' && !warnedNoTrustedHeader) {
      warnedNoTrustedHeader = true;
      console.warn('[auth] AUTH_TRUSTED_IP_HEADER تنظیم نشده است؛ قفل ورود روی کل حساب اعمال می‌شود و قابل سوءاستفاده است.');
    }
    return null;
  }
  const value = request.headers.get(header)?.trim();
  return value && isIP(value) ? value : null;
}

async function cleanupExpired(now: Date) {
  if (now.getTime() - lastCleanupAt < CLEANUP_INTERVAL) return;
  // Reserve the interval before awaiting so concurrent requests skip the cleanup.
  lastCleanupAt = now.getTime();
  try {
    await db.authSession.deleteMany({ where: { expiresAt: { lte: now } } });
    await db.authRateLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  } catch (error) {
    lastCleanupAt = 0;
    throw error;
  }
}

async function consume(bucket: Bucket, rawKey: string, now: Date): Promise<AuthThrottleResult> {
  const keyHash = hashKey(bucket.scope, rawKey);
  const windowStart = now.toISOString();
  const cutoff = new Date(now.getTime() - bucket.windowMs).toISOString();
  const expiresAt = new Date(now.getTime() + bucket.windowMs).toISOString();
  const lifetime = bucket.scope === 'guest:lifetime';
  // RETURNING makes the decision from the exact atomic UPSERT that incremented
  // the bucket; a later request cannot reset the window before our read.
  const rows = await db.$queryRawUnsafe(
    lifetime
      ? `INSERT INTO "AuthRateLimit" ("keyHash", "windowStart", "count", "expiresAt") VALUES (?, ?, 1, ?)\n` +
        `ON CONFLICT("keyHash") DO UPDATE SET ` +
        `"count" = MIN("AuthRateLimit"."count" + 1, ?), "expiresAt" = excluded."expiresAt" ` +
        `RETURNING "count", "windowStart"`
      : `INSERT INTO "AuthRateLimit" ("keyHash", "windowStart", "count", "expiresAt") VALUES (?, ?, 1, ?)\n` +
        `ON CONFLICT("keyHash") DO UPDATE SET ` +
        `"count" = CASE WHEN "AuthRateLimit"."windowStart" <= ? THEN 1 ELSE MIN("AuthRateLimit"."count" + 1, ?) END, ` +
        `"windowStart" = CASE WHEN "AuthRateLimit"."windowStart" <= ? THEN excluded."windowStart" ELSE "AuthRateLimit"."windowStart" END, ` +
        `"expiresAt" = excluded."expiresAt" ` +
        `RETURNING "count", "windowStart"`,
    ...(lifetime
      ? [keyHash, windowStart, expiresAt, bucket.limit + 1]
      : [keyHash, windowStart, expiresAt, cutoff, bucket.limit + 1, cutoff]),
  ) as Array<{ count: number; windowStart: Date | string }>;
  const row = rows[0];
  const count = row?.count ?? bucket.limit + 1;
  const started = row?.windowStart ? new Date(row.windowStart).getTime() : now.getTime();
  const retryAfterSeconds = Math.max(1, Math.ceil((started + bucket.windowMs - now.getTime()) / 1000));
  return count <= bucket.limit ? { allowed: true } : { allowed: false, retryAfterSeconds };
}

/** DB-backed limits store only SHA-256 digests of account/client identifiers. */
export async function consumeAuthRateLimit(
  request: Request,
  kind: 'login' | 'register' | 'guest',
  identity = '',
): Promise<AuthThrottleResult> {
  const now = new Date();
  await cleanupExpired(now);
  const configured = limits[kind];
  const address = clientAddress(request);

  if (address) {
    const ip = await consume(configured.ip, address, now);
    if (!ip.allowed) return ip;
  }

  if (configured.identity && identity) {
    // Registration and login use an IP+identifier key when a trusted IP is
    // configured, so one client cannot lock an account for everyone. Without a
    // trusted IP, login falls back to an account-wide bucket (deployment must
    // set AUTH_TRUSTED_IP_HEADER).
    if (kind === 'login' || address || kind === 'register') {
      // Without a trusted IP, still enforce a per-identity registration limit.
      const identityKey = address ? `${address}\0${identity}` : identity;
      const account = await consume(configured.identity, identityKey, now);
      if (!account.allowed) return account;
    }
  }

  if (configured.global) {
    const global = await consume(configured.global, 'all', now);
    if (!global.allowed) return global;
  }

  if (configured.lifetime) return consume(configured.lifetime, 'all', now);
  return { allowed: true };
}
