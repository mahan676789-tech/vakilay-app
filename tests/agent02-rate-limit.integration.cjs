// Real SQLite integration: disposable temp database only; no .env is copied or loaded.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const ts = require('typescript');

function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const dest = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(source, dest);
    else fs.copyFileSync(source, dest);
  }
}

function loadRateLimiter(db) {
  const source = fs.readFileSync(path.join(process.cwd(), 'src/lib/auth-rate-limit.ts'), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', { filename: 'src/lib/auth-rate-limit.ts' })(
    (key) => key === '@/lib/db' ? { db } : require(key), mod, mod.exports,
  );
  return mod.exports;
}

test('SQLite atomic rate-limit UPSERTs, trusted-client buckets, lifetime cap and expiry cleanup (disposable DB)', async () => {
  const repo = process.cwd();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vakilay-auth-rate-test-'));
  const isolatedPrisma = path.join(temp, 'prisma');
  const dbPath = path.join(temp, 'rate-limit.sqlite');
  let prisma;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousTrustedIpHeader = process.env.AUTH_TRUSTED_IP_HEADER;
  try {
    fs.mkdirSync(isolatedPrisma, { recursive: true });
    fs.copyFileSync(path.join(repo, 'prisma/schema.prisma'), path.join(isolatedPrisma, 'schema.prisma'));
    copyTree(path.join(repo, 'prisma/migrations'), path.join(isolatedPrisma, 'migrations'));

    const databaseUrl = `file:${dbPath.replace(/\\/g, '/')}`;
    const cli = path.join(repo, 'node_modules', 'prisma', 'build', 'index.js');
    execFileSync(process.execPath, [cli, 'migrate', 'deploy', '--schema', path.join(isolatedPrisma, 'schema.prisma')], {
      cwd: temp,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    });

    process.env.DATABASE_URL = databaseUrl;
    const { PrismaClient } = require('@prisma/client');
    prisma = new PrismaClient();
    await prisma.$connect();
    const user = await prisma.user.create({ data: {
      id: 'rate-fixture-user', name: 'synthetic', email: 'rate-fixture@example.invalid',
    } });
    const now = new Date();
    await prisma.authSession.createMany({ data: [
      { tokenHash: 'expired-fixture-hash', userId: user.id, expiresAt: new Date(now.getTime() - 1000) },
      { tokenHash: 'valid-fixture-hash', userId: user.id, expiresAt: new Date(now.getTime() + 60_000) },
    ] });
    await prisma.authRateLimit.create({ data: {
      keyHash: 'expired-rate-fixture-hash', windowStart: new Date(now.getTime() - 3_600_000), count: 1,
      expiresAt: new Date(now.getTime() - 1000),
    } });

    process.env.AUTH_TRUSTED_IP_HEADER = 'x-test-client-ip';
    const { consumeAuthRateLimit } = loadRateLimiter(prisma);
    const request = (ip) => new Request('http://fixture.invalid/api/auth', { headers: { 'x-test-client-ip': ip } });

    // Eight bad login attempts for one account are allowed; the ninth is blocked.
    for (let index = 0; index < 8; index += 1) {
      assert.deepEqual(await consumeAuthRateLimit(request('192.0.2.11'), 'login', 'fixture@example.invalid'), { allowed: true });
    }
    const blockedLogin = await consumeAuthRateLimit(request('192.0.2.11'), 'login', 'fixture@example.invalid');
    assert.equal(blockedLogin.allowed, false);
    assert.ok(blockedLogin.retryAfterSeconds > 0);

    // Guest creation is bounded per trusted client; there is no site-wide
    // hourly gate that one client can exhaust for everyone.
    for (let index = 0; index < 4; index += 1) {
      assert.deepEqual(await consumeAuthRateLimit(request('192.0.2.12'), 'guest'), { allowed: true });
    }
    assert.equal((await consumeAuthRateLimit(request('192.0.2.12'), 'guest')).allowed, false);
    assert.deepEqual(await consumeAuthRateLimit(request('192.0.2.13'), 'guest'), { allowed: true });

    // Independently exercise the hard lifetime ceiling after clearing only test buckets.
    await prisma.authRateLimit.deleteMany();
    const lifetimeKey = crypto.createHash('sha256').update('guest:lifetime\0all').digest('hex');
    const lifetimeNow = new Date();
    await prisma.authRateLimit.create({ data: {
      keyHash: lifetimeKey, windowStart: lifetimeNow, count: 50_000,
      expiresAt: new Date(lifetimeNow.getTime() + 100 * 365 * 24 * 60 * 60 * 1000),
    } });
    const lifetimeResult = await consumeAuthRateLimit(request('203.0.113.5'), 'guest');
    assert.equal(lifetimeResult.allowed, false);

    const liveSessions = await prisma.authSession.findMany({ select: { tokenHash: true } });
    assert.deepEqual(liveSessions.map((row) => row.tokenHash), ['valid-fixture-hash']);
    assert.equal(await prisma.authRateLimit.count({ where: { keyHash: 'expired-rate-fixture-hash' } }), 0);
    const buckets = await prisma.authRateLimit.findMany({ select: { keyHash: true } });
    assert.ok(buckets.length > 0);
    assert.ok(buckets.every((row) => /^[a-f0-9]{64}$/.test(row.keyHash)));
    assert.ok(buckets.every((row) => row.keyHash !== '192.0.2.11' && row.keyHash !== 'fixture@example.invalid'));
  } finally {
    if (prisma) await prisma.$disconnect();
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousTrustedIpHeader === undefined) delete process.env.AUTH_TRUSTED_IP_HEADER;
    else process.env.AUTH_TRUSTED_IP_HEADER = previousTrustedIpHeader;
    // Windows SQLite can briefly hold a file handle after Prisma disconnects.
    // Retry transient EPERM/EBUSY instead of reporting a false test failure.
    fs.rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
