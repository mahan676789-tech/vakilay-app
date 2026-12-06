// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getDefaultUser } from '@/lib/auth';

// Helper: escape a value for CSV (RFC 4180)
function csvEscape(value: string | null | undefined): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  // Replace newlines with spaces, escape quotes by doubling, wrap in quotes if contains comma/quote/newline
  const cleaned = s.replace(/\r?\n/g, ' ').replace(/"/g, '""');
  if (/[",\n]/.test(cleaned)) {
    return `"${cleaned}"`;
  }
  return cleaned;
}

// GET: export all bookmarked questions as CSV (Excel-compatible, UTF-8 with BOM for proper Persian rendering)
export async function GET() {
  const user = await getDefaultUser();
  if (!user) return NextResponse.json({ error: 'user not found' }, { status: 404 });

  const bookmarks = await db.questionBookmark.findMany({
    where: { userId: user.id },
    include: {
      question: {
        include: {
          topic: {
            select: {
              title: true,
              subject: { select: { title: true, slug: true } },
            },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Header row
  const headers = [
    'ردیف',
    'درس',
    'مبحث',
    'متن سوال',
    'گزینه ۱',
    'گزینه ۲',
    'گزینه ۳',
    'گزینه ۴',
    'پاسخ درست',
    'سطح دشواری',
    'سال آزمون',
    'تحلیل',
    'یادداشت',
    'تاریخ نشان‌کردن',
  ];

  const rows: string[] = [headers.map(csvEscape).join(',')];

  bookmarks.forEach((b, idx) => {
    const q = b.question;
    const correctText = ['اول', 'دوم', 'سوم', 'چهارم'][q.correctChoice - 1] || '';
    rows.push([
      String(idx + 1),
      q.topic?.subject?.title || '',
      q.topic?.title || '',
      q.stem,
      q.choice1,
      q.choice2,
      q.choice3,
      q.choice4,
      `${correctText} (${q.correctChoice})`,
      q.difficulty,
      q.year || '',
      q.explanation,
      b.note || '',
      new Date(b.createdAt).toLocaleDateString('fa-IR'),
    ].map(csvEscape).join(','));
  });

  const csv = rows.join('\r\n');
  // Prepend BOM so Excel reads UTF-8 Persian correctly
  const bom = '\uFEFF';
  const csvContent = bom + csv;

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="vakilo-bookmarks-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
