import { db } from '@/lib/db';
import { logAdminAction } from '@/lib/admin';

// ===== CSV Parser (no external dependency) =====
// Parses CSV text into 2D array, handling quoted fields with commas/newlines
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;
  // BOM handling
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          currentField += '"';
          i++; // skip next
        } else {
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\r') {
        // skip (handled by \n)
      } else if (char === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }
  // Last field
  if (currentField !== '' || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  // Filter out empty rows (rows where all cells are empty)
  return rows.filter(row => row.some(cell => cell.trim() !== ''));
}

// ===== CSV Builder =====
export function buildCSV(headers: string[], rows: string[][], helpSheet?: Array<[string, string]>): string {
  let csv = '\uFEFF'; // BOM for Excel UTF-8 detection
  // Data sheet
  csv += headers.map(escapeCSV).join(',') + '\r\n';
  for (const row of rows) {
    csv += row.map(cell => escapeCSV(cell || '')).join(',') + '\r\n';
  }
  // Help sheet as a second section (separated by blank line)
  if (helpSheet && helpSheet.length > 0) {
    csv += '\r\n';
    csv += 'راهنمای ستون‌ها\r\n';
    csv += 'ستون,توضیح\r\n';
    for (const [col, desc] of helpSheet) {
      csv += `${escapeCSV(col)},${escapeCSV(desc)}\r\n`;
    }
  }
  return csv;
}

function escapeCSV(value: string): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

// ===== Validation Result Types =====
export interface RowValidation {
  rowIndex: number; // 1-based (excluding header)
  valid: boolean;
  errors: string[];
  data?: any; // parsed data for valid rows
  raw: string[]; // raw cells
}

export interface ImportResult {
  totalRows: number;
  validCount: number;
  errorCount: number;
  rows: RowValidation[]; // all rows with validation status
  importedIds: string[]; // IDs of inserted records
}

// ===== Question Import =====
export const QUESTION_COLUMNS = [
  'subject_slug', 'topic_title', 'stem', 'choice1', 'choice2', 'choice3', 'choice4',
  'correct_choice', 'explanation', 'hint', 'difficulty', 'year', 'tags',
];

export const QUESTION_HELP: Array<[string, string]> = [
  ['subject_slug', 'شناسه درس (مثال: civil-law) — اجباری'],
  ['topic_title', 'عنوان مبحث (اگر وجود نداشته باشد، ساخته می‌شود) — اجباری'],
  ['stem', 'متن سوال — اجباری'],
  ['choice1', 'گزینه ۱ — اجباری'],
  ['choice2', 'گزینه ۲ — اجباری'],
  ['choice3', 'گزینه ۳ — اجباری'],
  ['choice4', 'گزینه ۴ — اجباری'],
  ['correct_choice', 'شماره گزینه درست (۱، ۲، ۳ یا ۴) — اجباری'],
  ['explanation', 'تحلیل/تشریح پاسخ — اجباری'],
  ['hint', 'راهنمایی (اختیاری)'],
  ['difficulty', 'سختی: easy | medium | hard (پیش‌فرض: medium)'],
  ['year', 'سال آزمون (اختیاری، مثال: ۱۴۰۲)'],
  ['tags', 'برچسب‌ها با کاما (اختیاری)'],
];

export const QUESTION_EXAMPLES: string[][] = [
  ['civil-law', 'منابع حقوق', 'تفسیر قانون بر چه اساسی است؟', 'نیت قانون‌گذار', 'نظر قاضی', 'عرف', 'رویه خارجی', '1', 'تفسیر بر اساس نیت قانون‌گذار است', '', 'medium', '۱۳۹۹', 'تفسیر,قانون'],
  ['criminal-law', 'بزه‌ها', 'سرقت چه نوع جرمی است؟', 'جلدی', 'مرگ', 'مالی', 'جنایی', '3', 'سرقت از جرایم مالی است', '', 'easy', '', 'سرقت'],
];

// Validate question row
export function validateQuestionRow(rowIndex: number, cells: string[], headerMap: Record<string, number>): RowValidation {
  const errors: string[] = [];
  const get = (col: string) => {
    const idx = headerMap[col];
    return idx !== undefined ? (cells[idx] || '').trim() : '';
  };

  const subjectSlug = get('subject_slug');
  const topicTitle = get('topic_title');
  const stem = get('stem');
  const choice1 = get('choice1');
  const choice2 = get('choice2');
  const choice3 = get('choice3');
  const choice4 = get('choice4');
  const correctChoiceStr = get('correct_choice');
  const explanation = get('explanation');
  const hint = get('hint');
  const difficulty = get('difficulty') || 'medium';
  const year = get('year');
  const tags = get('tags');

  if (!subjectSlug) errors.push('شناسه درس خالی است');
  if (!topicTitle) errors.push('عنوان مبحث خالی است');
  if (!stem) errors.push('متن سوال خالی است');
  if (!choice1) errors.push('گزینه ۱ خالی است');
  if (!choice2) errors.push('گزینه ۲ خالی است');
  if (!choice3) errors.push('گزینه ۳ خالی است');
  if (!choice4) errors.push('گزینه ۴ خالی است');
  if (!explanation) errors.push('تحلیل خالی است');

  // Validate correct_choice
  let correctChoice = 0;
  if (!correctChoiceStr) {
    errors.push('گزینه درست خالی است');
  } else {
    // Handle Persian digits
    const normalized = correctChoiceStr.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    const num = parseInt(normalized, 10);
    if (isNaN(num) || num < 1 || num > 4) {
      errors.push('گزینه درست باید ۱، ۲، ۳ یا ۴ باشد');
    } else {
      correctChoice = num;
    }
  }

  // Validate difficulty
  if (difficulty && !['easy', 'medium', 'hard'].includes(difficulty)) {
    errors.push('سختی باید easy، medium یا hard باشد');
  }

  // Validate subject_slug exists
  if (subjectSlug) {
    // We'll check existence at insert time, not here (to avoid N queries)
  }

  const valid = errors.length === 0;
  return {
    rowIndex,
    valid,
    errors,
    data: valid ? {
      subjectSlug, topicTitle, stem,
      choice1, choice2, choice3, choice4,
      correctChoice,
      explanation,
      hint: hint || null,
      difficulty: difficulty || 'medium',
      year: year || null,
      tags: tags || null,
    } : undefined,
    raw: cells,
  };
}

// Insert validated question rows into the database
export async function insertQuestions(rows: RowValidation[]): Promise<string[]> {
  const insertedIds: string[] = [];
  // Cache subjects and topics
  const subjectCache = new Map<string, string>(); // slug -> id
  const topicCache = new Map<string, string>(); // "subjectId|title" -> id

  for (const row of rows) {
    if (!row.valid || !row.data) continue;
    const d = row.data;

    // Get or cache subject
    let subjectId = subjectCache.get(d.subjectSlug);
    if (!subjectId) {
      const subject = await db.subject.findUnique({ where: { slug: d.subjectSlug } });
      if (!subject) {
        row.valid = false;
        row.errors.push(`درس با شناسه "${d.subjectSlug}" یافت نشد`);
        continue;
      }
      subjectId = subject.id;
      subjectCache.set(d.subjectSlug, subjectId);
    }

    // Get or create topic
    const topicKey = `${subjectId}|${d.topicTitle}`;
    let topicId = topicCache.get(topicKey);
    if (!topicId) {
      let topic = await db.topic.findFirst({ where: { subjectId, title: d.topicTitle } });
      if (!topic) {
        const order = await db.topic.count({ where: { subjectId } });
        topic = await db.topic.create({
          data: { subjectId, title: d.topicTitle, description: '', order },
        });
      }
      topicId = topic.id;
      topicCache.set(topicKey, topicId);
    }

    // Create question
    const question = await db.question.create({
      data: {
        topicId,
        stem: d.stem,
        choice1: d.choice1, choice2: d.choice2, choice3: d.choice3, choice4: d.choice4,
        correctChoice: d.correctChoice,
        explanation: d.explanation,
        hint: d.hint,
        difficulty: d.difficulty,
        year: d.year,
        tags: d.tags,
      },
    });
    insertedIds.push(question.id);
  }
  return insertedIds;
}

// ===== Legal Document Import =====
export const LEGAL_COLUMNS = ['law_slug', 'law_title', 'article_number', 'title', 'content', 'category', 'tags'];

export const LEGAL_HELP: Array<[string, string]> = [
  ['law_slug', 'شناسه قانون (مثال: civil-code) — اجباری'],
  ['law_title', 'نام قانون (مثال: قانون مدنی) — اجباری'],
  ['article_number', 'شماره ماده (مثال: ۱۹۰ یا 190) — اجباری'],
  ['title', 'عنوان ماده (اختیاری)'],
  ['content', 'متن کامل ماده — اجباری'],
  ['category', 'دسته (اختیاری، مثال: عقود)'],
  ['tags', 'برچسب‌ها با کاما (اختیاری)'],
];

export const LEGAL_EXAMPLES: string[][] = [
  ['civil-code', 'قانون مدنی', '190', 'تعریف عقد', 'عقد آن است که یکی طرف در مقابل دفع مالکیتی که به طرف دیگر می‌دهد، مالی از او اخذ کند.', 'عقود', 'عقد,تعریف'],
  ['penal-code', 'قانون مجازات اسلامی', '۱', 'مقدمه', 'مجازات بازدارنده عبارت است از حبس یا جزای نقدی.', 'کلیات', 'مقدمه'],
];

export function validateLegalRow(rowIndex: number, cells: string[], headerMap: Record<string, number>): RowValidation {
  const errors: string[] = [];
  const get = (col: string) => {
    const idx = headerMap[col];
    return idx !== undefined ? (cells[idx] || '').trim() : '';
  };

  const lawSlug = get('law_slug');
  const lawTitle = get('law_title');
  const articleNumber = get('article_number');
  const title = get('title');
  const content = get('content');
  const category = get('category');
  const tags = get('tags');

  if (!lawSlug) errors.push('شناسه قانون خالی است');
  if (!lawTitle) errors.push('نام قانون خالی است');
  if (!articleNumber) errors.push('شماره ماده خالی است');
  if (!content) errors.push('متن ماده خالی است');

  const valid = errors.length === 0;
  return {
    rowIndex,
    valid,
    errors,
    data: valid ? {
      lawSlug, lawTitle, articleNumber, title: title || null,
      content, category: category || null, tags: tags || null,
    } : undefined,
    raw: cells,
  };
}

export async function insertLegalDocs(rows: RowValidation[]): Promise<string[]> {
  const insertedIds: string[] = [];
  for (const row of rows) {
    if (!row.valid || !row.data) continue;
    const d = row.data;

    // Check for duplicate (lawSlug + articleNumber)
    const existing = await db.legalDocument.findUnique({
      where: { lawSlug_articleNumber: { lawSlug: d.lawSlug, articleNumber: d.articleNumber } },
    });
    if (existing) {
      row.valid = false;
      row.errors.push(`ماده ${d.articleNumber} از ${d.lawTitle} قبلاً وجود دارد`);
      continue;
    }

    const doc = await db.legalDocument.create({
      data: {
        lawSlug: d.lawSlug,
        lawTitle: d.lawTitle,
        articleNumber: d.articleNumber,
        title: d.title,
        content: d.content,
        category: d.category,
        tags: d.tags,
      },
    });
    insertedIds.push(doc.id);
  }
  return insertedIds;
}

// ===== Flashcard Import =====
export const FLASHCARD_COLUMNS = ['subject_slug', 'front', 'back'];

export const FLASHCARD_HELP: Array<[string, string]> = [
  ['subject_slug', 'شناسه درس (اختیاری — اگر خالی باشد، فلش‌کارت عمومی است)'],
  ['front', 'روی کارت (سوال/اصطلاح) — اجباری'],
  ['back', 'پشت کارت (جواب/تعریف) — اجباری'],
];

export const FLASHCARD_EXAMPLES: string[][] = [
  ['', 'اهلیت استیفاء', 'قابلیت اجرای حقوق توسط شخص صاحب حق'],
  ['civil-law', 'اهلیت تمتع', 'صلاحیت شخص برای دارا شدن حق'],
];

export function validateFlashcardRow(rowIndex: number, cells: string[], headerMap: Record<string, number>): RowValidation {
  const errors: string[] = [];
  const get = (col: string) => {
    const idx = headerMap[col];
    return idx !== undefined ? (cells[idx] || '').trim() : '';
  };

  const subjectSlug = get('subject_slug');
  const front = get('front');
  const back = get('back');

  if (!front) errors.push('روی کارت خالی است');
  if (!back) errors.push('پشت کارت خالی است');

  const valid = errors.length === 0;
  return {
    rowIndex,
    valid,
    errors,
    data: valid ? { subjectSlug: subjectSlug || null, front, back } : undefined,
    raw: cells,
  };
}

export async function insertFlashcards(rows: RowValidation[], adminUserId: string): Promise<string[]> {
  const insertedIds: string[] = [];
  const subjectCache = new Map<string, string | null>();

  for (const row of rows) {
    if (!row.valid || !row.data) continue;
    const d = row.data;

    let subjectId: string | null = null;
    if (d.subjectSlug) {
      if (!subjectCache.has(d.subjectSlug)) {
        const subject = await db.subject.findUnique({ where: { slug: d.subjectSlug } });
        subjectCache.set(d.subjectSlug, subject?.id || null);
        if (!subject) {
          row.valid = false;
          row.errors.push(`درس با شناسه "${d.subjectSlug}" یافت نشد`);
          continue;
        }
      }
      subjectId = subjectCache.get(d.subjectSlug) || null;
      if (!subjectId) {
        row.valid = false;
        row.errors.push(`درس با شناسه "${d.subjectSlug}" یافت نشد`);
        continue;
      }
    }

    const card = await db.flashcard.create({
      data: {
        userId: adminUserId,
        subjectId,
        front: d.front,
        back: d.back,
        isGlobal: true,
      },
    });
    insertedIds.push(card.id);
  }
  return insertedIds;
}

// ===== Lesson (Topic + Lesson content) Import =====
export const LESSON_COLUMNS = ['subject_slug', 'topic_title', 'lesson_content', 'duration_min'];

export const LESSON_HELP: Array<[string, string]> = [
  ['subject_slug', 'شناسه درس — اجباری'],
  ['topic_title', 'عنوان مبحث — اجباری (اگر وجود نداشته باشد ساخته می‌شود)'],
  ['lesson_content', 'متن درس‌نامه (Markdown) — اجباری'],
  ['duration_min', 'مدت تخمینی به دقیقه (پیش‌فرض: ۱۰)'],
];

export const LESSON_EXAMPLES: string[][] = [
  ['civil-law', 'منابع حقوق', '# منابع حقوق مدنی ایران\n\nقانون مهم‌ترین منبع حقوق مدنی است.', '15'],
  ['criminal-law', 'بزه‌ها', '# انواع بزه‌ها\n\nبزه‌ها به جلدی، مالی و جنایی تقسیم می‌شوند.', '20'],
];

export function validateLessonRow(rowIndex: number, cells: string[], headerMap: Record<string, number>): RowValidation {
  const errors: string[] = [];
  const get = (col: string) => {
    const idx = headerMap[col];
    return idx !== undefined ? (cells[idx] || '').trim() : '';
  };

  const subjectSlug = get('subject_slug');
  const topicTitle = get('topic_title');
  const lessonContent = get('lesson_content');
  const durationStr = get('duration_min') || '10';

  if (!subjectSlug) errors.push('شناسه درس خالی است');
  if (!topicTitle) errors.push('عنوان مبحث خالی است');
  if (!lessonContent) errors.push('متن درس‌نامه خالی است');

  let duration = 10;
  if (durationStr) {
    const normalized = durationStr.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
    const num = parseInt(normalized, 10);
    if (isNaN(num) || num <= 0) {
      errors.push('مدت باید عدد مثبت باشد');
    } else {
      duration = num;
    }
  }

  const valid = errors.length === 0;
  return {
    rowIndex,
    valid,
    errors,
    data: valid ? { subjectSlug, topicTitle, lessonContent, duration } : undefined,
    raw: cells,
  };
}

export async function insertLessons(rows: RowValidation[]): Promise<string[]> {
  const insertedIds: string[] = [];
  const subjectCache = new Map<string, string>();
  const topicCache = new Map<string, string>();

  for (const row of rows) {
    if (!row.valid || !row.data) continue;
    const d = row.data;

    // Get or cache subject
    let subjectId = subjectCache.get(d.subjectSlug);
    if (!subjectId) {
      const subject = await db.subject.findUnique({ where: { slug: d.subjectSlug } });
      if (!subject) {
        row.valid = false;
        row.errors.push(`درس با شناسه "${d.subjectSlug}" یافت نشد`);
        continue;
      }
      subjectId = subject.id;
      subjectCache.set(d.subjectSlug, subjectId);
    }

    // Get or create topic
    const topicKey = `${subjectId}|${d.topicTitle}`;
    let topicId = topicCache.get(topicKey);
    if (!topicId) {
      let topic = await db.topic.findFirst({ where: { subjectId, title: d.topicTitle } });
      if (!topic) {
        const order = await db.topic.count({ where: { subjectId } });
        topic = await db.topic.create({
          data: { subjectId, title: d.topicTitle, description: '', order },
        });
      }
      topicId = topic.id;
      topicCache.set(topicKey, topicId);
    }

    // Check if lesson already exists for this topic
    const existingLesson = await db.lesson.findUnique({ where: { topicId } });
    if (existingLesson) {
      // Update existing lesson content
      await db.lesson.update({
        where: { id: existingLesson.id },
        data: { content: d.lessonContent, duration: d.duration },
      });
      insertedIds.push(existingLesson.id);
    } else {
      // Create new lesson
      const lesson = await db.lesson.create({
        data: { topicId, content: d.lessonContent, duration: d.duration },
      });
      insertedIds.push(lesson.id);
    }
  }
  return insertedIds;
}

// ===== Generic import flow =====
// Takes parsed rows (with header), validates them, optionally inserts, returns result
export interface ImportConfig {
  type: 'question' | 'legal' | 'flashcard' | 'lesson';
  columns: string[];
  validate: (rowIndex: number, cells: string[], headerMap: Record<string, number>) => RowValidation;
  insert: (rows: RowValidation[], ...args: any[]) => Promise<string[]>;
}

export const IMPORT_CONFIGS: Record<string, ImportConfig> = {
  question: {
    type: 'question',
    columns: QUESTION_COLUMNS,
    validate: validateQuestionRow,
    insert: insertQuestions,
  },
  legal: {
    type: 'legal',
    columns: LEGAL_COLUMNS,
    validate: validateLegalRow,
    insert: insertLegalDocs,
  },
  flashcard: {
    type: 'flashcard',
    columns: FLASHCARD_COLUMNS,
    validate: validateFlashcardRow,
    insert: insertFlashcards,
  },
  lesson: {
    type: 'lesson',
    columns: LESSON_COLUMNS,
    validate: validateLessonRow,
    insert: insertLessons,
  },
};

// Build header map from a parsed header row
export function buildHeaderMap(headerRow: string[], expectedColumns: string[]): Record<string, number> {
  const map: Record<string, number> = {};
  for (let i = 0; i < headerRow.length; i++) {
    const header = headerRow[i].trim().toLowerCase();
    // Try exact match
    for (const col of expectedColumns) {
      if (header === col.toLowerCase()) {
        map[col] = i;
        break;
      }
    }
  }
  return map;
}

// Parse uploaded file (CSV or XLSX)
export async function parseUploadedFile(file: File): Promise<{ rows: string[][]; fileType: string; error?: string }> {
  const filename = file.name.toLowerCase();
  if (filename.endsWith('.csv')) {
    const text = await file.text();
    const rows = parseCSV(text);
    return { rows, fileType: 'csv' };
  } else if (filename.endsWith('.xlsx') || filename.endsWith('.xls')) {
    // For XLSX, we'd need a library. For now, return error suggesting CSV.
    // In a real deployment, we'd install 'xlsx' or 'exceljs'.
    return { rows: [], fileType: 'xlsx', error: 'فرمت XLSX پشتیبانی نمی‌شود. لطفاً فایل CSV (با Excel قابل باز کردن) آپلود کنید.' };
  } else {
    return { rows: [], fileType: 'unknown', error: 'فرمت فایل پشتیبانی نمی‌شود. فقط CSV.' };
  }
}

// Validate all rows and return result (without inserting)
export function validateAllRows(
  rows: string[][],
  config: ImportConfig,
): { headerMap: Record<string, number>; validations: RowValidation[]; missingColumns: string[] } {
  if (rows.length === 0) {
    return { headerMap: {}, validations: [], missingColumns: config.columns };
  }

  const headerRow = rows[0].map(h => h.trim());
  const headerMap = buildHeaderMap(headerRow, config.columns);

  // Check for missing required columns
  const missingColumns = config.columns.filter(col => headerMap[col] === undefined);

  const dataRows = rows.slice(1);
  const validations: RowValidation[] = dataRows.map((cells, idx) => {
    if (missingColumns.length > 0) {
      return {
        rowIndex: idx + 1,
        valid: false,
        errors: [`ستون‌های ناقص: ${missingColumns.join(', ')}`],
        raw: cells,
      };
    }
    return config.validate(idx + 1, cells, headerMap);
  });

  return { headerMap, validations, missingColumns };
}

// Perform actual insert (only valid rows)
export async function performInsert(
  config: ImportConfig,
  validations: RowValidation[],
  ...insertArgs: any[]
): Promise<{ insertedIds: string[]; updatedValidations: RowValidation[] }> {
  const validRows = validations.filter(v => v.valid);
  const insertedIds = await config.insert(validRows, ...insertArgs);
  // Update validations (some may have been invalidated during insert due to FK checks)
  const updatedValidations = validations.map(v => {
    if (v.valid && !insertedIds.includes(v.data?.id)) {
      // Check if this row's data was supposed to be inserted but wasn't
      // (insert functions set row.valid = false and add errors when FK fails)
    }
    return v;
  });
  return { insertedIds, updatedValidations: validations };
}

// Record import in history
export async function recordImportHistory(
  adminId: string,
  adminName: string,
  dataType: string,
  filename: string,
  fileType: string,
  result: { totalRows: number; successCount: number; errorCount: number; importedIds: string[]; errors: Array<{ row: number; reason: string }> },
) {
  const status = result.errorCount === 0 ? 'completed' : result.successCount === 0 ? 'failed' : 'partial';
  const history = await db.importHistory.create({
    data: {
      adminId,
      adminName,
      dataType,
      filename,
      fileType,
      totalRows: result.totalRows,
      successCount: result.successCount,
      errorCount: result.errorCount,
      errors: JSON.stringify(result.errors),
      importedIds: JSON.stringify(result.importedIds),
      status,
    },
  });
  await logAdminAction(adminId, adminName, 'import', dataType, history.id, {
    filename, successCount: result.successCount, errorCount: result.errorCount,
  });
  return history;
}
