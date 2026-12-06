import { NextResponse } from 'next/server';
import { checkAdmin } from '@/lib/admin';
import {
  IMPORT_CONFIGS,
  parseUploadedFile,
  validateAllRows,
  type RowValidation,
} from '@/lib/import-service';

// POST: upload file and get preview with validation (NO insert yet)
// Body: FormData with 'file' and 'type' (question|legal|flashcard|lesson)
export async function POST(req: Request) {
  const check = await checkAdmin();
  if ('error' in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const formData = await req.formData();
  const file = formData.get('file') as File;
  const type = formData.get('type') as string;

  if (!file || !type) {
    return NextResponse.json({ error: 'file و type الزامی است' }, { status: 400 });
  }

  const config = IMPORT_CONFIGS[type];
  if (!config) {
    return NextResponse.json({ error: 'نوع داده نامعتبر' }, { status: 400 });
  }

  // Parse the file
  const parsed = await parseUploadedFile(file);
  if (parsed.error) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  if (parsed.rows.length === 0) {
    return NextResponse.json({ error: 'فایل خالی است' }, { status: 400 });
  }

  // Validate all rows
  const { headerMap, validations, missingColumns } = validateAllRows(parsed.rows, config);

  if (missingColumns.length > 0) {
    return NextResponse.json({
      error: `ستون‌های ناقص: ${missingColumns.join(', ')}`,
      missingColumns,
      headerRow: parsed.rows[0],
    }, { status: 400 });
  }

  // Return preview: first 10 rows with validation status
  const previewValidations = validations.slice(0, 10);
  const validCount = validations.filter(v => v.valid).length;
  const errorCount = validations.length - validCount;

  // Store the full parsed data + validations in a temporary holding area
  // For simplicity, we return the full validation list (client stores it and sends back on commit)
  // But that could be large. Alternative: store in DB temporarily.
  // For now, return everything and let client store locally.

  return NextResponse.json({
    type,
    filename: file.name,
    fileType: parsed.fileType,
    totalRows: validations.length,
    validCount,
    errorCount,
    missingColumns,
    headerRow: parsed.rows[0],
    preview: previewValidations.map(v => ({
      rowIndex: v.rowIndex,
      valid: v.valid,
      errors: v.errors,
      raw: v.raw,
    })),
    // Full validations for commit — but we'll store them as a hash that client sends back
    // For now, return all validations so client can re-send them on commit
    allValidations: validations.map(v => ({
      rowIndex: v.rowIndex,
      valid: v.valid,
      errors: v.errors,
      data: v.data,
      raw: v.raw,
    })),
  });
}
