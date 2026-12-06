// Always dynamic: per-user / live DB state — never cache
export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { checkAdmin } from '@/lib/admin';
import {
  QUESTION_COLUMNS, QUESTION_HELP, QUESTION_EXAMPLES,
  LEGAL_COLUMNS, LEGAL_HELP, LEGAL_EXAMPLES,
  FLASHCARD_COLUMNS, FLASHCARD_HELP, FLASHCARD_EXAMPLES,
  LESSON_COLUMNS, LESSON_HELP, LESSON_EXAMPLES,
  buildCSV,
} from '@/lib/import-service';

const CONFIGS: Record<string, { columns: string[]; help: Array<[string, string]>; examples: string[][]; label: string }> = {
  question: { columns: QUESTION_COLUMNS, help: QUESTION_HELP, examples: QUESTION_EXAMPLES, label: 'سوالات' },
  legal: { columns: LEGAL_COLUMNS, help: LEGAL_HELP, examples: LEGAL_EXAMPLES, label: 'مواد قانون' },
  flashcard: { columns: FLASHCARD_COLUMNS, help: FLASHCARD_HELP, examples: FLASHCARD_EXAMPLES, label: 'فلش‌کارت‌ها' },
  lesson: { columns: LESSON_COLUMNS, help: LESSON_HELP, examples: LESSON_EXAMPLES, label: 'درس‌نامه‌ها' },
};

export async function GET(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'question';

  const config = CONFIGS[type];
  if (!config) {
    return NextResponse.json({ error: 'نوع داده نامعتبر' }, { status: 400 });
  }

  // Build CSV with header + example rows + help sheet
  const csv = buildCSV(config.columns, config.examples, config.help);
  const filename = `vakilo-${type}-template-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
