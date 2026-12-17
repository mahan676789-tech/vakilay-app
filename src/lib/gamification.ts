import { db } from '@/lib/db';
import { updateWeeklyStat } from '@/lib/auth';

// ============ AppConfig cache (per-request) ============
let configCache: Map<string, string> | null = null;
let configCacheExpiry = 0;

const CONFIG_TTL_MS = 60_000; // 1 minute cache

async function getConfig(key: string, defaultValue: string): Promise<string> {
  // Cache check
  const now = Date.now();
  if (!configCache || now > configCacheExpiry) {
    const all = await db.appConfig.findMany();
    configCache = new Map(all.map(c => [c.key, c.value]));
    configCacheExpiry = now + CONFIG_TTL_MS;
  }
  return configCache.get(key) ?? defaultValue;
}

async function getConfigInt(key: string, defaultValue: number): Promise<number> {
  const v = await getConfig(key, String(defaultValue));
  const n = parseInt(v, 10);
  return isNaN(n) ? defaultValue : n;
}

async function getConfigFloat(key: string, defaultValue: number): Promise<number> {
  const v = await getConfig(key, String(defaultValue));
  const n = parseFloat(v);
  return isNaN(n) ? defaultValue : n;
}

async function getConfigBool(key: string, defaultValue: boolean): Promise<boolean> {
  const v = await getConfig(key, defaultValue ? 'true' : 'false');
  return v === 'true' || v === '1';
}

// ============ Level formula ============
// XP needed to REACH level n (cumulative): base * mult^(n-1) summed up... actually
// Per the prompt: "XP لازم برای رسیدن به سطح n برابر 1.5^n ضربدر 100" — interpreted as
// cumulative XP needed = sum from k=1 to n of (base * mult^k)
// i.e., total_xp_for_level_n = base * (mult * (mult^n - 1)) / (mult - 1)
// Simpler interpretation: xp_to_reach_n = base * mult^n (cumulative)
// We use: total_xp_for_level_n = base * mult^(n-1)  -- using cumulative
// To compute level from total XP: find largest n such that xp >= base * sum_{k=1..n-1} mult^(k-1)
// To keep it simple and match the formula in prompt (1.5^n * 100), we interpret as:
//   xp_threshold_for_level_n = base * mult^n  (where base=100, mult=1.5)
//   cumulative threshold = sum from k=1 to n of base * mult^k
// Then level = largest n such that cumulative_threshold(n) <= user.xp

export function levelThreshold(n: number, base: number, mult: number): number {
  // Cumulative XP needed to reach level n
  // Threshold for level n = base * mult * (mult^(n-1) - 1) / (mult - 1) for mult != 1
  // i.e., sum of base*mult^k for k=1..n-1, then add 0 for level 1
  if (n <= 1) return 0;
  if (mult === 1) return base * (n - 1);
  // Sum of geometric series: base * mult * (mult^(n-1) - 1) / (mult - 1)
  return Math.round(base * mult * (Math.pow(mult, n - 1) - 1) / (mult - 1));
}

export function computeLevelFromXp(xp: number, base: number, mult: number): number {
  // Find largest n such that levelThreshold(n) <= xp
  let n = 1;
  while (levelThreshold(n + 1, base, mult) <= xp) {
    n++;
    if (n > 1000) break; // safety
  }
  return n;
}

export function levelProgressFraction(xp: number, level: number, base: number, mult: number): number {
  const cur = levelThreshold(level, base, mult);
  const next = levelThreshold(level + 1, base, mult);
  if (next === cur) return 1;
  return Math.max(0, Math.min(1, (xp - cur) / (next - cur)));
}

// ============ Main awardXp function ============
export interface XpAwardResult {
  xpEarned: number;
  coinsEarned: number;
  newLevel: number;
  newTotalXp: number;
  leveledUp: boolean;
  levelUps: number[]; // levels passed through
  achievementsUnlocked: { slug: string; title: string }[];
}

export type XpSource =
  | 'correct_answer'
  | 'wrong_answer'
  | 'lesson_read'
  | 'flashcard_review'
  | 'exam_completion'
  | 'achievement'
  | 'level_up'
  | 'mission_complete'
  | 'user_question_approved';

export async function awardXp(
  userId: string,
  source: XpSource,
  options: {
    count?: number;
    examScore?: number; // 0..maxExamScore
    examMaxScore?: number;
    examAccuracy?: number; // 0..100
    isCorrect?: boolean;
  } = {},
): Promise<XpAwardResult> {
  const base = await getConfigInt('xp_level_base', 100);
  const mult = await getConfigFloat('xp_level_multiplier', 1.5);

  // Calculate XP for this source
  let xpAmount = 0;
  let coinsAmount = 0;

  switch (source) {
    case 'correct_answer': {
      const xpPerCorrect = await getConfigInt('xp_correct_answer', 10);
      const coinPerCorrect = await getConfigInt('coin_per_correct_answer', 1);
      const count = options.count || 1;
      xpAmount = xpPerCorrect * count;
      coinsAmount = coinPerCorrect * count;
      break;
    }
    case 'lesson_read': {
      xpAmount = await getConfigInt('xp_lesson_read', 20);
      break;
    }
    case 'flashcard_review': {
      xpAmount = await getConfigInt('xp_flashcard_review', 2);
      const count = options.count || 1;
      xpAmount *= count;
      break;
    }
    case 'exam_completion': {
      const maxXp = await getConfigInt('xp_exam_max', 150);
      const bonusXp = await getConfigInt('xp_exam_high_score_bonus', 30);
      const threshold = await getConfigInt('xp_exam_high_score_threshold', 80);
      const maxScore = options.examMaxScore || 100;
      const score = options.examScore || 0;
      const accuracy = options.examAccuracy ?? (maxScore > 0 ? Math.round((score / maxScore) * 100) : 0);
      xpAmount = Math.round(maxXp * Math.max(0, Math.min(1, accuracy / 100)));
      if (accuracy >= threshold) {
        xpAmount += bonusXp;
      }
      break;
    }
    case 'achievement': {
      xpAmount = 50; // default; will be overridden if we have achievement context
      break;
    }
    case 'level_up': {
      // No XP awarded for level-up itself, only coins
      xpAmount = 0;
      coinsAmount = await getConfigInt('coin_per_level_up', 20);
      break;
    }
    case 'mission_complete': {
      // Mission rewards are handled separately (xpReward + coinReward on the mission)
      xpAmount = 0;
      coinsAmount = 0;
      break;
    }
    case 'user_question_approved': {
      xpAmount = await getConfigInt('question_contribution_xp', 50);
      coinsAmount = await getConfigInt('question_contribution_coins', 10);
      break;
    }
    case 'wrong_answer': {
      // No XP for wrong answer
      xpAmount = 0;
      break;
    }
  }

  if (xpAmount <= 0 && coinsAmount <= 0) {
    // Still update streak if appropriate (handled elsewhere)
    const user = await db.user.findUnique({ where: { id: userId } });
    return {
      xpEarned: 0,
      coinsEarned: 0,
      newLevel: user?.level || 1,
      newTotalXp: user?.xp || 0,
      leveledUp: false,
      levelUps: [],
      achievementsUnlocked: [],
    };
  }

  // Fetch user
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) {
    return {
      xpEarned: 0,
      coinsEarned: 0,
      newLevel: 1,
      newTotalXp: 0,
      leveledUp: false,
      levelUps: [],
      achievementsUnlocked: [],
    };
  }

  const oldLevel = user.level;
  const newXp = user.xp + xpAmount;
  const newLevel = computeLevelFromXp(newXp, base, mult);
  const leveledUp = newLevel > oldLevel;

  // Coins for level up
  let levelUpCoins = 0;
  const levelUps: number[] = [];
  if (leveledUp) {
    const coinPerLevelUp = await getConfigInt('coin_per_level_up', 20);
    for (let lvl = oldLevel + 1; lvl <= newLevel; lvl++) {
      levelUps.push(lvl);
      levelUpCoins += coinPerLevelUp;
    }
  }

  const totalCoins = coinsAmount + levelUpCoins;

  // Update user
  const updated = await db.user.update({
    where: { id: userId },
    data: {
      xp: newXp,
      level: newLevel,
      coins: { increment: totalCoins },
    },
  });

  // Update weekly stat
  if (xpAmount > 0) {
    await updateWeeklyStat(userId, { xpEarned: xpAmount });
  }

  // Check achievements (streak-based, level-based, etc.)
  const achievementsUnlocked = await checkAchievements(userId, updated);

  // Activity log
  if (xpAmount > 0 || coinsAmount > 0) {
    await db.activity.create({
      data: {
        userId,
        type: source === 'correct_answer' ? 'quiz' : source === 'lesson_read' ? 'lesson' : source === 'exam_completion' ? 'exam' : source === 'achievement' ? 'badge' : 'quiz',
        title: getXpActivityTitle(source, xpAmount, coinsAmount + levelUpCoins),
        detail: null,
        xp: xpAmount,
      },
    }).catch(() => {});
  }

  return {
    xpEarned: xpAmount,
    coinsEarned: totalCoins,
    newLevel: updated.level,
    newTotalXp: updated.xp,
    leveledUp,
    levelUps,
    achievementsUnlocked,
  };
}

function getXpActivityTitle(source: XpSource, xp: number, coins: number): string {
  switch (source) {
    case 'correct_answer': return `پاسخ درست (+${xp} XP)`;
    case 'lesson_read': return `خواندن درس‌نامه (+${xp} XP)`;
    case 'flashcard_review': return `مرور فلش‌کارت (+${xp} XP)`;
    case 'exam_completion': return `پایان آزمون (+${xp} XP, +${coins} سکه)`;
    case 'achievement': return `دستاورد جدید (+${coins} سکه)`;
    case 'user_question_approved': return `سوال تایید شد (+${xp} XP, +${coins} سکه)`;
    default: return `+${xp} XP`;
  }
}

// ============ Hearts ============
export async function loseHeart(userId: string): Promise<{ hearts: number; lost: boolean; outOfHearts: boolean }> {
  const maxHearts = await getConfigInt('hearts_max', 5);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { hearts: 0, lost: false, outOfHearts: false };

  // Don't lose hearts if already at 0
  if (user.hearts <= 0) {
    return { hearts: 0, lost: false, outOfHearts: true };
  }

  const newHearts = Math.max(0, user.hearts - 1);
  await db.user.update({
    where: { id: userId },
    data: {
      hearts: newHearts,
      lastHeartLossAt: new Date(),
      maxHearts: maxHearts, // ensure synced
    },
  });

  return {
    hearts: newHearts,
    lost: true,
    outOfHearts: newHearts === 0,
  };
}

export async function recoverHearts(userId: string): Promise<{ hearts: number; recovered: number }> {
  const maxHearts = await getConfigInt('hearts_max', 5);
  const recoveryMinutes = await getConfigInt('hearts_recovery_minutes', 30);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { hearts: 0, recovered: 0 };

  // If at max or no lastHeartLossAt, no recovery
  if (user.hearts >= maxHearts || !user.lastHeartLossAt) {
    return { hearts: Math.min(maxHearts, user.hearts), recovered: 0 };
  }

  const now = Date.now();
  const elapsedMs = now - user.lastHeartLossAt.getTime();
  const elapsedMin = Math.floor(elapsedMs / 60000);
  const heartsToRecover = Math.floor(elapsedMin / recoveryMinutes);

  if (heartsToRecover <= 0) {
    return { hearts: user.hearts, recovered: 0 };
  }

  const newHearts = Math.min(maxHearts, user.hearts + heartsToRecover);
  const actualRecovered = newHearts - user.hearts;

  // Calculate new lastHeartLossAt (subtract the consumed time)
  const consumedMs = heartsToRecover * recoveryMinutes * 60000;
  const newLossAt = new Date(user.lastHeartLossAt.getTime() + consumedMs);

  await db.user.update({
    where: { id: userId },
    data: {
      hearts: newHearts,
      lastHeartLossAt: newHearts >= maxHearts ? null : newLossAt,
      maxHearts,
    },
  });

  return { hearts: newHearts, recovered: actualRecovered };
}

export async function refillHeartsWithCoins(userId: string): Promise<{ success: boolean; hearts: number; coinsSpent: number; error?: string }> {
  const maxHearts = await getConfigInt('hearts_max', 5);
  const refillCost = await getConfigInt('hearts_refill_cost', 50);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { success: false, hearts: 0, coinsSpent: 0, error: 'کاربر یافت نشد' };

  if (user.hearts >= maxHearts) {
    return { success: false, hearts: user.hearts, coinsSpent: 0, error: 'قلب‌ها کامل است' };
  }

  if (user.coins < refillCost) {
    return { success: false, hearts: user.hearts, coinsSpent: 0, error: 'سکه کافی ندارید' };
  }

  // Refill 1 heart
  await db.user.update({
    where: { id: userId },
    data: {
      hearts: { increment: 1 },
      coins: { decrement: refillCost },
      lastHeartLossAt: user.hearts + 1 >= maxHearts ? null : new Date(),
      maxHearts,
    },
  });

  return {
    success: true,
    hearts: user.hearts + 1,
    coinsSpent: refillCost,
  };
}

// ============ Streak ============
const todayStr = () => new Date().toISOString().slice(0, 10);
const localTodayStr = () => {
  // Tehran timezone offset +3:30
  const now = new Date();
  const shifted = new Date(now.getTime() + 3.5 * 3600 * 1000);
  return shifted.toISOString().slice(0, 10);
};

export async function bumpStreak(userId: string): Promise<{ streak: number; extended: boolean; broken: boolean; freezeUsed: boolean }> {
  const today = localTodayStr();
  const breakHours = await getConfigInt('streak_break_hours', 23);

  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { streak: 0, extended: false, broken: false, freezeUsed: false };

  // Already active today
  if (user.lastActiveDate === today) {
    // Make sure hearts recover is up to date
    await recoverHearts(userId);
    return { streak: user.streak, extended: false, broken: false, freezeUsed: false };
  }

  // Check if streak should be broken (more than breakHours since last activity)
  let streakBroken = false;
  let freezeUsed = false;

  if (user.lastActiveDate) {
    const lastActive = new Date(user.lastActiveDate + 'T00:00:00Z');
    const hoursSince = (Date.now() - lastActive.getTime()) / 3600000;

    if (hoursSince > breakHours + 24) {
      // More than a day late — check freeze
      if (user.freezeCount > 0) {
        // Use a freeze
        await db.user.update({
          where: { id: userId },
          data: { freezeCount: { decrement: 1 } },
        });
        freezeUsed = true;
      } else {
        streakBroken = true;
      }
    } else if (hoursSince > 24) {
      // Crossed midnight but within ~24h — consider streak continued
      // (e.g., late at night yesterday and early morning today)
    }
  }

  const yesterday = new Date(Date.now() - 86400000);
  const yesterdayTehran = new Date(yesterday.getTime() + 3.5 * 3600 * 1000).toISOString().slice(0, 10);
  const newStreak = streakBroken ? 1 : (user.lastActiveDate === yesterdayTehran ? user.streak + 1 : 1);

  await db.user.update({
    where: { id: userId },
    data: {
      lastActiveDate: today,
      streak: newStreak,
    },
  });

  return {
    streak: newStreak,
    extended: !streakBroken && newStreak > user.streak,
    broken: streakBroken,
    freezeUsed,
  };
}

export async function buyStreakFreeze(userId: string): Promise<{ success: boolean; freezeCount: number; coinsSpent: number; error?: string }> {
  const cost = await getConfigInt('streak_freeze_cost', 30);
  const maxFreeze = await getConfigInt('streak_freeze_max', 5);
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return { success: false, freezeCount: 0, coinsSpent: 0, error: 'کاربر یافت نشد' };

  if (user.freezeCount >= maxFreeze) {
    return { success: false, freezeCount: user.freezeCount, coinsSpent: 0, error: 'حداکثر فریز ذخیره شده' };
  }

  if (user.coins < cost) {
    return { success: false, freezeCount: user.freezeCount, coinsSpent: 0, error: 'سکه کافی ندارید' };
  }

  await db.user.update({
    where: { id: userId },
    data: {
      freezeCount: { increment: 1 },
      coins: { decrement: cost },
    },
  });

  return {
    success: true,
    freezeCount: user.freezeCount + 1,
    coinsSpent: cost,
  };
}

// ============ Achievements ============
async function checkAchievements(userId: string, user: { streak: number; level: number; totalLessons: number; totalQuestions: number; totalCorrect: number; totalQuizzes: number }) {
  const unlocked: { slug: string; title: string }[] = [];
  const achievements = await db.achievement.findMany();

  for (const a of achievements) {
    // Skip if already unlocked
    const existing = await db.userAchievement.findUnique({
      where: { userId_achievementId: { userId, achievementId: a.id } },
    });
    if (existing) continue;

    let earned = false;
    switch (a.requirement) {
      case 'read_lessons':
        if (user.totalLessons >= a.requirementValue) earned = true;
        break;
      case 'streak':
        if (user.streak >= a.requirementValue) earned = true;
        break;
      case 'total_questions':
        if (user.totalQuestions >= a.requirementValue) earned = true;
        break;
      case 'total_correct':
        if (user.totalCorrect >= a.requirementValue) earned = true;
        break;
      case 'level':
        if (user.level >= a.requirementValue) earned = true;
        break;
    }

    if (earned) {
      await db.userAchievement.create({
        data: { userId, achievementId: a.id },
      });
      unlocked.push({ slug: a.slug, title: a.title });
      // Award XP and coins for achievement
      await db.user.update({
        where: { id: userId },
        data: {
          xp: { increment: a.xpReward },
          coins: { increment: await getConfigInt('coin_per_achievement', 10) },
        },
      });
      await updateWeeklyStat(userId, { xpEarned: a.xpReward });
    }
  }
  return unlocked;
}

// ============ Daily missions ============
export async function ensureDailyMissions(userId: string): Promise<void> {
  const today = todayStr();
  const missionsCount = await getConfigInt('daily_missions_count', 3);

  // Check if user already has missions for today
  const existing = await db.userMission.findMany({
    where: { userId, date: today },
  });

  if (existing.length >= missionsCount) return;

  // Need to assign missions
  const allMissions = await db.dailyMission.findMany();
  if (allMissions.length === 0) return;

  // Pick random missions (different from existing)
  const existingIds = new Set(existing.map(m => m.missionId));
  const candidates = allMissions.filter(m => !existingIds.has(m.id));
  const toAssign = candidates
    .sort(() => Math.random() - 0.5)
    .slice(0, missionsCount - existing.length);

  for (const m of toAssign) {
    await db.userMission.create({
      data: {
        userId,
        missionId: m.id,
        date: today,
        progress: 0,
        completed: false,
      },
    });
  }
}

export async function updateMissionProgress(
  userId: string,
  event: { type: string; amount: number },
): Promise<void> {
  const today = todayStr();
  await ensureDailyMissions(userId);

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

    // If just completed, award XP and coins
    if (newlyCompleted) {
      await db.user.update({
        where: { id: userId },
        data: {
          xp: { increment: m.xpReward },
          coins: { increment: m.coinReward },
        },
      });
      await updateWeeklyStat(userId, { xpEarned: m.xpReward });
      await db.activity.create({
        data: {
          userId,
          type: 'mission',
          title: `هدف روزانه تکمیل شد: ${m.title} (+${m.xpReward} XP, +${m.coinReward} سکه)`,
          detail: m.description,
          xp: m.xpReward,
        },
      }).catch(() => {});
    }
  }
}

// ============ Leagues ============
const LEAGUE_TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'champion'] as const;
const LEAGUE_LABELS: Record<string, string> = {
  bronze: 'برنز',
  silver: 'نقره',
  gold: 'طلا',
  platinum: 'پلاتین',
  diamond: 'الماس',
  champion: 'قهرمانان',
};

const LEAGUE_COLORS: Record<string, { bg: string; text: string; gradient: string }> = {
  bronze: { bg: 'bg-orange-500/15', text: 'text-orange-400', gradient: 'from-orange-500 to-amber-700' },
  silver: { bg: 'bg-slate-400/15', text: 'text-slate-300', gradient: 'from-slate-300 to-slate-500' },
  gold: { bg: 'bg-amber-400/15', text: 'text-amber-300', gradient: 'from-amber-300 to-yellow-600' },
  platinum: { bg: 'bg-cyan-400/15', text: 'text-cyan-300', gradient: 'from-cyan-300 to-teal-500' },
  diamond: { bg: 'bg-sky-400/15', text: 'text-sky-300', gradient: 'from-sky-300 to-blue-500' },
  champion: { bg: 'bg-fuchsia-400/15', text: 'text-orange-300', gradient: 'from-orange-400 to-orange-600' },
};

export function getLeagueLabel(tier: string): string {
  return LEAGUE_LABELS[tier] || tier;
}

export function getLeagueColor(tier: string) {
  return LEAGUE_COLORS[tier] || LEAGUE_COLORS.bronze;
}

export function getNextLeague(tier: string): string | null {
  const idx = LEAGUE_TIERS.indexOf(tier as typeof LEAGUE_TIERS[number]);
  if (idx < 0 || idx >= LEAGUE_TIERS.length - 1) return null;
  return LEAGUE_TIERS[idx + 1];
}

// Get current week's Saturday and Friday (Tehran timezone)
export function getCurrentWeekBounds(): { start: Date; end: Date; weekNumber: number; year: number } {
  // Tehran offset +3:30
  const now = new Date();
  const tehranNow = new Date(now.getTime() + 3.5 * 3600 * 1000);
  // Get the current day in Tehran (0=Sun, 6=Sat)
  const tehranDay = tehranNow.getUTCDay();
  // Saturday is start of week in Iran (Saturday = 6 in JS getDay)
  // Convert: 0(Sun)=6, 1(Mon)=0, 2(Tue)=1, 3(Wed)=2, 4(Thu)=3, 5(Fri)=4, 6(Sat)=5... no wait
  // Persian week: Sat=day 0, Sun=day 1, ... Fri=day 6
  // JS: Sun=0, Mon=1, Tue=2, Wed=3, Thu=4, Fri=5, Sat=6
  // So persianDay = (jsDay + 1) % 7
  const persianDay = (tehranDay + 1) % 7;
  const tehranToday = new Date(tehranNow);
  tehranToday.setUTCHours(0, 0, 0, 0);
  // Saturday = persian day 0, so subtract persianDay days
  const weekStart = new Date(tehranToday.getTime() - persianDay * 86400000);
  const weekEnd = new Date(weekStart.getTime() + 7 * 86400000 - 1);

  // Week number (Iran)
  const weekNumber = Math.ceil((weekStart.getTime() - new Date(weekStart.getUTCFullYear(), 0, 1).getTime()) / 86400000 / 7);
  return {
    start: new Date(weekStart.getTime() - 3.5 * 3600 * 1000), // Convert back to UTC
    end: new Date(weekEnd.getTime() - 3.5 * 3600 * 1000),
    weekNumber,
    year: weekStart.getUTCFullYear(),
  };
}

export async function getLeagueState(userId: string) {
  const { start, end, weekNumber, year } = getCurrentWeekBounds();

  // Get user's league standing for this week
  let standing = await db.leagueStanding.findUnique({
    where: { userId_weekNumber_year: { userId, weekNumber, year } },
  });

  // If no standing yet, assign to bronze league
  if (!standing) {
    standing = await db.leagueStanding.create({
      data: {
        userId,
        weekNumber,
        year,
        leagueTier: 'bronze',
        xpEarned: 0,
      },
    });
  }

  // Get all users in same league (using leaderboard for now since we don't have many users)
  // Try to get real league standings first
  let groupMembers = await db.leagueStanding.findMany({
    where: { weekNumber, year, leagueTier: standing.leagueTier },
    orderBy: { xpEarned: 'desc' },
  });

  // Fetch user info for each standing
  const userIds = groupMembers.map(s => s.userId);
  const users = userIds.length > 0 ? await db.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, name: true, avatar: true, level: true, xp: true },
  }) : [];
  const userMap = new Map(users.map(u => [u.id, u]));

  // If too few real users, augment with leaderboard entries (bots)
  const groupSize = await getConfigInt('league_group_size', 10);
  if (groupMembers.length < groupSize) {
    const botCount = groupSize - groupMembers.length;
    const bots = await db.leaderboardEntry.findMany({
      orderBy: { xp: 'desc' },
      take: botCount,
    });
    const botMembers = bots.map((b, idx) => ({
      id: `bot_${b.id}`,
      userId: b.id,
      weekNumber,
      year,
      leagueTier: standing.leagueTier,
      xpEarned: b.xp,
      rank: null,
      createdAt: b.createdAt,
      isBot: true,
      name: b.name,
      avatar: b.avatar,
      level: b.level,
    }));
    const realMembers = groupMembers.map(m => ({
      id: m.id,
      userId: m.userId,
      weekNumber,
      year,
      leagueTier: m.leagueTier,
      xpEarned: m.xpEarned,
      rank: m.rank,
      createdAt: m.createdAt,
      isBot: false,
      name: userMap.get(m.userId)?.name || 'کاربر',
      avatar: userMap.get(m.userId)?.avatar || null,
      level: userMap.get(m.userId)?.level || 1,
    }));
    groupMembers = [...realMembers, ...botMembers] as any;
    // Sort by xpEarned desc
    groupMembers.sort((a: any, b: any) => b.xpEarned - a.xpEarned);
  } else {
    groupMembers = groupMembers.map((m, idx) => ({
      id: m.id,
      userId: m.userId,
      weekNumber,
      year,
      leagueTier: m.leagueTier,
      xpEarned: m.xpEarned,
      rank: idx + 1,
      createdAt: m.createdAt,
      isBot: false,
      name: userMap.get(m.userId)?.name || 'کاربر',
      avatar: userMap.get(m.userId)?.avatar || null,
      level: userMap.get(m.userId)?.level || 1,
    })) as any;
  }

  // Find user's rank
  const userRank = groupMembers.findIndex((m: any) => m.userId === userId && !m.isBot) + 1;

  // Promotion/demotion zones
  const promotionCount = await getConfigInt('league_promotion_count', 3);
  const demotionCount = await getConfigInt('league_demotion_count', 3);

  const promotionZone = groupMembers.slice(0, promotionCount).map((m: any) => m.userId);
  const demotionZone = groupMembers.slice(groupMembers.length - demotionCount).map((m: any) => m.userId);

  // Time until week end
  const timeLeft = end.getTime() - Date.now();
  const daysLeft = Math.floor(timeLeft / 86400000);
  const hoursLeft = Math.floor((timeLeft % 86400000) / 3600000);

  return {
    tier: standing.leagueTier,
    tierLabel: getLeagueLabel(standing.leagueTier),
    tierColor: getLeagueColor(standing.leagueTier),
    nextTier: getNextLeague(standing.leagueTier),
    weekNumber,
    year,
    members: groupMembers,
    userRank,
    userXpEarned: standing.xpEarned,
    promotionZone,
    demotionZone,
    promotionCount,
    demotionCount,
    daysLeft,
    hoursLeft,
  };
}

// Update user's league XP (call when user earns XP during the week)
export async function updateLeagueXp(userId: string, xpEarned: number): Promise<void> {
  if (xpEarned <= 0) return;
  const { weekNumber, year } = getCurrentWeekBounds();

  // Get or create standing
  let standing = await db.leagueStanding.findUnique({
    where: { userId_weekNumber_year: { userId, weekNumber, year } },
  });

  if (!standing) {
    standing = await db.leagueStanding.create({
      data: {
        userId,
        weekNumber,
        year,
        leagueTier: 'bronze',
        xpEarned: xpEarned,
      },
    });
  } else {
    await db.leagueStanding.update({
      where: { id: standing.id },
      data: { xpEarned: { increment: xpEarned } },
    });
  }
}

// ============ User settings ============
export async function updateUserSettings(userId: string, settings: { soundEnabled?: boolean; vibrationEnabled?: boolean }): Promise<void> {
  const data: any = {};
  if (settings.soundEnabled !== undefined) data.soundEnabled = settings.soundEnabled;
  if (settings.vibrationEnabled !== undefined) data.vibrationEnabled = settings.vibrationEnabled;
  await db.user.update({
    where: { id: userId },
    data,
  });
}

// ============ Get full state (for HUD) ============
export async function getGamificationState(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user) return null;

  // Recover hearts first (best-effort)
  await recoverHearts(userId);
  const updatedUser = await db.user.findUnique({ where: { id: userId } });
  if (!updatedUser) return null;

  const base = await getConfigInt('xp_level_base', 100);
  const mult = await getConfigFloat('xp_level_multiplier', 1.5);

  const heartsMax = await getConfigInt('hearts_max', 5);
  const heartsRecoveryMinutes = await getConfigInt('hearts_recovery_minutes', 30);

  // Calculate heart recovery time
  let nextHeartInSec = 0;
  if (updatedUser.hearts < heartsMax && updatedUser.lastHeartLossAt) {
    const elapsedMs = Date.now() - updatedUser.lastHeartLossAt.getTime();
    const elapsedSec = Math.floor(elapsedMs / 1000);
    const recoverySec = heartsRecoveryMinutes * 60;
    nextHeartInSec = Math.max(0, recoverySec - (elapsedSec % recoverySec));
    // If we've already passed the recovery threshold, set 0 (will recover on next fetch)
    if (elapsedSec >= recoverySec) {
      // The recoverHearts call above should have already handled this
      nextHeartInSec = 0;
    }
  }

  return {
    name: updatedUser.name,
    xp: updatedUser.xp,
    level: updatedUser.level,
    levelProgress: levelProgressFraction(updatedUser.xp, updatedUser.level, base, mult),
    xpToNextLevel: levelThreshold(updatedUser.level + 1, base, mult) - updatedUser.xp,
    coins: updatedUser.coins,
    hearts: updatedUser.hearts,
    heartsMax,
    nextHeartInSec,
    streak: updatedUser.streak,
    freezeCount: updatedUser.freezeCount,
    soundEnabled: updatedUser.soundEnabled,
    vibrationEnabled: updatedUser.vibrationEnabled,
  };
}
