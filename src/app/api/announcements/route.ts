// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// GET: active announcements for all users (اطلاع‌رسانی آزمون‌ها)
export async function GET() {
  const now = new Date();
  const announcements = await db.announcement.findMany({
    where: {
      isActive: true,
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: now } },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: 60,
  });

  return NextResponse.json({ announcements });
}
