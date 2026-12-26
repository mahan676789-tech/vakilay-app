# Prisma migrations (SQLite)

## Migration layout

1. `20261220000000_main_schema_baseline` is the complete schema exactly as it exists on `main` immediately before PR #14 (base commit `887a2ee5349034d564dedfbe4ab5662b258f180d`). It intentionally does **not** contain `AuthSession`, `AuthRateLimit`, `User.googleSub`, or the new phone indexes.
2. `20261220120000_auth_sessions_and_phone_unique` is additive: it adds `googleSub`, sessions, durable auth throttles, and phone uniqueness. It first checks canonical Iranian phone aliases using a temporary guard table. A collision aborts the migration; no user row is selected, deleted, or merged.

A fresh database runs both migrations from zero:

```sh
npm ci
npx prisma generate
npx prisma migrate deploy
```

## Existing SQLite database at the pre-PR #14 schema

Do not mark the baseline applied based only on a filename, an old migration record, or a successful app startup. Make a disposable copy and run the read-only verifier against that copy:

```sh
python3 scripts/verify-prisma-baseline.py /absolute/path/to/disposable-copy.sqlite
python3 scripts/find-phone-collisions.py /absolute/path/to/disposable-copy.sqlite
```

The verifier compares the full table set, each table's columns/types/nullability/defaults/primary keys, foreign keys, and indexes against the pre-PR baseline. It ignores only Prisma's `_prisma_migrations` metadata table. If it reports any mismatch, **do not** mark the baseline applied; investigate or write a separately reviewed migration for that schema. The phone preflight is read-only and prints user IDs and collision-group numbers only; it never prints phone numbers or phone-derived hashes.

Only after a backup and after testing on a disposable copy that matches exactly, an operator may baseline that existing database and deploy the additive migration. The commands below are documentation only; they have not been run against a real or operational DB:

```sh
# DATABASE_URL must point to the reviewed copy, never a live DB during rehearsal.
npx prisma migrate resolve --applied 20261220000000_main_schema_baseline
npx prisma migrate deploy
```

If `_prisma_migrations` already contains history, inspect it first; do not blindly stamp a second baseline. During actual rollout, repeat verification and backup under the deployment's change controls. The unique-index migration stops on exact or canonically equivalent duplicates (including common country-code/separator and Persian/Arabic digit variants); it does not modify accounts. Resolve collisions manually only after account-owner review.

## Session and rate-limit behavior

- Existing guest/local-ID sessions are not transferred. Users sign in again; old guest sessions are intentionally not migrated.
- `AuthSession` stores only a digest of a random bearer token. Expired sessions are removed with an `expiresAt <= now` predicate, opportunistically during auth maintenance; a presented expired row is also deleted conditionally.
- `AuthRateLimit` stores SHA-256 digests, not raw IP addresses or identifiers. Login, registration, and guest creation use database-backed fixed windows; guest creation is limited to 4 per trusted IP per hour (when configured), 500 globally per hour, plus a hard 50,000-account lifetime ceiling to bound test-account growth.
- Password scrypt uses asynchronous Node crypto with a small concurrency limit and bounded queue; API password inputs over 72 characters are rejected before verification/hashing.

No migration, baseline stamp, reset, or `db:push` is authorized on an operational database by this PR's test suite.

## Trusted client IP for authentication throttles

Set `AUTH_TRUSTED_IP_HEADER` to a single header that the trusted ingress overwrites (for example, `x-vakilo-client-ip`). The ingress must remove any client-supplied value of that header and set it from the actual connection address. The application does not trust `x-forwarded-for`, `x-real-ip`, or other forwarding headers by default. If no trusted header is configured, per-IP buckets are skipped; account-based login and registration buckets, the guest global hourly ceiling, and the guest lifetime ceiling still apply. Do not expose a deployment relying on per-IP throttling until this proxy boundary is configured and verified.
