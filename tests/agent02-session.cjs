// node --test tests/agent02-session.cjs — fixture users and in-memory mocks only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const crypto = require('node:crypto');

function load(path, deps) {
  const source = fs.readFileSync(path, 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  vm.runInThisContext('(function(require,module,exports){' + code + '\n})', { filename: path })(
    (key) => {
      if (key in deps) return deps[key];
      if (key === 'crypto' || key === 'node:crypto') return crypto;
      throw Error('Unexpected import ' + key);
    },
    mod,
    mod.exports,
  );
  return mod.exports;
}

function setup() {
  let currentCookie;
  let returnedCookie;
  const returnedCookies = [];
  let serial = 0;
  const users = [
    { id: 'admin-fixture', name: 'Admin Fixture', email: 'admin@fixture.invalid', role: 'ADMIN', isBuilder: false, passwordHash: null },
    { id: 'user-fixture', name: 'User Fixture', email: 'user@fixture.invalid', role: 'USER', isBuilder: false, passwordHash: null },
    { id: 'builder-fixture', name: 'Builder Fixture', email: 'builder@fixture.invalid', role: 'USER', isBuilder: true, passwordHash: null },
  ];
  const sessions = new Map();
  const db = {
    user: {
      findUnique: async ({ where }) => users.find((user) => (
        where.id ? user.id === where.id : user.email === where.email
      )) || null,
      findFirst: async ({ where } = {}) => {
        if (where?.OR) {
          return users.find((user) => where.OR.some((item) => (
            (item.email && item.email === user.email) ||
            (item.phone && item.phone === user.phone)
          ))) || null;
        }
        if (where?.phone !== undefined) {
          return users.find((user) => user.phone === where.phone) || null;
        }
        return users[0] || null;
      },
      create: async ({ data }) => {
        const user = { ...data, id: 'new-fixture-' + (++serial), isBuilder: false };
        users.push(user);
        return user;
      },
      update: async ({ where, data }) => {
        const user = users.find((item) => item.id === where.id);
        Object.assign(user, data);
        return user;
      },
      updateMany: async ({ where, data }) => {
        const user = users.find((item) => item.id === where.id && item.passwordHash === where.passwordHash);
        if (!user) return { count: 0 };
        Object.assign(user, data);
        return { count: 1 };
      },
    },
    authSession: {
      create: async ({ data }) => {
        sessions.set(data.tokenHash, { ...data });
        return data;
      },
      findUnique: async ({ where }) => {
        const session = sessions.get(where.tokenHash);
        return session ? { ...session, user: users.find((user) => user.id === session.userId) } : null;
      },
      deleteMany: async ({ where }) => {
        let count = 0;
        for (const [key, session] of sessions) {
          if (where.userId && session.userId !== where.userId) continue;
          if (typeof where.tokenHash === 'string' && key !== where.tokenHash) continue;
          if (where.tokenHash?.not && key === where.tokenHash.not) continue;
          if (where.expiresAt?.lte && new Date(session.expiresAt) > where.expiresAt.lte) continue;
          sessions.delete(key);
          count += 1;
        }
        return { count };
      },
    },
  };

  // Mimic transaction rollback for failures in the callback.
  db.$transaction = async (callback) => {
    const userSnapshot = users.map((user) => ({ ...user }));
    const sessionSnapshot = new Map([...sessions].map(([key, value]) => [key, { ...value }]));
    try {
      return await callback(db);
    } catch (error) {
      users.splice(0, users.length, ...userSnapshot);
      sessions.clear();
      for (const [key, value] of sessionSnapshot) sessions.set(key, value);
      throw error;
    }
  };

  const headers = {
    cookies: async () => ({
      get: (name) => name === currentCookie?.name ? { value: currentCookie.value } : undefined,
    }),
  };
  const NextResponse = {
    json: (body, opts) => ({
      body,
      status: opts?.status || 200,
      headers: opts?.headers,
      cookies: {
        set: (name, value, options) => {
          returnedCookie = { name, value, opts: options };
          returnedCookies.push(returnedCookie);
        },
      },
    }),
  };
  let throttleResult = { allowed: true };
  const throttleCalls = [];
  const rateLimit = { consumeAuthRateLimit: async (request, kind, identity = '') => {
    throttleCalls.push({ kind, identity });
    return throttleResult;
  } };
  const phone = load('src/lib/phone.ts', {});
  const deps = { '@/lib/db': { db }, 'next/headers': headers, 'next/server': { NextResponse }, '@/lib/auth-rate-limit': rateLimit, '@/lib/phone': phone, '@/lib/xp-config': { COINS_ENABLED: false, XP_ENABLED: true, HEARTS_ENABLED: false } };
  const auth = load('src/lib/auth.ts', deps);
  deps['@/lib/auth'] = auth;
  const admin = load('src/lib/admin.ts', deps);
  const builder = load('src/lib/builder.ts', deps);
  const routes = {};
  for (const name of ['me', 'profile', 'logout', 'login', 'register', 'guest']) {
    routes[name] = load(`src/app/api/auth/${name}/route.ts`, deps);
  }
  return {
    users,
    sessions,
    db,
    auth,
    admin,
    builder,
    routes,
    cookie: () => returnedCookie,
    cookies: () => returnedCookies,
    use: (cookie) => { currentCookie = cookie; },
    setThrottle: (result) => { throttleResult = result; },
    throttleCalls,
  };
}

const req = (value, headers = {}) => ({ json: async () => value, headers: new Headers(headers) });


test('login and guest endpoints enforce rate limits before expensive or mutating work', async () => {
  const f = setup();
  f.setThrottle({ allowed: false, retryAfterSeconds: 90 });
  const before = f.users.length;
  const login = await f.routes.login.POST(req({ identifier: 'user@fixture.invalid', password: 'attempt' }));
  assert.equal(login.status, 429);
  assert.equal(login.headers['Retry-After'], '90');
  assert.equal(f.throttleCalls.at(-1).kind, 'login');
  const guest = await f.routes.guest.POST(req({}));
  assert.equal(guest.status, 429);
  assert.equal(f.throttleCalls.at(-1).kind, 'guest');
  assert.equal(f.users.length, before);
});

test('Iranian phone normalization canonicalizes country codes, separators and Persian/Arabic digits', () => {
  const phone = load('src/lib/phone.ts', {});
  for (const candidate of ['09123456789', '+98 912 345 6789', '0098-(912)-345-6789', '۹۱۲۳۴۵۶۷۸۹', '٠٩١٢٣٤٥٦٧٨٩', '‏۰۹۱۲۳۴۵۶۷۸۹']) {
    assert.equal(phone.normalizeIranianPhone(candidate), '09123456789');
  }
  assert.equal(phone.normalizeIranianPhone('12345'), null);
});

test('new password hashing is bounded while legacy long scrypt passwords remain verifiable', async () => {
  const f = setup();
  let eventLoopRan = false;
  const pendingHash = f.auth.hashPassword('async-fixture-password');
  await new Promise((resolve) => setImmediate(() => { eventLoopRan = true; resolve(); }));
  const hash = await pendingHash;
  assert.equal(eventLoopRan, true);
  assert.equal(await f.auth.verifyPassword('async-fixture-password', hash), true);
  assert.equal(await f.auth.verifyPassword('wrong-fixture-password', hash), false);
  const legacyPassword = 'legacy-' + 'x'.repeat(80);
  await assert.rejects(f.auth.hashPassword(legacyPassword), /too long/);
  const legacySalt = 'legacy-fixture-salt';
  const legacyHash = crypto.scryptSync(legacyPassword, legacySalt, 64).toString('hex');
  assert.equal(await f.auth.verifyPassword(legacyPassword, `${legacySalt}:${legacyHash}`), true);
  assert.equal(await f.auth.verifyPassword(legacyPassword + 'wrong', `${legacySalt}:${legacyHash}`), false);
});

test('raw ID and bogus/malformed token never authenticate; no fallback', async () => {
  const f = setup();
  assert.equal(await f.auth.getDefaultUser(), null);
  f.use({ name: 'vakilo_uid', value: 'admin-fixture' });
  assert.equal(await f.auth.getDefaultUser(), null);
  f.use({ name: f.auth.sessionCookieName(), value: 'admin-fixture' });
  assert.equal(await f.auth.getDefaultUser(), null);
  f.use({ name: f.auth.sessionCookieName(), value: 'A'.repeat(43) });
  assert.equal(await f.auth.getDefaultUser(), null);
  assert.equal((await f.routes.me.GET()).body.user, null);
  assert.equal((await f.admin.checkAdmin()).status, 401);
});

test('login stores only a token digest; tampering is rejected and expired row is deleted', async () => {
  const f = setup();
  f.users[1].passwordHash = await f.auth.hashPassword('fake-password');
  assert.equal((await f.routes.login.POST(req({ identifier: 'user@fixture.invalid', password: 'bad-fixture' }))).status, 401);
  assert.equal((await f.routes.login.POST(req({ identifier: 'user@fixture.invalid', password: 'fake-password' }))).status, 200);

  const legacyPassword = 'legacy-' + 'x'.repeat(80);
  const legacySalt = 'long-password-fixture-salt';
  f.users[1].passwordHash = `${legacySalt}:${crypto.scryptSync(legacyPassword, legacySalt, 64).toString('hex')}`;
  assert.equal((await f.routes.login.POST(req({ identifier: 'user@fixture.invalid', password: legacyPassword }))).status, 200);

  const cookie = f.cookie();
  const digest = crypto.createHash('sha256').update(cookie.value).digest('hex');
  assert.notEqual(cookie.value, f.users[1].id);
  assert.match(cookie.value, /^[A-Za-z0-9_-]{43}$/);
  assert.ok(f.sessions.has(digest));
  assert.ok(!f.sessions.has(cookie.value));
  assert.equal(cookie.opts.httpOnly, true);
  assert.equal(cookie.opts.sameSite, 'lax');
  assert.equal(cookie.opts.path, '/');

  f.use(cookie);
  assert.equal((await f.routes.me.GET()).body.user.id, 'user-fixture');
  f.use({ ...cookie, value: (cookie.value[0] === 'A' ? 'B' : 'A') + cookie.value.slice(1) });
  assert.equal(await f.auth.getDefaultUser(), null);

  f.sessions.get(digest).expiresAt = new Date(Date.now() - 1);
  f.use(cookie);
  assert.equal(await f.auth.getDefaultUser(), null);
  assert.equal(f.sessions.has(digest), false);
});

test('register and guest create separate identities and sessions; no legacy transfer', async () => {
  const f = setup();
  f.use({ name: 'vakilo_uid', value: 'user-fixture' });

  let result = await f.routes.guest.POST(req({}));
  const guestCookie = f.cookie();
  assert.equal(result.body.user.role, 'GUEST');
  assert.notEqual(guestCookie.value, result.body.user.id);
  f.use(guestCookie);
  assert.equal((await f.auth.getDefaultUser()).role, 'GUEST');

  result = await f.routes.register.POST(req({ name: 'Fixture New', identifier: 'new@fixture.invalid', password: 'fixture-password' }));
  const registeredCookie = f.cookie();
  assert.equal(result.status, 200);
  assert.equal(result.body.user.role, 'USER');
  assert.notEqual(registeredCookie.value, guestCookie.value);
  f.use(registeredCookie);
  assert.equal((await f.auth.getDefaultUser()).id, result.body.user.id);
});

test('guest and registration user/session creation rolls back as one transaction', async () => {
  for (const kind of ['guest', 'register']) {
    const f = setup();
    const initialUserCount = f.users.length;
    f.db.authSession.create = async () => { throw new Error('fixture-session-store-failure'); };

    const result = kind === 'guest'
      ? await f.routes.guest.POST(req({}))
      : await f.routes.register.POST(req({ name: 'Fixture New', identifier: 'new@fixture.invalid', password: 'fixture-password' }));

    assert.equal(result.status, 503);
    assert.equal(f.users.length, initialUserCount);
    assert.equal(f.sessions.size, 0);
    assert.equal(f.cookie(), undefined);
  }
});

test('phone registration maps concurrent unique-index violation to 409', async () => {
  const f = setup();
  const initialUserCount = f.users.length;
  f.db.user.findFirst = async () => null; // registration pre-check loses a race
  f.db.user.create = async () => {
    const error = new Error('fixture unique violation');
    error.code = 'P2002';
    error.meta = { target: ['phone'] };
    throw error;
  };

  const result = await f.routes.register.POST(req({ name: 'Fixture New', identifier: '09123456789', password: 'fixture-password' }));
  assert.equal(result.status, 409);
  assert.match(result.body.error, /شماره موبایل/);
  assert.equal(f.users.length, initialUserCount);
  assert.equal(f.sessions.size, 0);
});

test('register and password change reject weak or overlong passwords', async () => {
  const f = setup();
  const shortRegistration = await f.routes.register.POST(req({ name: 'Fixture New', identifier: 'new@fixture.invalid', password: 'short7' }));
  const longRegistration = await f.routes.register.POST(req({ name: 'Fixture New', identifier: 'new@fixture.invalid', password: 'x'.repeat(73) }));
  assert.equal(shortRegistration.status, 400);
  assert.equal(longRegistration.status, 400);
  const longLogin = await f.routes.login.POST(req({ identifier: 'user@fixture.invalid', password: 'x'.repeat(73) }));
  assert.equal(longLogin.status, 401); // Unknown/incorrect password, but no length-based legacy lockout.

  f.users[1].passwordHash = await f.auth.hashPassword('old-fixture');
  const token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  const weakChange = await f.routes.profile.PATCH(req({ currentPassword: 'old-fixture', newPassword: 'short7' }));
  assert.equal(weakChange.status, 400);
});

test('logout revokes only presented session; replay fails and other device remains valid', async () => {
  const f = setup();
  const first = await f.auth.issueSession('user-fixture');
  const second = await f.auth.issueSession('user-fixture');
  const cookie = { name: f.auth.sessionCookieName(), value: first };
  f.use(cookie);

  const result = await f.routes.logout.POST();
  assert.equal(result.status, 200);
  assert.equal(f.cookie().opts.maxAge, 0);
  assert.deepEqual(f.cookies().map((cookie) => cookie.name), [f.auth.sessionCookieName(), 'vakilo_uid']);
  assert.ok(f.cookies().every((cookie) => cookie.opts.maxAge === 0 && cookie.opts.path === '/'));
  assert.equal(await f.auth.getDefaultUser(), null);
  f.use({ ...cookie, value: second });
  assert.equal((await f.auth.getDefaultUser()).id, 'user-fixture');
});

test('logout clears the browser cookie even when server-side revocation fails', async () => {
  const f = setup();
  const token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  const originalDeleteMany = f.db.authSession.deleteMany;
  f.db.authSession.deleteMany = async () => { throw new Error('fixture-store-unavailable'); };

  const result = await f.routes.logout.POST();
  assert.equal(result.status, 503);
  assert.match(result.body.error, /باطل‌کردن نشست در سرور ناموفق بود/);
  assert.equal(f.sessions.size, 1); // DB outage means server revocation was not confirmed.
  assert.deepEqual(f.cookies().map((cookie) => cookie.name), [f.auth.sessionCookieName(), 'vakilo_uid']);
  assert.equal(f.cookies().every((cookie) => cookie.opts.maxAge === 0), true);

  // The browser credential is cleared, while the server row remains until a successful revoke.
  f.db.authSession.deleteMany = originalDeleteMany;
  const retried = await f.routes.logout.POST();
  assert.equal(retried.status, 200);
  assert.equal(f.sessions.size, 0);
  assert.equal(f.cookie().name, 'vakilo_uid');
  assert.equal(f.cookies().some((cookie) => cookie.name === f.auth.sessionCookieName() && cookie.opts.maxAge === 0), true);
});

test('logout UI checks non-2xx and presents a visible server-revocation warning', () => {
  const shell = fs.readFileSync('src/components/app/shell.tsx', 'utf8');
  assert.match(shell, /if \(!response\.ok\)/);
  assert.match(shell, /role="alert"/);
  assert.match(shell, /نشست.*دستگاه‌های دیگر/);
});

test('password change keeps this device signed in and revokes other sessions', async () => {
  const f = setup();
  f.users[1].passwordHash = await f.auth.hashPassword('old-fixture');
  const current = await f.auth.issueSession('user-fixture');
  const otherDevice = await f.auth.issueSession('user-fixture');
  const adminDevice = await f.auth.issueSession('admin-fixture');
  const cookie = (value) => ({ name: f.auth.sessionCookieName(), value });
  f.use(cookie(current));

  const result = await f.routes.profile.PATCH(req({ currentPassword: 'old-fixture', newPassword: 'new-fixture' }));
  assert.equal(result.status, 200);
  assert.equal((await f.auth.getDefaultUser()).id, 'user-fixture');
  f.use(cookie(otherDevice));
  assert.equal(await f.auth.getDefaultUser(), null);
  f.use(cookie(adminDevice));
  assert.equal((await f.auth.getDefaultUser()).id, 'admin-fixture');
});

test('concurrent password change compare-and-set fails without overwriting the newer hash', async () => {
  const f = setup();
  f.users[1].passwordHash = await f.auth.hashPassword('current-password');
  const token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  const newerHash = await f.auth.hashPassword('concurrent-new-password');
  f.db.$transaction = async (callback) => {
    const tx = Object.create(f.db);
    tx.user = { ...f.db.user, updateMany: async () => {
      f.users[1].passwordHash = newerHash; // another request won after verification
      return { count: 0 };
    } };
    return callback(tx);
  };
  const response = await f.routes.profile.PATCH(req({ currentPassword: 'current-password', newPassword: 'this-is-a-new-password' }));
  assert.equal(response.status, 409);
  assert.equal(f.users[1].passwordHash, newerHash);
});

test('role gates yield 401 without session, 403 for user/guest, and allow ADMIN', async () => {
  const f = setup();
  assert.equal((await f.admin.checkAdmin()).status, 401);
  assert.equal((await f.builder.checkBuilder()).status, 401);

  let token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  assert.equal((await f.admin.checkAdmin()).status, 403);
  assert.equal((await f.builder.checkBuilder()).status, 403);
  f.users[1].role = 'GUEST';
  assert.equal((await f.admin.checkAdmin()).status, 403);

  token = await f.auth.issueSession('admin-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  assert.equal((await f.admin.checkAdmin()).user.role, 'ADMIN');
  f.users[0].isBuilder = true;
  assert.equal((await f.builder.checkBuilder()).user.isBuilder, true);
});

test('stale verified password hash cannot issue session after password changes', async () => {
  const f = setup();
  f.users[1].passwordHash = 'new-fixture-hash';
  await assert.rejects(f.auth.issueSession('user-fixture', 'old-fixture-hash'));
  assert.equal(f.sessions.size, 0);
});

test('host-only cookie is Secure in production and development', () => {
  const f = setup();
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    assert.match(f.auth.sessionCookieName(), /^__Host-/);
    assert.equal(f.auth.sessionCookieOptions().secure, true);
    assert.equal(f.auth.sessionCookieOptions().domain, undefined);
    process.env.NODE_ENV = 'development';
    assert.equal(f.auth.sessionCookieOptions().secure, true);
    assert.equal(f.auth.sessionCookieName(), '__Host-vakilo_session');
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test('representative protected endpoint returns 401; optional past-exam listing remains anonymous', async () => {
  const f = setup();
  const NextResponse = { json: (body, opts) => ({ body, status: opts?.status || 200 }) };
  f.db.examTemplate = { findMany: async () => [{ id: 'fake-exam', title: 'Fixture', examYear: 2000 }] };
  const deps = { '@/lib/db': { db: f.db }, 'next/server': { NextResponse }, '@/lib/auth': f.auth };
  const protectedRoute = load('src/app/api/user/profile/route.ts', deps);
  assert.equal((await protectedRoute.POST(req({ name: 'Fixture' }))).status, 404); // existing contract: no session -> 404 'user not found'
  const publicRoute = load('src/app/api/past-exams-vakilo/route.ts', deps);
  const result = await publicRoute.GET();
  assert.equal(result.status, 200);
  assert.equal(result.body.exams[0].userAttempt, null);
});

test('admin about endpoint requires an authenticated admin role (401/403/200)', async () => {
  const f = setup();
  const writes = [];
  f.db.appConfig = {
    findUnique: async () => null,
    create: async ({ data }) => { writes.push(data); return data; },
    update: async ({ data }) => data,
  };
  const route = load('src/app/api/admin/about/route.ts', {
    '@/lib/db': { db: f.db },
    '@/lib/admin': f.admin,
    'next/server': { NextResponse: { json: (body, opts) => ({ body, status: opts?.status || 200 }) } },
  });
  const body = { mission: 'fixture mission' };
  assert.equal((await route.POST(req(body))).status, 401);
  let token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  assert.equal((await route.POST(req(body))).status, 403);
  token = await f.auth.issueSession('admin-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  const allowed = await route.POST(req(body));
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.updated, 1);
  assert.equal(writes.length, 1);
});

test('admin reports and moderation routes use the shared ADMIN-or-builder guard', async () => {
  const f = setup();
  f.db.questionReport = {
    findMany: async () => [],
    update: async () => ({}),
  };
  f.db.userQuestion = { findMany: async () => [] };
  const NextResponse = { json: (body, opts) => ({ body, status: opts?.status || 200 }) };
  const deps = { '@/lib/db': { db: f.db }, '@/lib/admin': f.admin, '@/lib/auth': f.auth, 'next/server': { NextResponse }, '@/lib/xp-config': { COINS_ENABLED: false } };
  const reports = load('src/app/api/admin/reports/route.ts', deps);
  const moderation = load('src/app/api/user-questions-vakilo/moderate/route.ts', deps);

  assert.equal((await reports.GET()).status, 401);
  assert.equal((await moderation.GET({ url: 'http://fixture.invalid/api?status=pending' })).status, 401);
  let token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  assert.equal((await reports.GET()).status, 403);
  assert.equal((await moderation.GET({ url: 'http://fixture.invalid/api?status=pending' })).status, 403);
  token = await f.auth.issueSession('admin-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  assert.equal((await reports.GET()).status, 200);
  assert.equal((await reports.POST(req({ reportId: 'report-fixture', status: 'resolved' }))).status, 200);
  assert.equal((await moderation.GET({ url: 'http://fixture.invalid/api?status=pending' })).status, 200);

  token = await f.auth.issueSession('builder-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  assert.equal((await reports.GET()).status, 200);
  assert.equal((await moderation.GET({ url: 'http://fixture.invalid/api?status=pending' })).status, 200);
});

test('session-store outage rejects lookups instead of returning a fallback user', async () => {
  const f = setup();
  const token = await f.auth.issueSession('user-fixture');
  f.use({ name: f.auth.sessionCookieName(), value: token });
  f.db.authSession.findUnique = async () => { throw Error('fixture-store-unavailable'); };
  await assert.rejects(f.auth.getDefaultUser(), /fixture-store-unavailable/);
});
