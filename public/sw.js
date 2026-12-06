// ویکلا Service Worker v8 — cache bump پس از بازیابی بکاپ ۱۲۳۵
// (کش قدیمی v13-vakilo حاوی chunkهای نسخه بازسازی بود؛ با تغییر نسخه،
//  هندلر activate تمام کش‌های قدیمی را حذف و محتوای تازه را می‌گیرد)
// ============================================================
// ONLINE  : unchanged v6 behavior — SWR caching + write queue replay.
// OFFLINE : full local API engine — composes every /api/* response from
//           IndexedDB local state (seeded from /offline-seed.json) so the
//           app boots and runs with ZERO network: lessons, quizzes with
//           local grading, exams, flashcards SRS, review, bookmarks,
//           gamification, profile — everything.

// [نوبت ۳۶] ارتقای نسخه: پاکسازی اجباری کش‌های کهنهٔ همهٔ کلاینت‌ها (خروج مالک از نارنجی/چانک‌های کهنه)
const CACHE_VERSION = 'v130-or41-vakilay30';
// [vk] پیشوند «veykala» عمداً «vakilo» نیست:
// اسکریپت خودترمیمی داخل HTML هر کشی را که «vakilo» داشته باشد و نسخهٔ
// v41 نداشته باشد «کهنه» می‌بیند و پاک می‌کند → باعث حلقهٔ ریلود می‌شد.
const STATIC_CACHE = `veykala-static-${CACHE_VERSION}`;
const API_CACHE = `veykala-api-${CACHE_VERSION}`;
const PAGE_CACHE = `veykala-pages-${CACHE_VERSION}`;

const DB_NAME = 'vakilo-sw-queue';
const DB_VERSION = 1;
const REQ_STORE = 'queued-requests';

// Offline state DB
const ODB_NAME = 'vakilo-offline';
const ODB_VERSION = 1;
const KV_STORE = 'kv';

// [r31] '/' از پیش‌کش حذف شد: سند HTML هرگز نباید با accept غیر-HTML و cache-first
// پیش‌ذخیره/سرو شود (ریشهٔ «لود اشتباهی پوستهٔ قدیمی» — همیشه شبکه-اول برای ناوبری).
const STATIC_ASSETS = [
  '/vakilay-lesson9.html',
  '/manifest.json',
  '/manifest.json?v=4',
  '/logo.svg?v=vakilay5',
  '/favicon.png?v=5',
  '/icon.svg?v=5',
  '/apple-touch-icon.png?v=4',
  '/icon-192.png?v=4',
  '/icon-256.png?v=4',
  '/icon-512.png?v=4',
  '/icon-192.png',
  '/icon-256.png',
  '/icon-512.png',
  '/favicon.png',
  '/logo.svg',
  '/icon.svg',
  '/offline.html',
  '/vakilay-palette-v1.css',
  '/vakilay-edge-v2.css',
  '/vakilay-edge-v5.js',
  '/vakilay-polish-v2.css',
  '/vakilay-headings-v1.css',
  '/vakilay-ui-refine-v1.css',
  '/vakilay-ui-refine-v1.js',
  '/vakilay-card-motion-v3.css',
  '/vakilay-card-motion-v4.js',
  '/vakilay-premium-v2.css',
];

// API GET responses cached with stale-while-revalidate (offline reads)
// NOTE: /api/auth/me is NOT here — auth state is handled network-first (see fetch handler)
const API_CACHE_PATTERNS = [
  /\/api\/dashboard/,
  /\/api\/subjects/,
  /\/api\/lesson/,
  /\/api\/lessons/,
  /\/api\/user-content/,
  /\/api\/leaderboard/,
  /\/api\/achievements/,
  /\/api\/activities/,
  /\/api\/analytics/,
  /\/api\/study-plan/,
  /\/api\/study-planner/,
  /\/api\/review\/(next|stats)/,
  /\/api\/past-exams/,
  /\/api\/legal-library/,
  /\/api\/user-questions/,
  /\/api\/user-questions-vakilo/,
  /\/api\/vakilo-bookmarks/,
  /\/api\/bookmarks/,
  /\/api\/flashcards/,
  /\/api\/gamification\/(state|league)/,
  /\/api\/missions/,
  /\/api\/announcements/,
  /\/api\/about/,
  /\/api\/time-analysis/,
  /\/api\/search/,
  /\/api\/quiz\/[a-zA-Z0-9]+$/,
  /\/api\/practice\/(search|mistakes)/,
  /\/api\/avatar\/(state|shop)/,
];

// Endpoints whose writes are safely queueable while online-offline (replayed later)
const QUEUEABLE_PATTERNS = [
  /\/api\/lessons\/mark-read/,
  /\/api\/bookmarks/,
  /\/api\/vakilo-bookmarks\//,
  /\/api\/flashcards\/(review|create)/,
  /\/api\/review\/submit/,
  /\/api\/user-questions\/vote/,
  /\/api\/time-log/,
  /\/api\/gamification\/settings/,
  /\/api\/user\/profile/,
  /\/api\/auth\/profile/,
];

// Critical GETs warmed right after activation
const WARM_UP_ENDPOINTS = [
  '/api/auth/me',
  '/api/dashboard',
  '/api/subjects',
  '/api/gamification/state',
  '/api/missions',
  '/api/announcements',
  '/api/lessons/list',
  '/api/flashcards/due',
  '/api/review/next',
  '/api/review/stats',
  '/api/study-planner/today',
  '/api/about',
  '/api/achievements',
  '/api/activities',
];

// ===== Generic helpers =====
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });

const todayStr = () => new Date().toISOString().slice(0, 10);

function uid(prefix = 'l') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

const XP_FOR_LEVEL = (level) => Math.pow(Math.max(0, level - 1), 2) * 50;

// ===== Offline state DB (kv) =====
function openOdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(ODB_NAME, ODB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(KV_STORE)) {
        db.createObjectStore(KV_STORE, { keyPath: 'k' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kvGet(key, fallback = null) {
  try {
    const db = await openOdb();
    return new Promise((resolve) => {
      const tx = db.transaction(KV_STORE, 'readonly');
      const req = tx.objectStore(KV_STORE).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.v : fallback);
      req.onerror = () => resolve(fallback);
    });
  } catch { return fallback; }
}

async function kvSet(key, value) {
  try {
    const db = await openOdb();
    return new Promise((resolve) => {
      const tx = db.transaction(KV_STORE, 'readwrite');
      tx.objectStore(KV_STORE).put({ k: key, v: value });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch { return false; }
}

// ===== Request queue DB (existing v6 machinery) =====
function openQueueDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(REQ_STORE)) {
        db.createObjectStore(REQ_STORE, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function enqueueRequest(record) {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REQ_STORE, 'readwrite');
    tx.objectStore(REQ_STORE).add(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getQueuedRequests() {
  const db = await openQueueDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REQ_STORE, 'readonly');
    const req = tx.objectStore(REQ_STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function deleteQueuedRequest(id) {
  const db = await openQueueDb();
  return new Promise((resolve) => {
    const tx = db.transaction(REQ_STORE, 'readwrite');
    tx.objectStore(REQ_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

let isReplaying = false;
async function replayQueue() {
  if (isReplaying) return { replayed: 0 };
  isReplaying = true;
  let replayed = 0;
  try {
    const items = await getQueuedRequests();
    for (const item of items) {
      try {
        const res = await fetch(item.url, {
          method: item.method,
          headers: item.headers || { 'Content-Type': 'application/json' },
          body: item.body != null ? JSON.stringify(item.body) : undefined,
          credentials: 'same-origin',
        });
        if (res.ok || res.status === 400 || res.status === 401 || res.status === 404 || res.status === 409) {
          await deleteQueuedRequest(item.id);
          replayed++;
        }
      } catch {
        break;
      }
    }
  } catch {} finally {
    isReplaying = false;
  }
  return { replayed };
}

// ===== Seed loading =====
async function ensureSeed() {
  const existing = await kvGet('seed');
  if (existing && existing.questions) return existing;
  try {
    // [نوبت ۳۶ — بستهٔ ج] URL نسخه‌دار seed: هنگام تغییر محتوای درس‌ها این هش باید با sha256 فایل به‌روز شود
    const res = await fetch('/offline-seed.json?v=67c18af084', { cache: 'no-store' });
    if (res.ok) {
      const seed = await res.json();
      await kvSet('seed', seed);
      return seed;
    }
  } catch {}
  // [نوبت ۳۰ — H-5] fallback نسخهٔ Cache حذف شد: seed فقط یک‌جا (IndexedDB) ذخیره می‌شود؛
  // پیش‌کش SW هم دیگر فایل 1.7MB را حمل نمی‌کند (حذف از STATIC_ASSETS).
  return existing;
}

// ===== Default local user =====
async function ensureLocalUser() {
  let user = await kvGet('user');
  if (!user) {
    // Try to inherit identity from the last cached /api/auth/me
    let cached = null;
    try {
      const cache = await caches.open(API_CACHE);
      const me = await cache.match('/api/auth/me');
      if (me) { const d = await me.json(); cached = d.user; }
    } catch {}
    user = {
      id: cached?.id || uid('u'),
      name: cached?.name || 'کاربر ویکلا',
      email: cached?.email || 'local@vakilo.ir',
      role: cached?.role || 'USER',
      xp: 0, level: 1, coins: 0,
      hearts: 5, heartsMax: 5,
      streak: 0, lastActiveDate: null,
      totalQuizzes: 0, totalCorrect: 0, totalQuestions: 0, totalLessons: 0,
      avatar: null, avatarItems: [], equippedAvatar: null,
      soundEnabled: true, vibrationEnabled: true, freezeCount: 0,
      createdAt: new Date().toISOString(),
      localOnly: !cached,
    };
    await kvSet('user', user);
  }
  return user;
}

async function saveLocalUser(user) { await kvSet('user', user); }

// Local state accessors
async function getState(key, fallback) { return kvGet(key, fallback); }
async function setState(key, value) { return kvSet(key, value); }

function bumpStreakLocal(user) {
  const today = todayStr();
  if (user.lastActiveDate === today) return user;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  user.streak = user.lastActiveDate === yesterday ? user.streak + 1 : 1;
  user.lastActiveDate = today;
  return user;
}

function addXpLocal(user, amount) {
  if (amount <= 0) return { user, leveledUp: false, newLevel: user.level };
  const newXp = user.xp + amount;
  const newLevel = Math.floor(Math.sqrt(newXp / 50)) + 1;
  const leveledUp = newLevel > user.level;
  user.xp = newXp;
  user.level = newLevel;
  user.coins += Math.floor(amount / 5);
  return { user, leveledUp, newLevel };
}

async function recordWeekly(data) {
  const stats = (await getState('weeklyStats', {})) || {};
  const t = todayStr();
  const cur = stats[t] || { xpEarned: 0, quizzesTaken: 0, correctCount: 0, questionsAns: 0, lessonsRead: 0 };
  cur.xpEarned += data.xpEarned || 0;
  cur.quizzesTaken += data.quizzesTaken || 0;
  cur.correctCount += data.correctCount || 0;
  cur.questionsAns += data.questionsAns || 0;
  cur.lessonsRead += data.lessonsRead || 0;
  stats[t] = cur;
  await setState('weeklyStats', stats);
}

async function recordActivity(type, title, detail, xp) {
  const acts = (await getState('activities', [])) || [];
  acts.unshift({ id: uid('a'), type, title, detail: detail || null, xp: xp || 0, createdAt: new Date().toISOString() });
  await setState('activities', acts.slice(0, 50));
}

async function updateMissionLocal(type, amount) {
  const seed = await ensureSeed();
  const user = await ensureLocalUser();
  await bumpStreakLocal(user); await saveLocalUser(user);
  const mstate = (await getState('missionsState', null)) || { date: todayStr(), progress: {} };
  if (mstate.date !== todayStr()) { mstate.date = todayStr(); mstate.progress = {}; }
  for (const m of (seed.missions || [])) {
    if (m.type !== type) continue;
    const cur = mstate.progress[m.id] || { progress: 0, completed: false, claimedAt: null };
    if (cur.completed) continue;
    cur.progress = Math.min(m.target, cur.progress + amount);
    if (cur.progress >= m.target) cur.completed = true;
    mstate.progress[m.id] = cur;
  }
  await setState('missionsState', mstate);
}

// SM-2 shared by review + flashcards
function sm2(item, quality) {
  let ease = item.ease ?? 2.5, interval = item.interval ?? 0, repetitions = item.repetitions ?? 0, lapses = item.lapses ?? 0, status = item.status || 'learning';
  if (quality >= 3) {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * ease);
    repetitions++;
    status = 'review';
    ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ease < 1.3) ease = 1.3;
  } else {
    repetitions = 0; interval = 1; lapses++; status = 'relearning';
    ease = Math.max(1.3, ease - 0.2);
  }
  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + interval);
  return { ease, interval, repetitions, lapses, status, nextReviewAt: nextReviewAt.toISOString() };
}

// ============================================================
// OFFLINE ENGINE — GET handlers (compose from seed + local state)
// ============================================================

function qOut(q) {
  return {
    id: q.id, stem: q.stem,
    choices: [q.choice1, q.choice2, q.choice3, q.choice4],
    correctChoice: q.correctChoice, explanation: q.explanation, hint: q.hint,
    difficulty: q.difficulty, year: q.year, tags: q.tags, topic: q.topic,
  };
}

async function handleGet(url) {
  const path = url.pathname;
  const sp = url.searchParams;
  const seed = await ensureSeed();
  if (!seed || !seed.questions) return null;
  const user = await ensureLocalUser();

  // ---- auth/me ----
  if (path === '/api/auth/me') {
    return json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }

  // ---- subjects (list) ----
  if (path === '/api/subjects') {
    const progress = (await getState('topicProgress', {})) || {};
    const subjects = (seed.subjects || []).map((s) => {
      const topics = (s.topics || []).map((t) => {
        const p = progress[t.id];
        return {
          id: t.id, title: t.title, description: t.description, order: t.order,
          isRead: p?.isRead || false, correctCount: p?.correctCount || 0,
          totalAnswered: p?.totalAnswered || 0, masteryLevel: p?.masteryLevel || 0,
          questionCount: t.questionCount,
        };
      });
      const readTopics = topics.filter((t) => t.isRead).length;
      const totalQuestions = topics.reduce((a, t) => a + (t.questionCount || 0), 0);
      return {
        id: s.id, slug: s.slug, title: s.title, description: s.description,
        icon: s.icon, color: s.color, order: s.order,
        totalTopics: topics.length, readTopics, totalQuestions,
        progress: topics.length ? Math.round((readTopics / topics.length) * 100) : 0,
        topics,
      };
    });
    return json({ subjects });
  }

  // ---- subjects/[slug] ----
  const slugMatch = path.match(/^\/api\/subjects\/([^/]+)$/);
  if (slugMatch) {
    const s = (seed.subjects || []).find((x) => x.slug === slugMatch[1]);
    if (!s) return json({ error: 'subject not found' }, 404);
    const progress = (await getState('topicProgress', {})) || {};
    const topics = (s.topics || []).map((t) => {
      const p = progress[t.id];
      return {
        id: t.id, title: t.title, description: t.description, order: t.order,
        chapter: t.chapter, chapterDesc: t.chapterDesc, chapterOrder: t.chapterOrder,
        duration: t.duration || 10, questionCount: t.questionCount,
        hasLesson: s.slug === 'civil-law' && t.title === 'اهلیت و احوال شخصیه' ? false : !!t.lessonContent,
        isRead: p?.isRead || false, correctCount: p?.correctCount || 0,
        totalAnswered: p?.totalAnswered || 0, masteryLevel: p?.masteryLevel || 0,
      };
    });
    const readTopics = topics.filter((t) => t.isRead).length;
    return json({
      subject: {
        id: s.id, slug: s.slug, title: s.title, description: s.description,
        icon: s.icon, color: s.color, order: s.order,
        totalTopics: topics.length, readTopics,
        progress: topics.length ? Math.round((readTopics / topics.length) * 100) : 0,
        topics,
      },
    });
  }

  // ---- lesson/[topicId] ----
  const lessonMatch = path.match(/^\/api\/lesson\/([^/]+)$/);
  if (lessonMatch) {
    const topicId = lessonMatch[1];
    for (const s of seed.subjects || []) {
      const t = (s.topics || []).find((x) => x.id === topicId);
      if (t) {
        if (s.slug === 'civil-law' && t.title === 'اهلیت و احوال شخصیه') return json({error:'این درسنامه حذف شده است'},404);
        const progress = (await getState('topicProgress', {})) || {};
        return json({
          topic: {
            id: t.id, title: t.title, description: t.description, order: t.order,
            subjectId: s.id,
            subject: { id: s.id, title: s.title, slug: s.slug, color: s.color, icon: s.icon },
          },
          lesson: {
            id: 'lesson-' + t.id,
            content: t.lessonContent || 'محتوای این درس به‌زودی اضافه می‌شود.',
            richHtml: (s.slug === 'civil-law' && t.title === 'سقوط تعهدات') ? 'VAKILAY_LESSON9_V1' : null,
            duration: t.duration || 10,
            updatedAt: seed.generatedAt,
          },
          isRead: progress[t.id]?.isRead || false,
        });
      }
    }
    return json({ error: 'lesson not found' }, 404);
  }

  // ---- dashboard ----
  if (path === '/api/dashboard') {
    const progress = (await getState('topicProgress', {})) || {};
    const acts = ((await getState('activities', [])) || []).slice(0, 6);
    const mstate = (await getState('missionsState', null));
    const accuracy = user.totalQuestions > 0 ? Math.round((user.totalCorrect / user.totalQuestions) * 100) : 0;
    const subjectsOut = (seed.subjects || []).map((s) => {
      const totalTopics = (s.topics || []).length;
      const totalQuestions = (s.topics || []).reduce((a, t) => a + (t.questionCount || 0), 0);
      const readTopics = (s.topics || []).filter((t) => progress[t.id]?.isRead).length;
      return {
        id: s.id, slug: s.slug, title: s.title, description: s.description,
        icon: s.icon, color: s.color, order: s.order,
        totalTopics, readTopics, totalQuestions,
        progress: totalTopics ? Math.round((readTopics / totalTopics) * 100) : 0,
      };
    });
    const totalTopics = subjectsOut.reduce((a, s) => a + s.totalTopics, 0);
    const readTopicsAll = subjectsOut.reduce((a, s) => a + s.readTopics, 0);
    const missions = (seed.missions || []).map((m) => {
      const cur = mstate?.date === todayStr() ? (mstate.progress[m.id] || {}) : {};
      return {
        id: m.id, slug: m.slug, title: m.title, description: m.description,
        icon: m.icon, color: m.color, type: m.type, target: m.target,
        xpReward: m.xpReward, coinReward: m.coinReward,
        progress: cur.progress || 0, completed: cur.completed || false, claimedAt: cur.claimedAt || null,
      };
    });
    const badges = seed.badges || [];
    const earnedIds = ((await getState('earnedBadges', [])) || []);
    const weeklyStats = (await getState('weeklyStats', {})) || {};
    const dayNames = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
    const weeklyData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const ds = d.toISOString().slice(0, 10);
      const st = weeklyStats[ds] || {};
      weeklyData.push({
        date: ds, dayName: dayNames[d.getDay()],
        xpEarned: st.xpEarned || 0, quizzesTaken: st.quizzesTaken || 0,
        correctCount: st.correctCount || 0, questionsAns: st.questionsAns || 0, lessonsRead: st.lessonsRead || 0,
      });
    }
    const leaderboard = (seed.leaderboard || []).map((l) => l.isUser ? { ...l, xp: user.xp, level: user.level, name: user.name } : l);
    const userRank = leaderboard.findIndex((e) => e.isUser) + 1;
    return json({
      user: {
        id: user.id, name: user.name, avatar: user.avatar, xp: user.xp, level: user.level,
        streak: user.streak, coins: user.coins, accuracy,
        totalQuizzes: user.totalQuizzes, totalCorrect: user.totalCorrect,
        totalQuestions: user.totalQuestions, totalLessons: user.totalLessons,
      },
      progress: {
        currentLevelXp: XP_FOR_LEVEL(user.level),
        nextLevelXp: XP_FOR_LEVEL(user.level + 1),
        levelProgress: Math.max(0, Math.min(1, (user.xp - XP_FOR_LEVEL(user.level)) / Math.max(1, XP_FOR_LEVEL(user.level + 1) - XP_FOR_LEVEL(user.level)))),
      },
      stats: {
        totalSubjects: subjectsOut.length, totalTopics, readTopics: readTopicsAll,
        totalQuestionsAvailable: subjectsOut.reduce((a, s) => a + s.totalQuestions, 0),
        overallProgress: totalTopics ? Math.round((readTopicsAll / totalTopics) * 100) : 0,
        weeklyXpTotal: weeklyData.reduce((a, d) => a + d.xpEarned, 0),
        weeklyQuizzesTotal: weeklyData.reduce((a, d) => a + d.quizzesTaken, 0),
      },
      weeklyChart: weeklyData,
      dailyChallenge: null,
      recentActivities: acts,
      subjects: subjectsOut,
      leaderboard,
      userRank,
      missions,
      badges: {
        earned: badges.filter((b) => earnedIds.includes(b.id)).map((b) => ({ ...b, earnedAt: new Date().toISOString() })),
        available: badges,
        totalEarned: earnedIds.length,
        totalBadges: badges.length,
      },
    });
  }

  // ---- practice/search ----
  if (path === '/api/practice/search') {
    const q = (sp.get('q') || '').trim();
    const subjectSlug = sp.get('subject');
    const difficulty = sp.get('difficulty');
    const limit = Math.min(50, parseInt(sp.get('limit') || '20', 10));
    const offset = parseInt(sp.get('offset') || '0', 10);
    const bookmarks = new Set(((await getState('bookmarks', [])) || []).map((b) => b.questionId));
    const answers = (await getState('answers', [])) || [];
    const wrongIds = new Set(answers.filter((a) => !a.isCorrect).map((a) => a.questionId));
    let list = seed.questions || [];
    if (subjectSlug) list = list.filter((x) => x.topic?.subject?.slug === subjectSlug);
    if (difficulty) list = list.filter((x) => x.difficulty === difficulty);
    if (q) list = list.filter((x) => (x.stem || '').includes(q) || (x.explanation || '').includes(q) || (x.tags || '').includes(q));
    const total = list.length;
    list = list.slice(offset, offset + limit);
    return json({
      questions: list.map((x) => ({
        id: x.id, stem: x.stem,
        choices: [x.choice1, x.choice2, x.choice3, x.choice4],
        correctChoice: x.correctChoice, explanation: x.explanation, hint: x.hint,
        difficulty: x.difficulty, year: x.year, tags: x.tags, topic: x.topic,
        isBookmarked: bookmarks.has(x.id), isWrongBefore: wrongIds.has(x.id),
      })),
      total, hasMore: offset + limit < total, offset, limit,
    });
  }

  // ---- practice/mistakes ----
  if (path === '/api/practice/mistakes') {
    const answers = (await getState('answers', [])) || [];
    const wrongIds = new Set(answers.filter((a) => !a.isCorrect).map((a) => a.questionId));
    const correctIds = new Set(answers.filter((a) => a.isCorrect).map((a) => a.questionId));
    const stillWrong = [...wrongIds].filter((id) => !correctIds.has(id));
    const questions = (seed.questions || []).filter((x) => stillWrong.includes(x.id)).map(qOut);
    return json({ questions, total: questions.length });
  }

  // ---- quiz result GET /api/quiz/[attemptId] ----
  const quizGet = path.match(/^\/api\/quiz\/([a-zA-Z0-9-]+)$/);
  if (quizGet) {
    const attempts = (await getState('attempts', [])) || [];
    const attempt = attempts.find((a) => a.id === quizGet[1]);
    if (!attempt) return json({ error: 'attempt not found' }, 404);
    const answers = ((await getState('answers', [])) || []).filter((a) => a.attemptId === attempt.id);
    const qMap = new Map((seed.questions || []).map((q) => [q.id, q]));
    return json({
      attemptId: attempt.id,
      totalQuestions: attempt.totalQuestions,
      correctCount: attempt.correctCount,
      accuracy: attempt.totalQuestions ? Math.round((attempt.correctCount / attempt.totalQuestions) * 100) : 0,
      xpEarned: attempt.xpEarned,
      isExam: !!attempt.isExam,
      details: answers.map((a, idx) => {
        const q = qMap.get(a.questionId);
        return {
          questionId: a.questionId, stem: q?.stem, selectedChoice: a.selectedChoice,
          correctChoice: q?.correctChoice, isCorrect: a.isCorrect, explanation: q?.explanation,
          choices: q ? [q.choice1, q.choice2, q.choice3, q.choice4] : [],
          difficulty: q?.difficulty, year: q?.year, index: idx,
        };
      }),
    });
  }

  // ---- past exams ----
  if (path === '/api/past-exams') {
    const year = sp.get('year');
    if (year) {
      const questions = (seed.questions || []).filter((x) => x.year === year).map(qOut);
      return json({ year, count: questions.length, questions });
    }
    return json({ years: seed.pastExamYears || [], totalQuestions: (seed.questions || []).filter((x) => x.year).length });
  }

  // ---- past-exams-vakilo (exam templates catalog + user attempts) ----
  if (path === '/api/past-exams-vakilo') {
    const allAttempts = ((await getState('examAttempts', [])) || []).filter((a) => a.status === 'completed');
    const exams = (seed.examTemplates || []).map((t) => {
      const attempts = allAttempts.filter((a) => a.templateId === t.id);
      attempts.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
      const best = attempts.length ? Math.max(...attempts.map((a) => a.score || 0)) : null;
      return {
        id: t.id, title: t.title, description: t.description,
        examYear: t.examYear, examSession: t.examSession, examCenter: t.examCenter,
        questionCount: t.questionCount, durationMin: t.durationMin,
        userAttempt: attempts.length ? { id: attempts[0].id, score: attempts[0].score, status: 'completed', bestScore: best } : null,
      };
    });
    return json({ exams });
  }
  if (path === '/api/past-exams-vakilo/trend') {
    const attempts = ((await getState('examAttempts', [])) || []).filter((a) => a.mode === 'past_exam' && a.status === 'completed');
    return json({
      attempts: attempts.map((a) => ({ id: a.id, title: a.title, score: a.score || 0, totalQuestions: a.totalQuestions, startedAt: a.startedAt })),
    });
  }

  // ---- legal library ----
  if (path === '/api/legal-library') {
    const lawSlug = sp.get('law');
    const category = sp.get('category');
    const query = (sp.get('q') || '').trim();
    let docs = seed.legal || [];
    if (lawSlug) docs = docs.filter((d) => d.lawSlug === lawSlug);
    if (category) docs = docs.filter((d) => d.category === category);
    if (query) docs = docs.filter((d) => (d.content || '').includes(query) || (d.title || '').includes(query));
    const byLaw = new Map();
    for (const d of docs) {
      if (!byLaw.has(d.lawTitle)) byLaw.set(d.lawTitle, []);
      byLaw.get(d.lawTitle).push(d);
    }
    const allLawsMap = new Map();
    const allCatMap = new Map();
    for (const d of seed.legal || []) {
      allLawsMap.set(d.lawSlug, (allLawsMap.get(d.lawSlug) || 0) + 1);
      if (d.category) allCatMap.set(d.category, (allCatMap.get(d.category) || 0) + 1);
    }
    return json({
      laws: Array.from(byLaw.entries()).map(([title, arts]) => ({
        lawSlug: title, lawTitle: title, articleCount: arts.length, articles: arts,
      })),
      allLaws: Array.from(allLawsMap.entries()).map(([slug, count]) => {
        const t = (seed.legal || []).find((d) => d.lawSlug === slug);
        return { slug, title: t?.lawTitle || slug, count };
      }),
      allCategories: Array.from(allCatMap.entries()).map(([name, count]) => ({ name, count })),
    });
  }
  if (path === '/api/legal-library/article') {
    const id = sp.get('id');
    const doc = (seed.legal || []).find((d) => d.id === id);
    if (!doc) return json({ error: 'not found' }, 404);
    return json({
      article: { ...doc, questions: [] },
    });
  }
  if (path === '/api/legal-library/search') {
    const q = (sp.get('q') || '').trim();
    const lawSlug = sp.get('law');
    let all = seed.legal || [];
    if (q.length < 2) {
      return json({ articles: all, total: all.length, query: q });
    }
    all = all.filter((d) => (d.content || '').includes(q) || (d.title || '').includes(q) || (d.lawTitle || '').includes(q) || d.articleNumber === q || (d.tags || '').includes(q));
    if (lawSlug) all = all.filter((d) => d.lawSlug === lawSlug);
    all = all.slice(0, 100);
    const byLaw = new Map();
    for (const a of all) {
      if (!byLaw.has(a.lawSlug)) byLaw.set(a.lawSlug, { lawTitle: a.lawTitle, articles: [] });
      byLaw.get(a.lawSlug).articles.push(a);
    }
    return json({ laws: Array.from(byLaw.values()), total: all.length, query: q });
  }

  // ---- global search ----
  if (path === '/api/search') {
    const q = (sp.get('q') || '').trim();
    if (!q) return json({ results: [] });
    const results = [];
    for (const s of seed.subjects || []) {
      if ((s.title || '').includes(q) || (s.description || '').includes(q)) {
        results.push({ type: 'subject', id: s.id, title: s.title, subtitle: s.description || '', icon: s.icon, color: s.color, slug: s.slug });
      }
      for (const t of s.topics || []) {
        if ((t.title || '').includes(q) || (t.description || '').includes(q)) {
          results.push({ type: 'topic', id: t.id, title: t.title, subtitle: s.title, icon: s.icon, color: s.color, topicId: t.id });
        }
      }
      if (results.length > 15) break;
    }
    if (results.length < 12) {
      for (const x of seed.questions || []) {
        if ((x.stem || '').includes(q)) {
          results.push({ type: 'question', id: x.id, title: x.stem.slice(0, 60), subtitle: x.topic?.subject?.title || '', icon: 'brain', color: x.topic?.subject?.color || 'gold', slug: x.topic?.subject?.slug });
          if (results.length >= 16) break;
        }
      }
    }
    if (results.length < 18) {
      for (const d of seed.legal || []) {
        if ((d.content || '').includes(q) || (d.title || '').includes(q)) {
          results.push({ type: 'legal', id: d.id, title: d.title || ('ماده ' + d.articleNumber), subtitle: d.lawTitle, icon: 'book', color: 'sky', lawSlug: d.lawSlug, articleNumber: d.articleNumber });
          if (results.length >= 20) break;
        }
      }
    }
    return json({ results });
  }

  // ---- flashcards ----
  if (path === '/api/flashcards/due') {
    const cards = (await getState('flashcards', [])) || [];
    const reviewedKeys = new Set((await getState('globalReviewedKeys', [])) || []);
    const now = Date.now();
    const duePersonal = cards.filter((c) => new Date(c.nextReviewAt || 0).getTime() <= now).slice(0, 50);
    const dueGlobals = (seed.globalFlashcards || []).filter((c) => !reviewedKeys.has(c.front + '|' + c.back)).slice(0, 50);
    const all = [
      ...duePersonal.map((c) => ({ id: c.id, front: c.front, back: c.back, subjectId: c.subjectId, isGlobal: false, isNew: false, ease: c.ease, interval: c.interval, repetitions: c.repetitions })),
      ...dueGlobals.map((c) => ({ id: c.id, front: c.front, back: c.back, subjectId: c.subjectId, isGlobal: true, isNew: true, ease: 2.5, interval: 0, repetitions: 0 })),
    ];
    return json({ cards: all, total: all.length });
  }
  if (path === '/api/flashcards/stats') {
    const cards = (await getState('flashcards', [])) || [];
    const now = Date.now();
    const dueToday = cards.filter((c) => new Date(c.nextReviewAt || 0).getTime() <= now).length;
    const learning = cards.filter((c) => c.status === 'learning').length;
    const review = cards.filter((c) => c.status === 'review').length;
    const mastered = cards.filter((c) => c.status === 'mastered').length;
    const remembered = cards.filter((c) => (c.repetitions || 0) >= 1 && (c.ease || 0) >= 2.0).length;
    const forecast = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const count = cards.filter((c) => {
        const t = new Date(c.nextReviewAt || 0).getTime();
        return t >= d.getTime() && t < next.getTime();
      }).length;
      forecast.push({ date: d.toISOString().slice(0, 10), count });
    }
    return json({
      dueToday, totalCards: cards.length, learning, review, mastered,
      retentionRate: cards.length ? Math.round((remembered / cards.length) * 100) : 0,
      forecast,
    });
  }
  if (path === '/api/flashcards/mine') {
    const tab = sp.get('tab') || 'mine';
    const cards = (await getState('flashcards', [])) || [];
    if (tab === 'bookmarked') {
      const fb = new Set(((await getState('flashcardBookmarks', [])) || []).map((x) => x.cardId));
      return json({ cards: cards.filter((c) => fb.has(c.id)) });
    }
    return json({ cards });
  }

  // ---- review (spaced repetition) ----
  if (path === '/api/review/next') {
    const answers = (await getState('answers', [])) || [];
    const ritems = (await getState('reviewItems', {})) || {};
    const qMap = new Map((seed.questions || []).map((q) => [q.id, q]));
    const now = Date.now();
    const wrongIds = [...new Set(answers.filter((a) => !a.isCorrect).map((a) => a.questionId))];
    const questions = [];
    for (const qid of wrongIds) {
      const q = qMap.get(qid);
      if (!q) continue;
      const item = ritems[qid];
      if (item) {
        if (new Date(item.nextReviewAt).getTime() <= now) {
          questions.push({ id: 'r-' + qid, questionId: qid, isNew: false, ...item, question: qOut(q) });
        }
      } else {
        questions.push({ id: 'new-' + qid, questionId: qid, isNew: true, ease: 2.5, interval: 0, repetitions: 0, lapses: 0, status: 'learning', question: qOut(q) });
      }
      if (questions.length >= 20) break;
    }
    const totalReviewItems = Object.keys(ritems).length;
    const learnedCount = Object.values(ritems).filter((x) => x.status === 'review').length;
    const learningCount = Object.values(ritems).filter((x) => x.status === 'learning').length;
    return json({
      questions,
      dueCount: questions.length,
      stats: { totalReviewItems, learnedCount, learningCount, dueToday: questions.length },
    });
  }
  if (path === '/api/review/stats') {
    const ritems = (await getState('reviewItems', {})) || {};
    const now = Date.now();
    const vals = Object.values(ritems);
    const dueToday = vals.filter((x) => new Date(x.nextReviewAt).getTime() <= now).length;
    const tomorrow = now + 86400000;
    const dueTomorrow = vals.filter((x) => new Date(x.nextReviewAt).getTime() > now && new Date(x.nextReviewAt).getTime() <= tomorrow).length;
    let totalReviews = 0, successfulReviews = 0;
    for (const item of vals) { totalReviews += (item.repetitions || 0) + (item.lapses || 0); successfulReviews += (item.repetitions || 0); }
    const forecast = {};
    for (const item of vals) {
      const t = new Date(item.nextReviewAt).getTime();
      if (t >= now && t <= now + 7 * 86400000) {
        const k = new Date(item.nextReviewAt).toISOString().slice(0, 10);
        forecast[k] = (forecast[k] || 0) + 1;
      }
    }
    return json({
      totalItems: vals.length, dueToday, dueTomorrow,
      learnedItems: vals.filter((x) => x.status === 'review').length,
      learningItems: vals.filter((x) => x.status === 'learning').length,
      relearningItems: vals.filter((x) => x.status === 'relearning').length,
      retentionRate: totalReviews ? Math.round((successfulReviews / totalReviews) * 100) : 0,
      forecast,
    });
  }

  // ---- bookmarks ----
  if (path === '/api/bookmarks') {
    const bookmarks = (await getState('bookmarks', [])) || [];
    const qMap = new Map((seed.questions || []).map((q) => [q.id, q]));
    const subjectFilter = sp.get('subject');
    const search = (sp.get('q') || '').trim();
    let mapped = bookmarks.map((b) => {
      const q = qMap.get(b.questionId);
      return {
        id: b.questionId, questionId: b.questionId, note: b.note || null, createdAt: b.createdAt,
        stem: q?.stem || '', choices: q ? [q.choice1, q.choice2, q.choice3, q.choice4] : [],
        correctChoice: q?.correctChoice, explanation: q?.explanation, difficulty: q?.difficulty,
        year: q?.year, topic: q?.topic || null,
      };
    }).filter((b) => b.stem);
    if (subjectFilter) mapped = mapped.filter((b) => b.topic?.subject?.slug === subjectFilter);
    if (search) mapped = mapped.filter((b) => b.stem.includes(search));
    return json({ bookmarks: mapped, count: mapped.length });
  }

  // ---- vakilo-bookmarks (legal + flashcards) ----
  if (path === '/api/vakilo-bookmarks/legal') {
    return json({ bookmarks: (await getState('legalBookmarks', [])) || [] });
  }
  if (path === '/api/vakilo-bookmarks/flashcards') {
    return json({ bookmarks: (await getState('flashcardBookmarks', [])) || [] });
  }

  // ---- gamification state ----
  if (path === '/api/gamification/state') {
    const u = bumpStreakLocal({ ...user });
    await saveLocalUser(u);
    const base = 100, mult = 1.5;
    const levelThreshold = (n) => n <= 1 ? 0 : Math.round(base * mult * (Math.pow(mult, n - 1) - 1) / (mult - 1));
    const cur = levelThreshold(u.level), next = levelThreshold(u.level + 1);
    return json({
      name: u.name, xp: u.xp, level: u.level,
      levelProgress: next === cur ? 1 : Math.max(0, Math.min(1, (u.xp - cur) / (next - cur))),
      xpToNextLevel: Math.max(0, next - u.xp),
      coins: u.coins, hearts: u.hearts, heartsMax: u.heartsMax,
      nextHeartInSec: 0,
      streak: u.streak, freezeCount: u.freezeCount,
      soundEnabled: u.soundEnabled, vibrationEnabled: u.vibrationEnabled,
    });
  }
  if (path === '/api/gamification/league') {
    const members = [
      ...(seed.leaderboard || []).filter((l) => !l.isUser).map((l) => ({
        id: l.id, userId: l.id, name: l.name, avatar: null, level: l.level || 1,
        xpEarned: Math.max(0, l.xp - 800), rank: null, isBot: true,
      })),
      { id: 'me', userId: user.id, name: user.name, avatar: user.avatar || null, level: user.level, xpEarned: user.xp, rank: null, isBot: false },
    ].sort((a, b) => b.xpEarned - a.xpEarned).map((m, i) => ({ ...m, rank: i + 1 }));
    const userRank = members.findIndex((m) => !m.isBot) + 1;
    const weekMs = 7 * 86400000;
    const timeLeft = weekMs - (Date.now() % weekMs);
    return json({
      tier: 'bronze',
      tierLabel: 'لیگ برنز',
      tierColor: { bg: 'bg-amber-100', text: 'text-amber-700', gradient: 'from-amber-400 to-amber-600' },
      nextTier: 'silver',
      weekNumber: Math.ceil(Date.now() / weekMs) % 52,
      year: new Date().getFullYear(),
      members,
      userRank,
      userXpEarned: user.xp,
      promotionZone: members.slice(0, 3).map((m) => m.userId),
      demotionZone: members.slice(-3).map((m) => m.userId),
      promotionCount: 3,
      demotionCount: 3,
      daysLeft: Math.floor(timeLeft / 86400000),
      hoursLeft: Math.floor((timeLeft % 86400000) / 3600000),
    });
  }

  // ---- missions / achievements / activities / announcements / about / leaderboard ----
  if (path === '/api/missions' || path === '/api/gamification/missions') {
    const mstate = (await getState('missionsState', null));
    return json({
      missions: (seed.missions || []).map((m) => {
        const cur = mstate?.date === todayStr() ? (mstate.progress[m.id] || {}) : {};
        return {
          id: m.id, slug: m.slug, title: m.title, description: m.description,
          icon: m.icon, color: m.color, type: m.type, target: m.target,
          xpReward: m.xpReward, coinReward: m.coinReward,
          progress: cur.progress || 0, completed: cur.completed || false, claimedAt: cur.claimedAt || null,
        };
      }),
    });
  }
  if (path === '/api/achievements') {
    const badges = seed.badges || [];
    const earnedIds = ((await getState('earnedBadges', [])) || []);
    const earnedMap = new Map(earnedIds.map((id) => [id, new Date().toISOString()]));
    return json({
      badges: badges.map((b) => ({
        ...b, earned: earnedMap.has(b.id), earnedAt: earnedMap.get(b.id) || null,
      })),
      totalEarned: earnedIds.length,
      totalBadges: badges.length,
    });
  }
  if (path === '/api/activities') {
    return json({ activities: (await getState('activities', [])) || [] });
  }
  if (path === '/api/announcements') {
    return json({ announcements: seed.announcements || [] });
  }
  if (path === '/api/about') {
    return json({ about: seed.about || { vision: '', values: [], contact: {} } });
  }
  if (path === '/api/leaderboard') {
    const lb = (seed.leaderboard || []).map((l, i) => ({
      ...l, rank: i + 1,
      ...(l.isUser ? { xp: user.xp, level: user.level, name: user.name } : {}),
    })).sort((a, b) => b.xp - a.xp).map((l, i) => ({ ...l, rank: i + 1 }));
    return json({ leaderboard: lb, userRank: lb.find((e) => e.isUser)?.rank || null });
  }

  // ---- study planner ----
  if (path === '/api/study-planner/today') {
    const plan = await getState('plan', null);
    if (!plan || !plan.items || plan.items.length === 0) {
      return json({ hasPlan: false, todayItems: [], suggestion: null, isRestDay: false });
    }
    const progress = (await getState('topicProgress', {})) || {};
    const dayIdx = Math.min(plan.items.length - 1, Math.floor((Date.now() - new Date(plan.createdAt).getTime()) / 86400000));
    const removedTopic = (seed.subjects || []).find(s=>s.slug==='civil-law')?.topics?.find(t=>t.title==='اهلیت و احوال شخصیه')?.id;
    const isWithdrawn = it => !!it && ((removedTopic && it.topicId===removedTopic) || String(it.title||'').includes('اهلیت و احوال شخصیه'));
    const todayItems = (plan.items[Math.max(0, dayIdx)] || []).filter(it=>it.done || !isWithdrawn(it)).map((it) => ({
      ...it, done: progress[it.topicId]?.isRead || false,
    }));
    return json({ hasPlan: true, todayItems, suggestion: isWithdrawn(plan.suggestion) ? null : plan.suggestion || null, isRestDay: false });
  }
  if (path === '/api/study-planner/week') {
    const plan = await getState('plan', null);
    return json({ hasPlan: !!plan, days: plan?.items?.slice(0, 7) || [] });
  }

  // ---- user content (user lessons) ----
  if (path === '/api/user-content') {
    const type = sp.get('type') || 'lessons';
    const items = ((await getState('userContent', [])) || []).filter((x) => x.type === type);
    return json({ items });
  }

  // ---- avatar ----
  if (path === '/api/avatar/state') {
    return json({ user, items: user.avatarItems || [], equipped: user.equippedAvatar || null });
  }
  if (path === '/api/avatar/shop') {
    return json({ items: seed.avatarItems || [], coins: user.coins, owned: user.avatarItems || [] });
  }

  // ---- analytics / time ----
  // The local engine cannot reconstruct the server analytics contract. Return an
  // explicit error instead of a partial 200 response that crashes the views.
  if (path === '/api/analytics' || path === '/api/analytics/dashboard') {
    return json({ error: 'offline', message: 'اطلاعات تحلیل در دسترس نیست؛ سایت را دوباره اجرا کنید.' }, 503);
  }
  if (path === '/api/time-analysis') {
    const answers = (await getState('answers', [])) || [];
    const qMap = new Map((seed.questions || []).map((q) => [q.id, q]));
    const bySubject = {};
    for (const a of answers) {
      const q = qMap.get(a.questionId);
      const key = q?.topic?.subject?.title || 'سایر';
      bySubject[key] = bySubject[key] || { total: 0, correct: 0 };
      bySubject[key].total++;
      if (a.isCorrect) bySubject[key].correct++;
    }
    const weeklyStats = (await getState('weeklyStats', {})) || {};
    const weekly = [];
    for (let i = 6; i >= 0; i--) {
      const ds = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      weekly.push({ date: ds, ...(weeklyStats[ds] || { xpEarned: 0, quizzesTaken: 0, correctCount: 0, questionsAns: 0, lessonsRead: 0 }) });
    }
    return json({ bySubject, weekly, totalAnswers: answers.length });
  }
  if (path === '/api/sync/status') {
    const items = await getQueuedRequests();
    return json({ queued: items.length, online: navigator.onLine });
  }

  // ---- exam resume ----
  if (path === '/api/exam/resume') {
    const attempts = (await getState('examAttempts', [])) || [];
    const inProgress = attempts.filter((a) => a.status === 'in_progress').pop();
    if (!inProgress) return json({ hasInProgress: false });
    return json({ hasInProgress: true, attempt: inProgress });
  }

  // ---- lessons/list ----
  if (path === '/api/lessons/list') {
    const subjectSlug = sp.get('subject');
    const s = (seed.subjects || []).find((x) => x.slug === subjectSlug);
    if (!s) return json({ error: 'subject not found' }, 404);
    return json({
      lessons: (s.topics || []).map((t) => ({
        id: t.id, title: t.title, description: t.description,
        duration: t.duration || 10, questionCount: t.questionCount,
        hasContent: !(s.slug === 'civil-law' && t.title === 'اهلیت و احوال شخصیه') && !!t.lessonContent,
      })),
    });
  }

  // ---- community questions ----
  if (path === '/api/user-questions-vakilo/mine') {
    const mine = ((await getState('userContent', [])) || []).filter((x) => x.type === 'questions');
    return json({ questions: mine });
  }
  if (path === '/api/user-questions-vakilo' || path === '/api/user-questions') {
    return json({ questions: [], total: 0 });
  }

  return null; // not handled — caller falls back to cache/error
}

// ============================================================
// OFFLINE ENGINE — POST/PUT/PATCH handlers (local write model)
// ============================================================

async function handleWrite(url, body) {
  const path = url.pathname;
  const seed = await ensureSeed();
  if (!seed || !seed.questions) return null;
  let user = await ensureLocalUser();
  const qMap = new Map((seed.questions || []).map((q) => [q.id, q]));

  // ---- auth ----
  if (path === '/api/auth/guest') {
    user = { ...user, id: user.localOnly ? user.id : uid('u'), name: user.localOnly ? user.name : 'مهمان', role: 'GUEST', localOnly: true };
    await saveLocalUser(user);
    return json({ success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }
  if (path === '/api/auth/register') {
    const name = body?.name || 'کاربر ویکلا';
    user = { ...user, name, email: body?.identifier || user.email, role: 'USER', localOnly: true };
    await saveLocalUser(user);
    return json({ success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }
  if (path === '/api/auth/login') {
    await saveLocalUser(user);
    return json({ success: true, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  }
  if (path === '/api/auth/profile' || path === '/api/user/profile') {
    if (body?.name) user.name = body.name;
    await saveLocalUser(user);
    return json({ success: true });
  }

  // ---- lesson mark-read (both /api/lessons/mark-read and POST /api/lesson/[id]) ----
  if (path === '/api/lessons/mark-read' || /^\/api\/lesson\/[^/]+$/.test(path)) {
    const topicId = body?.topicId || (path.match(/^\/api\/lesson\/([^/]+)$/) || [])[1];
    if (!topicId) return json({ error: 'topicId required' }, 400);
    user = bumpStreakLocal(user);
    const progress = (await getState('topicProgress', {})) || {};
    const existing = progress[topicId];
    let earnedXp = 0, leveledUp = false, newLevel = user.level;
    if (!existing || !existing.isRead) {
      progress[topicId] = { ...(existing || {}), isRead: true, readAt: new Date().toISOString() };
      await setState('topicProgress', progress);
      user.totalLessons = (user.totalLessons || 0) + 1;
      const r = addXpLocal(user, 20);
      user = r.user; earnedXp = 20; leveledUp = r.leveledUp; newLevel = r.newLevel;
      await recordWeekly({ xpEarned: 20, lessonsRead: 1 });
      await updateMissionLocal('lesson_count', 1);
      await updateMissionLocal('xp_today', 20);
      const seedTopic = (seed.subjects || []).flatMap((s) => s.topics || []).find((t) => t.id === topicId);
      await recordActivity('lesson', 'درس‌نامه: ' + (seedTopic?.title || 'مبحث'), 'مبحث را به پایان رساندید', 20);
    }
    await saveLocalUser(user);
    return json({ success: true, earnedXp, leveledUp, newLevel });
  }

  // ---- quiz/start ----
  if (path === '/api/quiz/start') {
    const mode = body?.mode || 'topic';
    const questionCount = Math.max(1, Math.min(20, body?.questionCount || 5));
    let pool = seed.questions || [];
    if (mode === 'topic' && body?.topicId) pool = pool.filter((q) => q.topicId === body.topicId);
    else if (mode === 'subject' && body?.subjectId) pool = pool.filter((q) => q.topic?.subject?.id === body.subjectId);
    if (pool.length === 0) return json({ error: 'no questions found' }, 404);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(pool.length, questionCount));
    user = bumpStreakLocal(user); await saveLocalUser(user);
    const attempt = {
      id: uid('att'), mode, topicId: body?.topicId || null, subjectId: body?.subjectId || null,
      totalQuestions: shuffled.length, correctCount: 0, xpEarned: 0,
      startedAt: new Date().toISOString(), finishedAt: null, isExam: false, durationSec: 0,
    };
    const attempts = (await getState('attempts', [])) || [];
    attempts.push(attempt);
    await setState('attempts', attempts.slice(-100));
    return json({
      attemptId: attempt.id, mode,
      questions: shuffled.map((q) => ({
        id: q.id, topicId: q.topicId, stem: q.stem,
        choice1: q.choice1, choice2: q.choice2, choice3: q.choice3, choice4: q.choice4,
        difficulty: q.difficulty, year: q.year, hint: q.hint,
      })),
      totalQuestions: shuffled.length,
    });
  }

  // ---- quiz/submit ----
  if (path === '/api/quiz/submit') {
    const { attemptId, answers } = body || {};
    if (!attemptId || !Array.isArray(answers)) return json({ error: 'invalid payload' }, 400);
    const attempts = (await getState('attempts', [])) || [];
    const attempt = attempts.find((a) => a.id === attemptId);
    if (!attempt) return json({ error: 'attempt not found' }, 404);
    if (attempt.finishedAt) return json({ error: 'attempt already submitted' }, 400);

    let correctCount = 0;
    const answerRecords = [];
    for (const a of answers) {
      const q = qMap.get(a.questionId);
      if (!q) continue;
      const isCorrect = a.selectedChoice === q.correctChoice;
      if (isCorrect) correctCount++;
      answerRecords.push({
        attemptId, questionId: a.questionId, selectedChoice: a.selectedChoice ?? null,
        isCorrect, timeSpentSec: a.timeSpentSec || 0, isBookmarked: !!a.bookmarked,
        createdAt: new Date().toISOString(),
      });
    }
    const totalQuestions = attempt.totalQuestions;
    const accuracy = totalQuestions ? Math.round((correctCount / totalQuestions) * 100) : 0;
    let xpEarned = correctCount * 10;
    if (totalQuestions > 0 && correctCount === totalQuestions) xpEarned += 20;
    if (accuracy >= 80) xpEarned += 5;
    if (attempt.isExam) { xpEarned = Math.round(xpEarned * 1.5); if (accuracy >= 70) xpEarned += 50; }

    // persist
    const allAnswers = (await getState('answers', [])) || [];
    allAnswers.push(...answerRecords);
    await setState('answers', allAnswers.slice(-2000));
    attempt.finishedAt = new Date().toISOString();
    attempt.correctCount = correctCount;
    attempt.xpEarned = xpEarned;
    attempt.durationSec = Math.max(0, Math.floor((Date.now() - new Date(attempt.startedAt).getTime()) / 1000));
    await setState('attempts', attempts);

    // user totals
    user = bumpStreakLocal(user);
    user.totalQuizzes += 1;
    user.totalCorrect += correctCount;
    user.totalQuestions += totalQuestions;
    const r = addXpLocal(user, xpEarned);
    user = r.user;
    const leveledUp = r.leveledUp, newLevel = r.newLevel;
    await saveLocalUser(user);
    await recordWeekly({ quizzesTaken: 1, correctCount, questionsAns: totalQuestions, xpEarned });
    await updateMissionLocal('quiz_count', 1);
    await updateMissionLocal('correct_count', correctCount);
    await updateMissionLocal('xp_today', xpEarned);
    if (totalQuestions > 0 && correctCount === totalQuestions) await updateMissionLocal('perfect_quiz', 1);

    // topic progress
    const progress = (await getState('topicProgress', {})) || {};
    const grouped = {};
    for (const a of answerRecords) {
      const q = qMap.get(a.questionId);
      if (!q) continue;
      grouped[q.topicId] = grouped[q.topicId] || { correct: 0, total: 0 };
      grouped[q.topicId].total++;
      if (a.isCorrect) grouped[q.topicId].correct++;
    }
    for (const [topicId, g] of Object.entries(grouped)) {
      const ex = progress[topicId] || {};
      const newTotal = (ex.totalAnswered || 0) + g.total;
      const newCorrect = (ex.correctCount || 0) + g.correct;
      progress[topicId] = { ...ex, correctCount: newCorrect, totalAnswered: newTotal, masteryLevel: newTotal ? Math.round((newCorrect / newTotal) * 100) : 0 };
    }
    await setState('topicProgress', progress);

    // review items for incorrect
    const ritems = (await getState('reviewItems', {})) || {};
    for (const a of answerRecords) {
      if (!a.isCorrect && !ritems[a.questionId]) {
        ritems[a.questionId] = { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, status: 'learning', nextReviewAt: new Date().toISOString() };
      }
    }
    await setState('reviewItems', ritems);

    // activity
    let title = 'آزمون تکمیلی';
    if (attempt.isExam) title = 'آزمون شبیه‌ساز (' + totalQuestions + ' سوال)';
    else if (attempt.mode === 'topic' && attempt.topicId) title = 'آزمون: ' + ((seed.subjects || []).flatMap((s) => s.topics || []).find((t) => t.id === attempt.topicId)?.title || '');
    else if (attempt.mode === 'subject' && attempt.subjectId) title = 'آزمون جامع: ' + ((seed.subjects || []).find((s) => s.id === attempt.subjectId)?.title || '');
    await recordActivity(attempt.isExam ? 'exam' : 'quiz', title, correctCount + ' از ' + totalQuestions + ' پاسخ صحیح', xpEarned);

    // badges
    const earnedIds = (await getState('earnedBadges', [])) || [];
    const newBadges = [];
    const checkBadge = (slug, cond) => {
      if (!cond) return;
      const b = (seed.badges || []).find((x) => x.slug === slug);
      if (b && !earnedIds.includes(b.id)) { earnedIds.push(b.id); newBadges.push({ slug: b.slug, title: b.title, tier: b.tier }); }
    };
    checkBadge('first-steps', user.totalQuizzes >= 1);
    checkBadge('perfect-quiz', totalQuestions > 0 && correctCount === totalQuestions);
    checkBadge('quiz-50', user.totalQuizzes >= 50);
    checkBadge('quiz-100', user.totalQuizzes >= 100);
    checkBadge('quiz-200', user.totalQuizzes >= 200);
    checkBadge('xp-1000', user.xp >= 1000);
    checkBadge('xp-5000', user.xp >= 5000);
    checkBadge('level-5', user.level >= 5);
    checkBadge('level-10', user.level >= 10);
    checkBadge('level-20', user.level >= 20);
    checkBadge('streak-7', user.streak >= 7);
    checkBadge('streak-30', user.streak >= 30);
    checkBadge('streak-100', user.streak >= 100);
    await setState('earnedBadges', earnedIds);

    return json({
      attemptId, totalQuestions, correctCount, accuracy, xpEarned, leveledUp,
      newLevel, newBadges, durationSec: attempt.durationSec, isExam: !!attempt.isExam,
      details: answerRecords.map((a, idx) => {
        const q = qMap.get(a.questionId);
        return {
          questionId: a.questionId, stem: q?.stem, selectedChoice: a.selectedChoice,
          correctChoice: q?.correctChoice, isCorrect: a.isCorrect, explanation: q?.explanation,
          choices: q ? [q.choice1, q.choice2, q.choice3, q.choice4] : [],
          difficulty: q?.difficulty, year: q?.year, index: idx,
        };
      }),
    });
  }

  // ---- exam/create ----
  if (path === '/api/exam/create') {
    const mode = body?.mode || 'full';
    const cfg = seed.examConfig || {};
    let finalQuestionCount = parseInt(cfg.full_question_count || '100', 10);
    let finalDurationMin = parseInt(cfg.full_duration_min || '190', 10);
    let title = 'آزمون کامل شبیه‌ساز';
    if (mode === 'custom') {
      finalQuestionCount = Math.min(parseInt(cfg.custom_max_questions || '100', 10), Math.max(5, body?.questionCount || 30));
      finalDurationMin = Math.min(parseInt(cfg.custom_max_duration || '300', 10), Math.max(5, body?.durationMin || 60));
      title = 'آزمون سفارشی';
    }
    let pool = seed.questions || [];
    if (mode === 'custom' && body?.subjectIds?.length > 0) {
      pool = pool.filter((q) => body.subjectIds.includes(q.topic?.subject?.id));
    }
    if (pool.length < 5) return json({ error: 'سوال کافی وجود ندارد' }, 400);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(finalQuestionCount, pool.length));
    user = bumpStreakLocal(user); await saveLocalUser(user);
    const attempts = (await getState('examAttempts', [])) || [];
    const attempt = {
      id: uid('exam'), mode, title, totalQuestions: shuffled.length,
      status: 'in_progress', startedAt: new Date().toISOString(), finishedAt: null,
      durationMin: finalDurationMin, negativeScoreRatio: 3, correctScore: 1,
    };
    attempts.push(attempt);
    await setState('examAttempts', attempts.slice(-50));
    return json({
      attemptId: attempt.id, mode, title, totalQuestions: shuffled.length,
      durationMin: finalDurationMin, negativeScoreRatio: 3, correctScore: 1,
      questions: shuffled.map((q, idx) => ({
        id: q.id, index: idx + 1, stem: q.stem,
        choices: [q.choice1, q.choice2, q.choice3, q.choice4],
        correctChoice: q.correctChoice, explanation: q.explanation,
        difficulty: q.difficulty, year: q.year, subject: q.topic?.subject,
      })),
    });
  }

  // ---- exam/start ----
  if (path === '/api/exam/start') {
    const questionCount = Math.min(40, Math.max(10, body?.questionCount || 30));
    const timeLimitMin = Math.min(120, Math.max(30, body?.timeLimitMin || 60));
    let pool = [...(seed.questions || [])].sort(() => Math.random() - 0.5).slice(0, questionCount);
    if (pool.length < 5) return json({ error: 'not enough questions' }, 400);
    user = bumpStreakLocal(user); await saveLocalUser(user);
    const attempts = (await getState('attempts', [])) || [];
    const attempt = {
      id: uid('att'), mode: 'exam', totalQuestions: pool.length, correctCount: 0, xpEarned: 0,
      startedAt: new Date().toISOString(), finishedAt: null, isExam: true,
      timeLimitSec: timeLimitMin * 60, durationSec: 0,
    };
    attempts.push(attempt);
    await setState('attempts', attempts.slice(-100));
    return json({
      attemptId: attempt.id, mode: 'exam', timeLimitSec: timeLimitMin * 60,
      questions: pool.map((q) => ({
        id: q.id, topicId: q.topicId, stem: q.stem,
        choice1: q.choice1, choice2: q.choice2, choice3: q.choice3, choice4: q.choice4,
        difficulty: q.difficulty, year: q.year, hint: q.hint,
        subjectTitle: q.topic?.subject?.title, subjectColor: q.topic?.subject?.color,
      })),
      totalQuestions: pool.length,
    });
  }

  // ---- exam/submit ----
  if (path === '/api/exam/submit') {
    const { attemptId, answers } = body || {};
    const attempts = (await getState('examAttempts', [])) || [];
    const attempt = attempts.find((a) => a.id === attemptId);
    if (!attempt) return json({ error: 'attempt not found' }, 404);
    if (attempt.status === 'completed') return json({ error: 'already submitted' }, 400);
    let correctCount = 0, wrongCount = 0, unansweredCount = 0, negativeScore = 0;
    const answerRecords = [];
    const bySubject = {};
    for (const a of answers || []) {
      const q = qMap.get(a.questionId);
      if (!q) continue;
      const selected = a.selectedChoice ?? null;
      const isAnswered = selected !== null && selected !== undefined;
      let isCorrect = false;
      if (isAnswered) {
        isCorrect = selected === q.correctChoice;
        if (isCorrect) correctCount++;
        else { wrongCount++; negativeScore += attempt.negativeScoreRatio || 3; }
      } else unansweredCount++;
      const subj = q.topic?.subject?.title || 'سایر';
      bySubject[subj] = bySubject[subj] || { total: 0, correct: 0, wrong: 0, unanswered: 0 };
      bySubject[subj].total++;
      if (!isAnswered) bySubject[subj].unanswered++;
      else if (isCorrect) bySubject[subj].correct++;
      else bySubject[subj].wrong++;
      answerRecords.push({ attemptId, questionId: a.questionId, selectedChoice: selected, isCorrect, timeSpentSec: a.timeSpentSec || 0, isBookmarked: !!a.bookmarked, createdAt: new Date().toISOString() });
    }
    const totalQuestions = attempt.totalQuestions;
    const finalScore = Math.max(0, correctCount - negativeScore);
    const accuracy = totalQuestions ? Math.round((correctCount / totalQuestions) * 100) : 0;
    const durationSec = Math.max(0, Math.floor((Date.now() - new Date(attempt.startedAt).getTime()) / 1000));
    attempt.finishedAt = new Date().toISOString();
    attempt.correctCount = correctCount;
    attempt.score = finalScore;
    attempt.status = 'completed';
    attempt.durationSec = durationSec;
    await setState('examAttempts', attempts);
    const allAnswers = (await getState('answers', [])) || [];
    allAnswers.push(...answerRecords);
    await setState('answers', allAnswers.slice(-2000));

    user = bumpStreakLocal(user);
    const xpEarned = Math.min(150, accuracy);
    const coinsEarned = Math.floor(xpEarned / 5);
    const r = addXpLocal(user, xpEarned);
    user = r.user;
    await saveLocalUser(user);
    await recordWeekly({ xpEarned, questionsAns: totalQuestions, correctCount });
    await updateMissionLocal('exam_count', 1);
    await recordActivity('exam', 'آزمون شبیه‌ساز', 'امتیاز: ' + finalScore + ' — ' + correctCount + ' از ' + totalQuestions, xpEarned);

    // review items for wrong
    const ritems = (await getState('reviewItems', {})) || {};
    for (const a of answerRecords) {
      if (!a.isCorrect && !ritems[a.questionId]) {
        ritems[a.questionId] = { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, status: 'learning', nextReviewAt: new Date().toISOString() };
      }
    }
    await setState('reviewItems', ritems);

    const examHistory = (await getState('examAttempts', [])) || [];
    const history = examHistory.filter((x) => x.status === 'completed');
    const bestScore = history.length ? Math.max(...history.map((h) => h.score || 0)) : 0;
    return json({
      attemptId, totalQuestions, correctCount, wrongCount, unansweredCount,
      score: finalScore, maxScore: totalQuestions * (attempt.correctScore || 1),
      negativeScore, negativeRatio: attempt.negativeScoreRatio || 3, correctScore: attempt.correctScore || 1,
      accuracy, durationSec, xpEarned, coinsEarned, leveledUp: r.leveledUp, levelUps: r.leveledUp ? [r.newLevel] : [],
      bySubject: Object.entries(bySubject).map(([subject, stats]) => ({ subject, ...stats, percentage: stats.total ? Math.round((stats.correct / stats.total) * 100) : 0 })),
      reviewQuestions: answerRecords.map((a) => {
        const q = qMap.get(a.questionId);
        return {
          id: q.id, stem: q.stem, choices: [q.choice1, q.choice2, q.choice3, q.choice4],
          correctChoice: q.correctChoice, explanation: q.explanation, difficulty: q.difficulty,
          year: q.year, subject: q.topic?.subject, selectedChoice: a.selectedChoice,
          isCorrect: a.isCorrect, isAnswered: a.selectedChoice !== null && a.selectedChoice !== undefined,
        };
      }),
      history: history.map((h) => ({ id: h.id, score: h.score || 0, title: h.title, startedAt: h.startedAt, totalQuestions: h.totalQuestions, correctCount: h.correctCount })),
      bestScore, isNewRecord: finalScore > 0 && finalScore >= bestScore,
    });
  }

  // ---- past-exams/start ----
  if (path === '/api/past-exams/start') {
    const year = body?.year;
    const questionCount = Math.min(100, Math.max(5, body?.questionCount || 10));
    let pool = (seed.questions || []).filter((q) => q.year === year);
    if (pool.length === 0) return json({ error: 'no questions for this year' }, 404);
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(questionCount, pool.length));
    user = bumpStreakLocal(user); await saveLocalUser(user);
    const attempts = (await getState('attempts', [])) || [];
    const attempt = {
      id: uid('att'), mode: 'exam', totalQuestions: shuffled.length, correctCount: 0, xpEarned: 0,
      startedAt: new Date().toISOString(), finishedAt: null, isExam: true,
      timeLimitSec: shuffled.length * 90, durationSec: 0, year,
    };
    attempts.push(attempt);
    await setState('attempts', attempts.slice(-100));
    return json({
      attemptId: attempt.id, mode: 'past-exam', year, timeLimitSec: shuffled.length * 90,
      questions: shuffled.map((q) => ({
        id: q.id, topicId: q.topicId, stem: q.stem,
        choice1: q.choice1, choice2: q.choice2, choice3: q.choice3, choice4: q.choice4,
        difficulty: q.difficulty, year: q.year, hint: q.hint,
        subjectTitle: q.topic?.subject?.title, subjectColor: q.topic?.subject?.color,
      })),
      totalQuestions: shuffled.length,
    });
  }

  // ---- past-exams-vakilo/start ----
  if (path === '/api/past-exams-vakilo/start') {
    const t = (seed.examTemplates || []).find((x) => x.id === body?.examTemplateId);
    if (!t) return json({ error: 'exam not found' }, 404);
    let pool = (seed.questions || []).filter((q) => t.questionIds.includes(q.id));
    pool.sort((a, b) => t.questionIds.indexOf(a.id) - t.questionIds.indexOf(b.id));
    if (pool.length === 0) {
      pool = [...(seed.questions || [])].sort(() => Math.random() - 0.5).slice(0, t.questionCount);
    }
    if (pool.length === 0) return json({ error: 'no questions available' }, 400);
    user = bumpStreakLocal(user); await saveLocalUser(user);
    const attempts = (await getState('examAttempts', [])) || [];
    const attempt = {
      id: uid('pex'), mode: 'past_exam', templateId: t.id, title: t.title,
      totalQuestions: pool.length, status: 'in_progress',
      startedAt: new Date().toISOString(), finishedAt: null,
      durationMin: t.durationMin, negativeScoreRatio: 3, correctScore: 1, score: 0, correctCount: 0,
    };
    attempts.push(attempt);
    await setState('examAttempts', attempts.slice(-50));
    return json({
      attemptId: attempt.id, mode: 'past_exam', title: t.title, examYear: t.examYear,
      totalQuestions: pool.length, durationMin: t.durationMin,
      negativeScoreRatio: 3, correctScore: 1,
      questions: pool.map((q, idx) => ({
        id: q.id, index: idx + 1, stem: q.stem,
        choices: [q.choice1, q.choice2, q.choice3, q.choice4],
        correctChoice: q.correctChoice, explanation: q.explanation,
        difficulty: q.difficulty, year: q.year, subject: q.topic?.subject,
      })),
    });
  }

  // ---- practice/attempt (single-question practice loop) ----
  if (path === '/api/practice/attempt') {
    const { questionId, selectedChoice } = body || {};
    const q = qMap.get(questionId);
    if (!q) return json({ error: 'question not found' }, 404);
    const isCorrect = selectedChoice === q.correctChoice;
    const answer = { attemptId: 'practice', questionId, selectedChoice, isCorrect, timeSpentSec: Math.round((body?.timeSpentMs || 0) / 1000), isBookmarked: false, createdAt: new Date().toISOString() };
    const allAnswers = (await getState('answers', [])) || [];
    allAnswers.push(answer);
    await setState('answers', allAnswers.slice(-2000));
    user = bumpStreakLocal(user);
    const xpEarned = isCorrect ? 5 : 1;
    const r = addXpLocal(user, xpEarned);
    user = r.user;
    await saveLocalUser(user);
    await recordWeekly({ correctCount: isCorrect ? 1 : 0, questionsAns: 1, xpEarned });
    await updateMissionLocal('correct_count', isCorrect ? 1 : 0);
    await updateMissionLocal('xp_today', xpEarned);
    if (!isCorrect) {
      const ritems = (await getState('reviewItems', {})) || {};
      if (!ritems[questionId]) ritems[questionId] = { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, status: 'learning', nextReviewAt: new Date().toISOString() };
      await setState('reviewItems', ritems);
    }
    return json({
      success: true, isCorrect, correctChoice: q.correctChoice, explanation: q.explanation,
      xpEarned, coinsEarned: Math.floor(xpEarned / 5), hearts: user.hearts, leveledUp: r.leveledUp, newLevel: r.newLevel,
    });
  }

  // ---- flashcards create/review ----
  if (path === '/api/flashcards/create') {
    const cards = (await getState('flashcards', [])) || [];
    const card = {
      id: uid('fc'), front: body?.front || '', back: body?.back || '',
      subjectId: body?.subjectId || null, ease: 2.5, interval: 0, repetitions: 0, lapses: 0,
      status: 'learning', nextReviewAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    };
    cards.unshift(card);
    await setState('flashcards', cards.slice(-500));
    return json({ success: true, card });
  }
  if (path === '/api/flashcards/review') {
    const { cardId, quality, isGlobal } = body || {};
    const reviewData = sm2({}, typeof quality === 'number' ? quality : 3);
    if (isGlobal) {
      const seedCard = (seed.globalFlashcards || []).find((c) => c.id === cardId);
      if (seedCard) {
        const keys = (await getState('globalReviewedKeys', [])) || [];
        keys.push(seedCard.front + '|' + seedCard.back);
        await setState('globalReviewedKeys', keys);
        const cards = (await getState('flashcards', [])) || [];
        if (!cards.some((c) => c.front === seedCard.front && c.back === seedCard.back)) {
          cards.unshift({ id: uid('fc'), front: seedCard.front, back: seedCard.back, subjectId: seedCard.subjectId, ...reviewData, createdAt: new Date().toISOString() });
          await setState('flashcards', cards.slice(-500));
        }
      }
    } else {
      const cards = (await getState('flashcards', [])) || [];
      const card = cards.find((c) => c.id === cardId);
      if (card) Object.assign(card, reviewData);
      await setState('flashcards', cards);
    }
    user = bumpStreakLocal(user);
    const r = addXpLocal(user, 3);
    user = r.user;
    await saveLocalUser(user);
    await recordWeekly({ xpEarned: 3 });
    return json({ success: true, ...reviewData, xpEarned: 3 });
  }

  // ---- review submit ----
  if (path === '/api/review/submit') {
    const { questionId, quality, isCorrect } = body || {};
    if (!questionId) return json({ error: 'questionId required' }, 400);
    const ritems = (await getState('reviewItems', {})) || {};
    const item = ritems[questionId] || { ease: 2.5, interval: 0, repetitions: 0, lapses: 0, status: 'learning', nextReviewAt: new Date().toISOString() };
    const reviewData = sm2(item, typeof quality === 'number' ? quality : 3);
    ritems[questionId] = { ...item, ...reviewData, lastReviewAt: new Date().toISOString() };
    await setState('reviewItems', ritems);
    user = bumpStreakLocal(user);
    const xpEarned = isCorrect ? 5 : 2;
    const r = addXpLocal(user, xpEarned);
    user = r.user;
    await saveLocalUser(user);
    await recordWeekly({ correctCount: isCorrect ? 1 : 0, questionsAns: 1, xpEarned });
    await updateMissionLocal('correct_count', isCorrect ? 1 : 0);
    await updateMissionLocal('xp_today', xpEarned);
    return json({ success: true, nextInterval: reviewData.interval, nextReviewAt: reviewData.nextReviewAt, status: reviewData.status, ease: reviewData.ease, repetitions: reviewData.repetitions, lapses: reviewData.lapses, xpEarned });
  }

  // ---- bookmarks toggle ----
  if (path === '/api/bookmarks') {
    const { questionId, action, note } = body || {};
    if (!questionId) return json({ error: 'questionId required' }, 400);
    const bookmarks = (await getState('bookmarks', [])) || [];
    const idx = bookmarks.findIndex((b) => b.questionId === questionId);
    if (action === 'remove') {
      if (idx >= 0) bookmarks.splice(idx, 1);
    } else if (idx >= 0) {
      bookmarks.splice(idx, 1); // toggle off
    } else {
      bookmarks.unshift({ questionId, note: note || null, createdAt: new Date().toISOString() });
    }
    await setState('bookmarks', bookmarks);
    return json({ success: true, bookmarked: action !== 'remove' && bookmarks.some((b) => b.questionId === questionId) });
  }

  // ---- vakilo-bookmarks (legal + flashcards) toggle ----
  if (path === '/api/vakilo-bookmarks/legal') {
    const { articleId, action } = body || {};
    const items = (await getState('legalBookmarks', [])) || [];
    const idx = items.findIndex((b) => b.articleId === articleId);
    if (action === 'remove') { if (idx >= 0) items.splice(idx, 1); }
    else if (idx >= 0) items.splice(idx, 1);
    else items.unshift({ articleId, createdAt: new Date().toISOString() });
    await setState('legalBookmarks', items);
    return json({ success: true });
  }
  if (path === '/api/vakilo-bookmarks/flashcards') {
    const { cardId, action } = body || {};
    const items = (await getState('flashcardBookmarks', [])) || [];
    const idx = items.findIndex((b) => b.cardId === cardId);
    if (action === 'remove') { if (idx >= 0) items.splice(idx, 1); }
    else if (idx >= 0) items.splice(idx, 1);
    else items.unshift({ cardId, createdAt: new Date().toISOString() });
    await setState('flashcardBookmarks', items);
    return json({ success: true });
  }

  // ---- user content save ----
  if (path === '/api/user-content') {
    const items = (await getState('userContent', [])) || [];
    const item = { id: body?.id || uid('uc'), type: body?.type || 'lessons', ...body, updatedAt: new Date().toISOString(), createdAt: body?.createdAt || new Date().toISOString() };
    const idx = items.findIndex((x) => x.id === item.id);
    if (idx >= 0) items[idx] = { ...items[idx], ...body, updatedAt: item.updatedAt };
    else items.unshift(item);
    await setState('userContent', items.slice(-200));
    return json({ success: true, item });
  }

  // ---- study planner wizard ----
  if (path === '/api/study-planner/wizard') {
    // Build a simple local plan: distribute all topics over N weeks
    const weeks = Math.max(1, Math.min(52, parseInt(body?.weeks || body?.durationWeeks || 12, 10)));
    const topics = (seed.subjects || []).flatMap((s) => (s.topics || []).map((t) => ({ topicId: t.id, topicTitle: t.title, subjectTitle: s.title, subjectSlug: s.slug, subjectId: s.id })));
    const perWeek = Math.ceil(topics.length / weeks);
    const items = [];
    for (let w = 0; w < weeks; w++) {
      const weekTopics = topics.slice(w * perWeek, (w + 1) * perWeek);
      items.push(weekTopics.map((t) => ({
        topicId: t.topicId, topicTitle: t.topicTitle, subjectTitle: t.subjectTitle,
        subjectId: t.subjectId, subjectSlug: t.subjectSlug,
        type: 'lesson', estimatedMinutes: 30,
      })));
    }
    const plan = { id: uid('plan'), examTarget: body?.examTarget || 'kanoon', weeks, createdAt: new Date().toISOString(), items };
    await setState('plan', plan);
    return json({ success: true, plan });
  }

  // ---- gamification extras ----
  if (path === '/api/gamification/check-streak') {
    user = bumpStreakLocal(user);
    await saveLocalUser(user);
    return json({ success: true, streak: user.streak });
  }
  if (path === '/api/gamification/settings') {
    if (body?.soundEnabled !== undefined) user.soundEnabled = !!body.soundEnabled;
    if (body?.vibrationEnabled !== undefined) user.vibrationEnabled = !!body.vibrationEnabled;
    await saveLocalUser(user);
    return json({ success: true });
  }
  if (path === '/api/gamification/refill-hearts' || path === '/api/gamification/buy-freeze') {
    return json({ success: false, error: 'offline', message: 'این قابلیت فقط آنلاین است' });
  }
  if (path === '/api/avatar/purchase') {
    const item = (seed.avatarItems || []).find((x) => x.id === body?.itemId);
    if (!item) return json({ success: false, error: 'not found' });
    if (user.coins < item.price) return json({ success: false, error: 'coins', message: 'سکه کافی نداری' });
    user.coins -= item.price;
    user.avatarItems = [...(user.avatarItems || []), item.id];
    await saveLocalUser(user);
    return json({ success: true });
  }
  if (path === '/api/avatar/equip') {
    user.equippedAvatar = body?.itemId || null;
    await saveLocalUser(user);
    return json({ success: true });
  }

  // ---- missions claim ----
  if (path === '/api/missions/claim' || path === '/api/gamification/missions/claim') {
    const mstate = (await getState('missionsState', null)) || { date: todayStr(), progress: {} };
    const cur = mstate.progress[body?.missionId];
    if (cur && cur.completed && !cur.claimedAt) {
      cur.claimedAt = new Date().toISOString();
      await setState('missionsState', mstate);
      const m = (seed.missions || []).find((x) => x.id === body.missionId);
      user = bumpStreakLocal(user);
      const r = addXpLocal(user, m?.xpReward || 30);
      user = r.user;
      user.coins += m?.coinReward || 5;
      await saveLocalUser(user);
      await recordActivity('mission', 'ماموریت: ' + (m?.title || ''), 'جایزه دریافت شد', m?.xpReward || 30);
      return json({ success: true, xpEarned: m?.xpReward || 30, coinsEarned: m?.coinReward || 5 });
    }
    return json({ success: false, error: 'not claimable' });
  }

  // ---- time log ----
  if (path === '/api/time-log') {
    return json({ success: true });
  }

  // ---- practice report ----
  if (path === '/api/practice/report') {
    return json({ success: true });
  }

  // ---- user questions vote ----
  if (path === '/api/user-questions/vote') {
    return json({ success: true });
  }

  // ---- community question create ----
  if (path === '/api/user-questions-vakilo') {
    const items = (await getState('userContent', [])) || [];
    const item = { id: uid('uq'), type: 'questions', status: 'local', ...body, createdAt: new Date().toISOString() };
    items.unshift(item);
    await setState('userContent', items.slice(-200));
    return json({ success: true, question: item });
  }

  return null; // not handled
}

// ============================================================
// Install / Activate
// ============================================================
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.addAll(STATIC_ASSETS.filter((p) => p !== '/')).catch(() => {})
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => ![STATIC_CACHE, API_CACHE, PAGE_CACHE].includes(key))
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
      // Seed the offline engine (from network or static cache)
      const currentSeed = await ensureSeed();
      let changedSeed = false;
      for (const subject of currentSeed?.subjects || []) {
        if (subject.slug !== 'civil-law') continue;
        for (const topic of subject.topics || []) if (topic.title === 'اهلیت و احوال شخصیه') {
          if (topic.lessonContent !== 'این درس‌نامه به درخواست شما حذف شده است.') {
            topic.lessonContent = 'این درس‌نامه به درخواست شما حذف شده است.';
            changedSeed = true;
          }
        }
      }
      if (changedSeed) await kvSet('seed', currentSeed);
      await ensureLocalUser();
      // Warm up critical API cache (when online)
      try {
        const cache = await caches.open(API_CACHE);
        await Promise.all(
          WARM_UP_ENDPOINTS.map((ep) =>
            fetch(new Request(ep, { credentials: 'same-origin' }))
              .then((res) => {
                if (res.ok) return cache.put(ep, res.clone());
                return Promise.resolve();
              })
              .catch(() => {})
          )
        );
      } catch {}
      replayQueue();
    })()
  );
});

// ============================================================
// Fetch router
// ============================================================
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return; // cross-origin passes through

  // ---------- GET ----------
  if (request.method === 'GET') {
    // [patch] چانک‌های صفحه — شبکه اول تا پچ‌های درون‌فایلی بلافاصله دیده شوند
    // [نوبت ۳۰] cache:'no-cache' تا کش immutable قدیمی مرورگر نسخهٔ پچ‌شده را پوشش ندهد
    if (/_next\/static\/chunks\/app\/page-[^/]+\.js$/.test(url.pathname)) {
      event.respondWith(
        fetch(request, { cache: 'no-cache' })
          .then((response) => {
            if (response.ok) {
              const clone = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => caches.match(request).then((c) => c || Response.error()))
      );
      return;
    }


    // Static assets — SWR (instant cache offline, self-healing online)
    if (
      STATIC_ASSETS.includes(url.pathname) ||
      url.pathname.startsWith('/_next/static/') ||
      url.pathname.startsWith('/sounds/') ||
      url.pathname.startsWith('/_next/image') ||
      url.pathname.startsWith('/downloads/')
    ) {
      event.respondWith(
        caches.open(STATIC_CACHE).then((cache) =>
          cache.match(request).then((cached) => {
            const networkFetch = fetch(request)
              .then((response) => {
                if (response.ok) cache.put(request, response.clone());
                return response;
              })
              .catch(() => cached || Response.error());
            return cached || networkFetch;
          })
        )
      );
      return;
    }

    // Per-user progress-critical GETs — network-first so isRead/progress is always fresh
    // (mark-read → reopen must never serve a stale "not read" copy;
    //  achievements/dashboard → camera position and earned badges must be live)
    if (
      /^\/api\/lesson\/[^/]+$/.test(url.pathname) ||
      /^\/api\/subjects\/?$/.test(url.pathname) ||
      /^\/api\/subjects\/[^/]+$/.test(url.pathname) ||
      /^\/api\/study-planner\//.test(url.pathname) ||
      /^\/api\/study-plan\/?$/.test(url.pathname) ||
      /^\/api\/review\//.test(url.pathname) ||
      /^\/api\/flashcards\//.test(url.pathname) ||
      /^\/api\/practice\//.test(url.pathname) ||
      /^\/api\/analytics\/?$/.test(url.pathname) ||
      /^\/api\/vakilo-engine\//.test(url.pathname) ||
      /^\/api\/achievements\/?$/.test(url.pathname) ||
      /^\/api\/dashboard\/?$/.test(url.pathname) ||
      /^\/api\/checkpoints\/?$/.test(url.pathname) ||
      /^\/api\/weak-points\/?$/.test(url.pathname)
    ) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(API_CACHE);
          try {
            const fresh = await fetch(request);
            if (fresh.ok) cache.put(request, fresh.clone());
            return fresh;
          } catch {
            // The seed omits this topic. Only reuse an exact response previously opened online.
            if (url.pathname === '/api/lesson/cmvaukb880001tollcjd7xxrm') {
              const cachedLesson = await cache.match(request);
              if (cachedLesson) return cachedLesson;
            }
            // The study-law hierarchy and article mappings can differ from the old offline seed.
            // Use only exact responses previously loaded online, never fabricate a mapping.
            if ((url.pathname === '/api/subjects/laws' && url.searchParams.has('studyTopic')) ||
                (url.pathname === '/api/subjects/civil-law' && url.searchParams.has('studyStructure'))) {
              return (await cache.match(request)) || json({ error: 'offline', offline: true }, 503);
            }
            try {
              const local = await handleGet(url);
              if (local) return local;
            } catch {}
            const cached = await cache.match(request);
            return cached || json({ error: 'offline', offline: true }, 503);
          }
        })()
      );
      return;
    }

    // Auth state — ALWAYS network-first (login/logout must never serve a stale identity)
    if (/\/api\/auth\/me\/?$/.test(url.pathname)) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(API_CACHE);
          try {
            const fresh = await fetch(request);
            if (fresh.ok) cache.put(request, fresh.clone());
            return fresh;
          } catch {
            // offline → local engine, then last cached identity
            try {
              const local = await handleGet(url);
              if (local) return local;
            } catch {}
            const cached = await cache.match(request);
            return cached || json({ user: null });
          }
        })()
      );
      return;
    }

    // API GET — online: SWR; offline: LOCAL ENGINE
    if (API_CACHE_PATTERNS.some((p) => p.test(url.pathname))) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(API_CACHE);
          const cached = await cache.match(request);
          if (!navigator.onLine) {
            // The offline seed does not contain this lesson's topic; reuse its previously cached response.
            if (url.pathname === '/api/lesson/cmvaukb880001tollcjd7xxrm' && cached) return cached;
            // local engine first, fall back to last cached response
            try {
              const local = await handleGet(url);
              if (local) return local;
            } catch {}
            if (cached) return cached;
            return json({ error: 'offline', offline: true }, 503);
          }
          const fetchPromise = fetch(request)
            .then((response) => {
              if (response.ok) cache.put(request, response.clone());
              return response;
            })
            .catch(async () => {
              // network lied — use engine, then cache
              if (url.pathname === '/api/lesson/cmvaukb880001tollcjd7xxrm' && cached) return cached;
              try {
                const local = await handleGet(url);
                if (local) return local;
              } catch {}
              if (cached) return cached;
              return json({ error: 'offline', offline: true }, 503);
            });
          return cached || fetchPromise;
        })()
      );
      return;
    }

    // Pages — network-first with offline fallback
    if (request.mode === 'navigate') {
      event.respondWith(
        fetch(request)
          .then((response) => {
            const clone = response.clone();
            caches.open(PAGE_CACHE).then((cache) => cache.put(request, clone));
            return response;
          })
          .catch(() =>
            caches.match(request).then((cached) => cached || caches.match('/'))
          )
      );
      return;
    }

    // Other same-origin GETs — network, fall back to cache
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.type === 'basic') {
            const clone = response.clone();
            caches.open(PAGE_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => caches.match(request).then((cached) => cached || Response.error()))
    );
    return;
  }

  // ---------- Writes (POST / PUT / PATCH / DELETE) ----------
  const queueable = QUEUEABLE_PATTERNS.some((p) => p.test(url.pathname));
  // Auth writes (login/register/guest/logout) change the session identity →
  // every cached per-user API response becomes invalid (belongs to the previous identity)
  const isAuthWrite = url.pathname.startsWith('/api/auth/');

  // Non-API writes pass through untouched
  if (!url.pathname.startsWith('/api/')) return;

  event.respondWith(
    (async () => {
      const body = await request.clone().json().catch(() => null);

      // OFFLINE → local engine handles the write synchronously
      if (!navigator.onLine) {
        try {
          const local = await handleWrite(url, body);
          if (local) return local;
        } catch (e) {
          // fall through to queue
        }
        // Engine doesn't know this endpoint → queue for later if queueable
        if (queueable) {
          try {
            await enqueueRequest({
              url: request.url, method: request.method,
              headers: { 'Content-Type': 'application/json' },
              body, timestamp: Date.now(),
            });
            try {
              const reg = await self.registration;
              if (reg.sync) await reg.sync.register('vakilo-replay');
            } catch {}
            return json({ queued: true, offline: true }, 202);
          } catch {}
        }
        return json({ error: 'offline', offline: true }, 503);
      }

      // ONLINE → pass through to server (with queue fallback on failure)
      try {
        const res = await fetch(request);
        if (isAuthWrite && res.ok) {
          // identity changed → purge ALL cached per-user GET responses
          caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k.startsWith('vakilo-api')).map((k) => caches.delete(k)))
          );
        }
        return res;
      } catch {
        try {
          const local = await handleWrite(url, body);
          if (local) return local;
        } catch {}
        if (queueable) {
          try {
            await enqueueRequest({
              url: request.url, method: request.method,
              headers: { 'Content-Type': 'application/json' },
              body, timestamp: Date.now(),
            });
            return json({ queued: true, offline: true }, 202);
          } catch {}
        }
        return json({ error: 'offline', offline: true }, 503);
      }
    })()
  );
});

// ===== Background Sync =====
self.addEventListener('sync', (event) => {
  if (event.tag === 'vakilo-replay') {
    event.waitUntil(replayQueue());
  }
});

// ===== Messages from clients =====
self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'REPLAY_QUEUE') {
    event.waitUntil(replayQueue());
  } else if (type === 'PURGE_STATIC') {
    event.waitUntil(caches.delete(STATIC_CACHE));
  } else if (type === 'CHECK_STUDY_REMINDER') {
    checkStudyReminder();
  } else if (type === 'QUEUE_STATUS') {
    getQueuedRequests().then((items) => {
      event.source && event.source.postMessage({ type: 'QUEUE_STATUS', count: items.length });
    });
  } else if (type === 'SEED_STATUS') {
    ensureSeed().then((seed) => {
      event.source && event.source.postMessage({
        type: 'SEED_STATUS',
        ready: !!(seed && seed.questions),
        questions: seed?.questions?.length || 0,
      });
    });
  }
});

// ===== Push Notifications =====
self.addEventListener('push', (event) => {
  let data = { title: 'ویکلا', body: 'یادآوری مطالعه' };
  try {
    if (event.data) data = event.data.json();
  } catch {
    if (event.data) data.body = event.data.text();
  }

  const options = {
    body: data.body,
    icon: '/icon-256.png',
    badge: '/icon-192.png',
    dir: 'rtl',
    lang: 'fa',
    vibrate: [100, 50, 100],
    data: { url: data.url || '/' },
    actions: [
      { action: 'study', title: 'شروع مطالعه', icon: '/icon-192.png' },
      { action: 'close', title: 'بعداً' },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'study' || !event.action) {
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then((clients) => {
        if (clients.length > 0) {
          clients[0].focus();
          clients[0].postMessage({ type: 'navigate', url: event.notification.data.url });
        } else {
          self.clients.openWindow(event.notification.data.url);
        }
      })
    );
  }
});

// ===== Periodic study reminders =====
async function checkStudyReminder() {
  try {
    const cache = await caches.open(API_CACHE);
    const response = await cache.match('/api/gamification/state');
    if (!response) return;
    const state = await response.json();
    if (state.streak === 0 || state.hearts === state.heartsMax) {
      self.registration.showNotification('ویکلا - یادآوری مطالعه', {
        body: 'سلام! امروز هنوز مطالعه نکردی. ماموریت‌های امروز منتظرت هستند!',
        icon: '/icon-256.png',
        badge: '/icon-192.png',
        dir: 'rtl',
        lang: 'fa',
        vibrate: [100, 50, 100],
        data: { url: '/' },
      });
    }
  } catch {}
}
