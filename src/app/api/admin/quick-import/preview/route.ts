import { NextResponse } from 'next/server';
import { checkAdmin } from '@/lib/admin';
import { parseQuickImport, type QuickImportType } from '@/lib/quick-import';

// POST: parse text and return validation results (no insert)
// Body: { text: string, type: 'question' | 'flashcard' | 'legal' }
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body = await req.json().catch(() => ({}));
  const { text, type } = body;

  if (!text || !type) {
    return NextResponse.json({ error: 'text و type الزامی است' }, { status: 400 });
  }

  if (!['question', 'flashcard', 'legal'].includes(type)) {
    return NextResponse.json({ error: 'type نامعتبر (question | flashcard | legal)' }, { status: 400 });
  }

  try {
    const validations = parseQuickImport(text, type as QuickImportType);
    const validCount = validations.filter(v => v.valid).length;
    const errorCount = validations.length - validCount;

    return NextResponse.json({
      type,
      totalRows: validations.length,
      validCount,
      errorCount,
      preview: validations.slice(0, 10).map(v => ({
        rowIndex: v.rowIndex,
        valid: v.valid,
        errors: v.errors,
        raw: v.raw,
      })),
      allValidations: validations.map(v => ({
        rowIndex: v.rowIndex,
        valid: v.valid,
        errors: v.errors,
        data: v.data,
        raw: v.raw,
      })),
    });
  } catch (e: any) {
    return NextResponse.json({ error: `خطا در پارس: ${e.message}` }, { status: 500 });
  }
}
