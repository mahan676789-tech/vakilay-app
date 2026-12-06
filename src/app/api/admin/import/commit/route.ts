import { NextResponse } from 'next/server';
import { checkAdmin } from '@/lib/admin';
import {
  IMPORT_CONFIGS,
  type RowValidation,
  recordImportHistory,
} from '@/lib/import-service';

interface CommitBody {
  type: string;
  filename: string;
  fileType: string;
  validations: RowValidation[];
  insertErrorsOnly?: boolean; // if true, only insert valid rows; default false
}

// POST: commit the import — insert validated rows into the database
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

  // Only insert valid rows
  const validRows = validations.filter(v => v.valid);
  const totalRows = validations.length;

  if (validRows.length === 0) {
    return NextResponse.json({
      error: 'هیچ سطر معتبری برای درج وجود ندارد',
      totalRows,
      validCount: 0,
      errorCount: totalRows,
    }, { status: 400 });
  }

  // Perform the insert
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

  // Some rows might have been invalidated during insert (FK errors etc.)
  const finalValidRows = validRows.filter(v => v.valid);
  const successCount = finalValidRows.length;
  const errorCount = totalRows - successCount;

  // Collect errors
  const errors: Array<{ row: number; reason: string }> = [];
  for (const v of validations) {
    if (!v.valid) {
      errors.push({ row: v.rowIndex, reason: v.errors.join('؛ ') });
    }
  }

  // Record in history
  const history = await recordImportHistory(
    check.user.id,
    check.user.name,
    type,
    filename || 'unknown',
    fileType || 'csv',
    {
      totalRows,
      successCount,
      errorCount,
      importedIds: insertedIds,
      errors,
    },
  );

  return NextResponse.json({
    success: true,
    historyId: history.id,
    totalRows,
    successCount,
    errorCount,
    insertedCount: insertedIds.length,
    errors: errors.slice(0, 20), // first 20 errors for display
  });
}
