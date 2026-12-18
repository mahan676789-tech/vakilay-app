/**
 * موتور سیستم هوشمند مطالعه وکیلای
 * =================================
 * ۱) برنامه کامل هدف‌محور: از امروز تا تاریخ هدف (آزمون) — بر اساس
 *    درس‌ها، مباحث خوانده‌شده، تسلط، اشتباهات و زمان مطالعه روزانه
 * ۲) تطبیق خودکار روزانه (adapt): عقب‌افتادگی → منتقل به امروز؛
 *    جلوتر خواندن → کشیدن کارهای فردا به امروز؛ عقب‌ماندگی سنگین →
 *    بازچینی خودکار بقیه برنامه؛ تسلط کم → مرور اضافه خودکار
 * ۳) ماموریت‌های روزانه: درس‌نامه مبحث جدید / تست زنی / فلش‌کارت /
 *    مرور بخش ضعیف — همان چیزی که کاربر خواسته
 */

import { db } from '@/lib/db';

/* ======================= ابزار تاریخ ======================= */

// تاریخ امروز تهران به‌صورت yyyy-mm-dd
export function tehranDateStr(d: Date = new Date()): string {
  const t = new Date(d.getTime() + 3.5 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}

// روز هفته تهران — شنبه=۰ ... جمعه=۶
export function tehranDow(dateStr: string): number {
  return (new Date(dateStr + 'T00:00:00Z').getUTCDay() + 1) % 7;
}

export function addDaysStr(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const ms = new Date(b + 'T00:00:00Z').getTime() - new Date(a + 'T00:00:00Z').getTime();
  return Math.round(ms / 86400000);
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function faToEnDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (c) => String(FA_DIGITS.indexOf(c)));
}

// تبدیل تاریخ شمسی «۱۴۰۴/۰۵/۱۵» به ISO میلادی
export function jalaliToIso(raw: string): string | null {
  if (!raw) return null;
  const m = faToEnDigits(String(raw).trim()).match(/(\d{3,4})[/\-.](\d{1,2})[/\-.](\d{1,2})/);
  if (!m) return null;
  let jy = parseInt(m[1], 10);
  const jm = parseInt(m[2], 10);
  const jd = parseInt(m[3], 10);
  if (jy < 1000) jy += 1300; // فرمت کوتاه «۱۰۴» → «۱۴۰۴»
  if (jm < 1 || jm > 12 || jd < 1 || jd > 31) return null;

  // الگوریتم استاندارد جلالی → میلادی
  jy += 1595;
  let days =
    -355668 +
    365 * jy +
    Math.floor(jy / 33) * 8 +
    Math.floor(((jy % 33) + 3) / 4) +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  let gy = 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  let gd = days + 1;
  const isLeap = (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0;
  const md = [31, isLeap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let gm = 0;
  while (gm < 12 && gd > md[gm]) {
    gd -= md[gm];
    gm++;
  }
  gm += 1;
  if (gm < 1 || gm > 12) return null;
  const mm = String(gm).padStart(2, '0');
  const dd = String(gd).padStart(2, '0');
  return `${gy}-${mm}-${dd}`;
}

function dateFromStr(dateStr: string): Date {
  return new Date(dateStr + 'T00:00:00Z');
}
function strFromDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/* ======================= ساخت برنامه هدف‌محور ======================= */

interface Task {
  activityType: 'lesson' | 'quiz' | 'flashcard' | 'review' | 'exam';
  subjectId: string | null;
  topicId: string | null;
  title: string;
  detail: string | null;
  priority: number;
  xpReward: number;
}

export interface BuildPlanOpts {
  goalDateIso?: string | null;
  dailyMinutes?: number;
  studyDays?: number[]; // 0..6 شنبه=۰
  focusSubjectIds?: string[];
  examType?: string;
  startHour?: number;
}

// چرخش متوازن بین درس‌ها — هر لیست از قبل round-robin شده است
function roundRobin<T>(groups: T[][]): T[] {
  const out: T[] = [];
  let idx = 0;
  while (true) {
    let pushed = false;
    for (const g of groups) {
      if (idx < g.length) {
        out.push(g[idx]);
        pushed = true;
      }
    }
    if (!pushed) break;
    idx++;
  }
  return out;
}

export async function buildGoalPlan(userId: string, opts: BuildPlanOpts) {
  const todayStr = tehranDateStr();
  const dailyMinutes = Math.max(20, Math.min(300, opts.dailyMinutes || 60));
  const studyDays = (opts.studyDays && opts.studyDays.length > 0 ? opts.studyDays : [0, 1, 2, 3, 4, 5, 6]);
  const startHour = Math.min(22, Math.max(6, opts.startHour ?? 18));

  // ---------- ۱) صف درس‌نامه‌ها و مرورها بر اساس اولویت ----------
  const subjects = await db.subject.findMany({
    orderBy: { order: 'asc' },
    include: {
      topics: {
        orderBy: { order: 'asc' },
        include: { _count: { select: { questions: true } } },
      },
    },
  });
  const progresses = await db.topicProgress.findMany({ where: { userId } });
  const pMap = new Map(progresses.map((p) => [p.topicId, p]));

  // اشتباهات باز هر درس (سوالاتی که آخرین بار غلط زده شده)
  const wrongAnswers = await db.userAnswer.findMany({
    where: { isCorrect: false, attempt: { userId } },
    select: { question: { select: { topic: { select: { subjectId: true } } } } },
    distinct: ['questionId'],
  });
  const wrongBySubject: Record<string, number> = {};
  wrongAnswers.forEach((w) => {
    const sid = w.question?.topic?.subjectId;
    if (sid) wrongBySubject[sid] = (wrongBySubject[sid] || 0) + 1;
  });

  // اولویت درس‌ها: دروس انتخابی اول، سپس کم‌پیشرفت‌ترین + بیش‌اشتباه
  const focusSet = new Set(opts.focusSubjectIds || []);
  const scored = subjects.map((s) => {
    const topics = s.topics;
    const readCount = topics.filter((t) => pMap.get(t.id)?.isRead).length;
    const prog = topics.length > 0 ? readCount / topics.length : 1;
    const wrong = wrongBySubject[s.id] || 0;
    return { subject: s, prog, wrong, focus: focusSet.has(s.id) };
  });
  scored.sort((a, b) => {
    if (a.focus !== b.focus) return a.focus ? -1 : 1;
    const sa = a.prog - a.wrong * 0.02;
    const sb = b.prog - b.wrong * 0.02;
    return sa - sb;
  });

  // صف‌ها per-subject → round-robin بین درس‌ها
  const lessonGroups: Task[][] = [];
  const reviewGroups: Task[][] = [];
  const quizGroups: Task[][] = [];

  for (const { subject: s, prog } of scored) {
    const lessons: Task[] = [];
    const reviews: Task[] = [];
    const quizzes: Task[] = [];

    for (const t of s.topics) {
      const p = pMap.get(t.id);
      if (!p?.isRead) {
        lessons.push({
          activityType: 'lesson',
          subjectId: s.id,
          topicId: t.id,
          title: `مبحث جدید: ${t.title}`,
          detail: `درس‌نامه ${s.title}`,
          priority: 1,
          xpReward: 20,
        });
      } else if (p.totalAnswered > 0 && p.masteryLevel < 60) {
        reviews.push({
          activityType: 'review',
          subjectId: s.id,
          topicId: t.id,
          title: `مرور مبحث: ${t.title}`,
          detail: `تسلط ${p.masteryLevel}٪ — کمتر از حد لازم`,
          priority: p.masteryLevel < 40 ? 1 : 2,
          xpReward: 15,
        });
      }
    }

    // تست زنی — سطح فصل (همان «فصل ۴ حقوق تجارت» که کاربر مثال زد)
    const chapterMap: Record<string, { topics: string[]; questions: number }> = {};
    let noChapter = { topics: [] as string[], questions: 0 };
    for (const t of s.topics) {
      const qCount = t._count?.questions ?? 0;
      if (qCount === 0) continue;
      if (t.chapter) {
        if (!chapterMap[t.chapter]) chapterMap[t.chapter] = { topics: [], questions: 0 };
        chapterMap[t.chapter].topics.push(t.id);
        chapterMap[t.chapter].questions += qCount;
      } else {
        noChapter.topics.push(t.id);
        noChapter.questions += qCount;
      }
    }
    Object.entries(chapterMap).forEach(([ch, v]) => {
      quizzes.push({
        activityType: 'quiz',
        subjectId: s.id,
        topicId: null,
        title: `تست زنی: ${ch}`,
        detail: `${s.title} · ${v.questions} سوال`,
        priority: 2,
        xpReward: 15,
      });
    });
    if (noChapter.questions > 0) {
      quizzes.push({
        activityType: 'quiz',
        subjectId: s.id,
        topicId: null,
        title: `تست زنی: ${s.title}`,
        detail: `${noChapter.questions} سوال`,
        priority: 2,
        xpReward: 15,
      });
    }

    // سهم هر درس از صف‌ها متناسب با حجم باقی‌مانده است (round-robin خودش متوازن می‌کند)
    if (prog < 1) lessonGroups.push(lessons);
    if (reviews.length > 0) reviewGroups.push(reviews);
    if (quizzes.length > 0) quizGroups.push(quizzes);
  }

  const lessonQueue = roundRobin(lessonGroups);
  const reviewQueue = roundRobin(reviewGroups);
  const quizQueue = roundRobin(quizGroups);

  // دروس دارای فلش‌کارت برای ماموریت روزانه چرخشی
  const flashSubjects = subjects.map((s) => s.id);

  // ---------- ۲) روزهای باقی‌مانده تا هدف ----------
  let endStr = opts.goalDateIso && opts.goalDateIso > todayStr ? opts.goalDateIso : null;
  if (!endStr) {
    // بدون هدف: افق خودکار = کل برنامه درسی با ۲۵٪ حاشیه
    const totalTasks = lessonQueue.length + reviewQueue.length + quizQueue.length;
    const perDay = itemsPerDay(dailyMinutes);
    const studyDaysCount = studyDays.length;
    const weeksNeeded = Math.ceil(totalTasks / Math.max(1, perDay * studyDaysCount)) + 2;
    endStr = addDaysStr(todayStr, Math.min(180, Math.max(14, weeksNeeded * 7)));
  }

  const days: string[] = [];
  for (let d = todayStr; d <= endStr; d = addDaysStr(d, 1)) {
    if (studyDays.includes(tehranDow(d))) days.push(d);
    if (days.length >= 200) break;
  }

  // ---------- ۳) چیدن ماموریت هر روز ----------
  const items: {
    date: Date; dayOfWeek: number; hour: number; subjectId: string | null;
    activityType: string; topicId: string | null; title: string; detail: string | null;
    priority: number; xpReward: number;
  }[] = [];

  const perDay = itemsPerDay(dailyMinutes);

  for (let di = 0; di < days.length; di++) {
    const day = days[di];
    const wants: string[] =
      perDay === 2 ? ['lesson', 'quiz']
      : perDay === 3 ? ['lesson', 'quiz', 'flashcard']
      : ['lesson', 'quiz', 'flashcard', 'review'];

    const chosen: Task[] = [];
    for (const w of wants) {
      if (w === 'lesson' && lessonQueue.length > 0) chosen.push(lessonQueue.shift()!);
      else if (w === 'quiz' && quizQueue.length > 0) chosen.push(quizQueue.shift()!);
      else if (w === 'review' && reviewQueue.length > 0) chosen.push(reviewQueue.shift()!);
      else if (w === 'flashcard') {
        chosen.push({
          activityType: 'flashcard',
          subjectId: flashSubjects.length > 0 ? flashSubjects[di % flashSubjects.length] : null,
          topicId: null,
          title: 'مرور فلش‌کارت‌ها',
          detail: 'کارت‌های سررسید امروز',
          priority: 3,
          xpReward: 10,
        });
      } else {
        // جای خالی — از صف‌های دیگر
        const fill = lessonQueue.shift() || quizQueue.shift() || reviewQueue.shift();
        if (fill) chosen.push(fill);
        else if (!chosen.some((c) => c.activityType === 'flashcard')) {
          chosen.push({
            activityType: 'flashcard',
            subjectId: null,
            topicId: null,
            title: 'مرور فلش‌کارت‌ها',
            detail: 'تثبیت آموخته‌ها',
            priority: 3,
            xpReward: 10,
          });
        }
      }
    }

    chosen.forEach((task, i) => {
      items.push({
        date: dateFromStr(day),
        dayOfWeek: tehranDow(day),
        hour: Math.min(23, startHour + i),
        subjectId: task.subjectId,
        activityType: task.activityType,
        topicId: task.topicId,
        title: task.title,
        detail: task.detail,
        priority: task.priority,
        xpReward: task.xpReward,
      });
    });
  }

  // ---------- ۴) ذخیره برنامه (جایگزین برنامه هدف قبلی) ----------
  const old = await db.studyPlan.findFirst({ where: { userId, strategy: 'goal' } });
  if (old) {
    await db.planItem.deleteMany({ where: { studyPlanId: old.id } });
    await db.studyPlan.delete({ where: { id: old.id } });
  }

  const plan = await db.studyPlan.create({
    data: {
      userId,
      weekNumber: 0, // برنامه هدف‌محور با 0 ذخیره می‌شود
      year: 0,
      strategy: 'goal',
      goalDate: opts.goalDateIso ? dateFromStr(opts.goalDateIso) : null,
      dailyMinutes,
      title: 'برنامه هوشمند تا هدف',
    },
  });

  if (items.length > 0) {
    await db.planItem.createMany({
      data: items.map((it) => ({ ...it, studyPlanId: plan.id })),
    });
  }

  // ذخیره ترجیحات کاربر
  await db.user.update({
    where: { id: userId },
    data: {
      examDate: opts.goalDateIso ? dateFromStr(opts.goalDateIso) : null,
      dailyStudyMinutes: dailyMinutes,
    },
  });

  return {
    planId: plan.id,
    itemsCount: items.length,
    daysCount: days.length,
    goalDate: opts.goalDateIso || null,
    dailyMinutes,
    lessonsQueued: lessonQueue.length + items.filter((i) => i.activityType === 'lesson').length,
  };
}

function itemsPerDay(dailyMinutes: number): number {
  if (dailyMinutes <= 45) return 2;
  if (dailyMinutes <= 90) return 3;
  return 4;
}

/* ======================= تطبیق خودکار روزانه ======================= */

/**
 * هر بار که «امروز» یا داشبورد باز می‌شود اجرا می‌شود:
 *  - عقب‌افتادگی کم → کارهای عقب‌افتاده به امروز منتقل می‌شوند
 *  - جلو زدن → اگر همه کارهای امروز انجام شده، ۲ کار فردا به امروز می‌آید
 *  - عقب‌ماندگی سنگین (>۶ روز) → بازچینی خودکار بقیه برنامه
 *  - تسلط کم → یک مرور اضافه برای نزدیک‌ترین روز
 */
export async function adaptGoalPlan(userId: string): Promise<void> {
  const plan = await db.studyPlan.findFirst({
    where: { userId, strategy: 'goal' },
    orderBy: { createdAt: 'desc' },
  });
  if (!plan) return;

  const todayStr = tehranDateStr();
  const items = await db.planItem.findMany({
    where: { studyPlanId: plan.id },
    orderBy: [{ date: 'asc' }, { hour: 'asc' }],
  });
  if (items.length === 0) return;

  const dated = items.filter((i) => i.date) as Array<typeof items[number] & { date: Date }>;
  const incomplete = dated.filter((i) => !i.isCompleted);
  const overdue = incomplete.filter((i) => strFromDate(i.date) < todayStr);

  // ---- بازچینی سنگین: عقب‌ماندگی خیلی زیاد → کل آینده دوباره چیده می‌شود
  if (overdue.length > 6) {
    const goalIso = plan.goalDate ? strFromDate(plan.goalDate) : null;
    const { studyDays } = planItemsMeta(items);
    await rebuildRemaining(userId, plan.id, goalIso, studyDays);
    return;
  }

  // ---- انتقال عقب‌افتاده‌ها به امروز (حداکثر ۳)
  const toMove = overdue.slice(0, 3);
  if (toMove.length > 0) {
    let hour = 17;
    for (const it of toMove) {
      await db.planItem.update({
        where: { id: it.id },
        data: {
          date: dateFromStr(todayStr),
          hour: Math.min(23, hour),
          dayOfWeek: tehranDow(todayStr),
        },
      });
      hour += 2;
    }
  }

  // ---- جلو زدن: همه کارهای امروز انجام شده → ۲ کار فردا به امروز
  const todayItems = dated.filter((i) => strFromDate(i.date) === todayStr);
  const todayDone = todayItems.length > 0 && todayItems.every((i) => i.isCompleted);
  if (todayDone) {
    const tomorrowStr = addDaysStr(todayStr, 1);
    const future = incomplete
      .filter((i) => strFromDate(i.date) >= tomorrowStr)
      .slice(0, 2);
    let hour = 20;
    for (const it of future) {
      await db.planItem.update({
        where: { id: it.id },
        data: {
          date: dateFromStr(todayStr),
          hour: Math.min(23, hour),
          dayOfWeek: tehranDow(todayStr),
        },
      });
      hour += 1;
    }
  }

  // ---- تسلط کم → مرور اضافه خودکار (حداکثر یک مرور تازه در هر فراخوانی)
  const lowMastery = await db.topicProgress.findMany({
    where: { userId, isRead: true, masteryLevel: { lt: 40 }, totalAnswered: { gt: 0 } },
    include: { topic: { select: { id: true, title: true, subjectId: true } } },
    take: 5,
  });
  for (const p of lowMastery) {
    const hasUpcoming = incomplete.some(
      (i) => i.topicId === p.topicId && strFromDate(i.date) >= todayStr && i.activityType === 'review',
    );
    if (hasUpcoming) continue;
    // نزدیک‌ترین روز آینده با جا
    const futureDays = [...new Set(incomplete.map((i) => strFromDate(i.date)))]
      .filter((d) => d > todayStr)
      .sort();
    const targetDay = futureDays[0];
    if (!targetDay) break;
    const subj = p.topic?.subjectId;
    const subjTitle = subj
      ? (await db.subject.findUnique({ where: { id: subj }, select: { title: true } }))?.title
      : null;
    await db.planItem.create({
      data: {
        studyPlanId: plan.id,
        date: dateFromStr(targetDay),
        dayOfWeek: tehranDow(targetDay),
        hour: 22,
        subjectId: subj || null,
        activityType: 'review',
        topicId: p.topicId,
        title: `مرور فوری: ${p.topic?.title || 'مبحث ضعیف'}`,
        detail: `تسلط ${p.masteryLevel}٪ — سیستم به‌طور خودکار اضافه کرد${subjTitle ? ` · ${subjTitle}` : ''}`,
        priority: 1,
        xpReward: 15,
      },
    });
    break; // هر بار فقط یکی — شلوغ نشود
  }
}

function planItemsMeta(items: Array<{ dayOfWeek: number }>) {
  const days = [...new Set(items.map((i) => i.dayOfWeek))];
  return { studyDays: days };
}

/** بازچینی آینده برنامه: کارهای ناتمام آینده حذف و صف جدید تا هدف چیده می‌شود */
async function rebuildRemaining(userId: string, planId: string, goalIso: string | null, studyDays: number[]) {
  const todayStr = tehranDateStr();
  // کارهای امروزِ ناتمام نگه داشته می‌شوند؛ آینده حذف
  await db.planItem.deleteMany({
    where: {
      studyPlanId: planId,
      isCompleted: false,
      date: { gt: dateFromStr(todayStr) },
    },
  });

  const plan = await db.studyPlan.findUnique({ where: { id: planId } });
  if (!plan) return;

  await buildGoalPlan(userId, {
    goalDateIso: goalIso,
    dailyMinutes: plan.dailyMinutes,
    studyDays,
    startHour: 18,
  });
}

/* ======================= نمای «امروز» ======================= */

export interface TodayViewItem {
  id: string;
  hour: number;
  activityType: string;
  isCompleted: boolean;
  completedAt: Date | null;
  subject: { id: string; title: string; slug: string; color: string; icon: string } | null;
  title: string | null;
  detail: string | null;
  xpReward: number;
  targetCount: number;
  doneCount: number;
  priority: number;
}

/**
 * نمای امروز — هم برای /api/study-planner/today و هم /api/dashboard
 * اولویت: برنامه هدف‌محور (strategy=goal) → برنامه هفتگی قدیمی
 */
export async function getTodayView(userId: string) {
  await adaptGoalPlan(userId);

  const todayStr = tehranDateStr();

  // ---------- برنامه هدف‌محور ----------
  const goalPlan = await db.studyPlan.findFirst({
    where: { userId, strategy: 'goal' },
    orderBy: { createdAt: 'desc' },
  });

  if (goalPlan) {
    const items = await db.planItem.findMany({
      where: { studyPlanId: goalPlan.id, date: dateFromStr(todayStr) },
      orderBy: { hour: 'asc' },
      include: { subject: { select: { id: true, title: true, slug: true, color: true, icon: true } } },
    });

    const todayItems: TodayViewItem[] = items.map((i) => ({
      id: i.id,
      hour: i.hour,
      activityType: i.activityType,
      isCompleted: i.isCompleted,
      completedAt: i.completedAt,
      subject: i.subject,
      title: i.title,
      detail: i.detail,
      xpReward: i.xpReward || 15,
      targetCount: i.targetCount,
      doneCount: i.doneCount,
      priority: i.priority,
    }));

    const completedCount = todayItems.filter((i) => i.isCompleted).length;
    const progress = todayItems.length > 0 ? Math.round((completedCount / todayItems.length) * 100) : 0;
    const next = todayItems.find((i) => !i.isCompleted);
    const isRestDay = todayItems.length === 0;

    const goalIso = goalPlan.goalDate ? strFromDate(goalPlan.goalDate) : null;

    let suggestion: { type: string; title: string; itemId?: string; subject?: unknown } | null = null;
    if (next) {
      suggestion = {
        type: next.activityType,
        itemId: next.id,
        subject: next.subject,
        title: next.title || suggestionTitle(next.activityType, next.subject?.title),
      };
    } else if (!isRestDay) {
      suggestion = { type: 'done', title: 'همه ماموریت‌های امروز انجام شد — عالی بودی!' };
    } else {
      suggestion = { type: 'rest', title: 'امروز روز استراحت است — مرور سبک فلش‌کارت کافی است' };
    }

    return {
      hasPlan: true,
      strategy: 'goal' as const,
      isRestDay,
      todayItems: todayItems.map((t) => ({
        id: t.id,
        hour: t.hour,
        activityType: t.activityType,
        isCompleted: t.isCompleted,
        completedAt: t.completedAt,
        subject: t.subject,
        title: t.title,
        detail: t.detail,
        xpReward: t.xpReward,
        targetCount: t.targetCount,
        doneCount: t.doneCount,
        priority: t.priority,
      })),
      completedCount,
      totalCount: todayItems.length,
      progress,
      suggestion,
      goalInfo: {
        goalDate: goalIso,
        daysLeft: goalIso ? Math.max(0, daysBetween(todayStr, goalIso)) : null,
        dailyMinutes: goalPlan.dailyMinutes,
      },
    };
  }

  // ---------- برنامه هفتگی قدیمی (سازگاری) ----------
  const now = new Date();
  const dow = tehranDow(todayStr);
  const weekNumber = getWeekNumber(now);
  const year = now.getFullYear();

  const plan = await db.studyPlan.findUnique({
    where: { userId_weekNumber_year: { userId, weekNumber, year } },
    include: {
      items: {
        where: { dayOfWeek: dow },
        orderBy: { hour: 'asc' },
        include: { subject: { select: { id: true, title: true, slug: true, color: true, icon: true } } },
      },
    },
  });

  if (!plan) {
    return { hasPlan: false, strategy: 'none' as const, isRestDay: false, todayItems: [], completedCount: 0, totalCount: 0, progress: 0, suggestion: null, goalInfo: null };
  }

  const todayItems = plan.items.map((i) => ({
    id: i.id,
    hour: i.hour,
    activityType: i.activityType,
    isCompleted: i.isCompleted,
    completedAt: i.completedAt,
    subject: i.subject,
    title: i.title,
    detail: i.detail,
    xpReward: i.xpReward || 15,
    targetCount: i.targetCount,
    doneCount: i.doneCount,
    priority: i.priority,
  }));

  const completedCount = todayItems.filter((i) => i.isCompleted).length;
  const progress = todayItems.length > 0 ? Math.round((completedCount / todayItems.length) * 100) : 0;
  const next = todayItems.find((i) => !i.isCompleted);

  return {
    hasPlan: true,
    strategy: 'weekly' as const,
    isRestDay: todayItems.length === 0,
    todayItems,
    completedCount,
    totalCount: todayItems.length,
    progress,
    suggestion: next
      ? { type: next.activityType, itemId: next.id, subject: next.subject, title: next.title || suggestionTitle(next.activityType, next.subject?.title) }
      : todayItems.length > 0
        ? { type: 'done', title: 'تمام کارهای امروز انجام شد!' }
        : null,
    goalInfo: null,
  };
}

export function suggestionTitle(type: string, subject?: string): string {
  const titles: Record<string, string> = {
    lesson: `مبحث جدید ${subject || ''}`,
    quiz: `تست زنی ${subject || ''}`,
    flashcard: `مرور فلش‌کارت ${subject || ''}`,
    exam: 'آزمون شبیه‌ساز',
    review: `مرور ${subject || 'اشتباهات'}`,
  };
  return (titles[type] || 'فعالیت مطالعه').trim();
}

function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}
