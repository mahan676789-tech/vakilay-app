import { NextResponse } from 'next/server';
import { checkAdmin } from '@/lib/admin';
import {
  IMPORT_CONFIGS,
  recordImportHistory,
} from '@/lib/import-service';

interface CommitBody {
  type: string;
  filename: string; // "quick-import" for quick imports
  fileType: string; // "text"
  validations: any[];
}

// POST: commit quick-import — reuse the same insert logic as CSV import
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const body: CommitBody = await req.json().catch(() => ({}));
  const { type, filename, fileType, validations } = body;

  if (!type || !validations) {
    return NextResponse.json({ error: 'type و validations الزامی است' }, { status: 400 });
  }

  const config = IMPORT_CONFIGS[type];
  if (!config) {
    return NextResponse.json({ error: 'نوع داده نامعتبر' }, { status: 400 });
  }

  const validRows = validations.filter((v: any) => v.valid);
  const totalRows = validations.length;

  if (validRows.length === 0) {
    return NextResponse.json({
      error: 'هیچ سطر معتبری برای درج وجود ندارد',
      totalRows,
      validCount: 0,
      errorCount: totalRows,
    }, { status: 400 });
  }

  let insertedIds: string[] = [];
  try {
    if (type === 'flashcard') {
      insertedIds = await config.insert(validRows, check.user.id);
    } else {
      insertedIds = await config.insert(validRows);
    }
  } catch (e: any) {
    return NextResponse.json({ error: `خطا در درج: ${e.message}` }, { status: 500 });
  }

  const finalValidRows = validRows.filter((v: any) => v.valid);
  const successCount = finalValidRows.length;
  const errorCount = totalRows - successCount;

  const errors: Array<{ row: number; reason: string }> = [];
  for (const v of validations) {
    if (!v.valid) {
      errors.push({ row: v.rowIndex, reason: v.errors.join('؛ ') });
    }
  }

  const history = await recordImportHistory(
    check.user.id,
    check.user.name,
    type,
    filename || `quick-import-${type}`,
    fileType || 'text',
    {
      totalRows,
      successCount,
      errorCount,
      importedIds: insertedIds,
      errors,
    },
  );

  const typeLabel = type === 'question' ? 'سوال' : type === 'flashcard' ? 'کارت' : 'ماده قانون';

  return NextResponse.json({
    success: true,
    historyId: history.id,
    typeLabel,
    totalRows,
    successCount,
    errorCount,
    insertedCount: insertedIds.length,
    message: `${toFa(successCount)} ${typeLabel} با موفقیت وارد شد` + (errorCount > 0 ? ` (${toFa(errorCount)} خطا)` : ''),
  });
}

const toFa = (n: number) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[parseInt(d, 10)]);
