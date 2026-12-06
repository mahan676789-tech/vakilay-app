// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';
import { buildGoalPlan, jalaliToIso } from '@/lib/smart-planner';

// POST: save wizard data and generate the SMART goal-based plan
export async function POST(req: Request) {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const { studyDays, hoursPerDay, startTime, examDate, dailyGoalMinutes, focusSubjects, examType } = body;

  // Save the user's target exam (قضاوت / وکالت / اسکودا / سردفتری)
  const VALID_EXAM_TYPES = ['qazaviat', 'vekalat', 'eskoda', 'sardaftari'];
  const examTypeValid = typeof examType === 'string' && VALID_EXAM_TYPES.includes(examType);
  if (examTypeValid) {
    await db.user.update({ where: { id: user.id }, data: { examTarget: examType } });
  }

  // تاریخ هدف — شمسی یا میلادی
  const goalDateIso = examDate
    ? (jalaliToIso(examDate) || parseIsoOrNull(examDate))
    : null;

  // زمان روزانه — دقیقه (اسلایدر ویزارد) یا بر اساس ساعت انتخابی
  const dailyMinutes = Math.max(
    20,
    Math.min(300, dailyGoalMinutes || (hoursPerDay ? hoursPerDay * 60 : 60)),
  );

  // ساخت برنامه هوشمند هدف‌محور — از امروز تا تاریخ هدف
  const result = await buildGoalPlan(user.id, {
    goalDateIso,
    dailyMinutes,
    studyDays: Array.isArray(studyDays) ? studyDays : [],
    focusSubjectIds: Array.isArray(focusSubjects) ? focusSubjects : [],
    examType: examTypeValid ? examType : undefined,
    startHour: typeof startTime === 'number' ? startTime : 18,
  });

  return NextResponse.json({
    success: true,
    planId: result.planId,
    itemsCount: result.itemsCount,
    daysCount: result.daysCount,
    goalDate: result.goalDate,
    dailyMinutes: result.dailyMinutes,
    message: result.goalDate
      ? `برنامه کامل تا آزمون چیده شد — ${result.itemsCount} ماموریت در ${result.daysCount} روز`
      : `برنامه هوشمندت آماده شد — ${result.itemsCount} ماموریت`,
  });
}

// GET: check if user has completed wizard
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const plan = await db.studyPlan.findFirst({
    where: { userId: user.id, strategy: 'goal' },
    orderBy: { createdAt: 'desc' },
    include: { items: { take: 1 } },
  });

  // برنامه هفتگی قدیمی هم شمرده شود (سازگاری)
  let legacyCount = 0;
  if (!plan) {
    const legacy = await db.studyPlan.findFirst({
      where: { userId: user.id },
      include: { items: { take: 1 } },
    });
    legacyCount = legacy?.items.length || 0;
  }

  return NextResponse.json({
    hasPlan: !!plan || legacyCount > 0,
    planId: plan?.id,
    itemsCount: plan ? undefined : legacyCount,
    totalMissions: plan ? await db.planItem.count({ where: { studyPlanId: plan.id } }) : legacyCount,
    examTarget: user.examTarget || null,
    goalDate: plan?.goalDate ? plan.goalDate.toISOString().slice(0, 10) : (user.examDate ? user.examDate.toISOString().slice(0, 10) : null),
    dailyMinutes: plan?.dailyMinutes || user.dailyStudyMinutes || null,
  });
}

function parseIsoOrNull(s: string): string | null {
  const m = String(s).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00Z`);
  return isNaN(d.getTime()) ? null : `${m[1]}-${m[2]}-${m[3]}`;
}
