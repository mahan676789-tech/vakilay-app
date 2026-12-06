// ===== Quick Import Parser =====
// Parses free-form Persian text into structured records for questions, flashcards, and legal articles.
// Tolerant to: extra spaces, half-spaces (نیم‌فاصله), variations in labels, missing separators.
// Reuses the same validation + insert logic from import-service.ts

import {
  IMPORT_CONFIGS,
  validateQuestionRow,
  validateLegalRow,
  validateFlashcardRow,
  insertQuestions,
  insertLegalDocs,
  insertFlashcards,
  type RowValidation,
} from '@/lib/import-service';

// ===== Types =====
export type QuickImportType = 'question' | 'flashcard' | 'legal';

export interface ParsedQuestion {
  subject_slug: string;
  topic_title: string;
  stem: string;
  choice1: string;
  choice2: string;
  choice3: string;
  choice4: string;
  correct_choice: number;
  explanation: string;
  hint: string;
  difficulty: string;
  year: string;
  tags: string;
  legalDocRef: string | null; // optional: "قانون مدنی ۲۲۰" or "ماده ۲۲۰ قانون مدنی"
}

export interface ParsedFlashcard {
  subject_slug: string;
  front: string;
  back: string;
}

export interface ParsedLegal {
  law_slug: string;
  law_title: string;
  article_number: string;
  title: string;
  content: string;
  category: string;
  tags: string;
}

// ===== Normalize helpers =====
// Convert Persian/Arabic digits to English
function normalizeDigits(s: string): string {
  return s
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

// Normalize choice label: "الف", "الف)", "(الف)", "الف)", "1", "۱)", "1)", "a", "A", "a)" → "1"
function normalizeChoiceLabel(s: string): number | null {
  const trimmed = s.trim().replace(/[()）/]/g, '');
  // Persian letter choices: الف=1, ب=2, ج=3, د=4
  const letterMap: Record<string, number> = {
    'الف': 1, 'ا': 1,
    'ب': 2,
    'ج': 3, 'جیم': 3,
    'د': 4, 'دال': 4,
    // English letters
    'a': 1, 'A': 1,
    'b': 2, 'B': 2,
    'c': 3, 'C': 3,
    'd': 4, 'D': 4,
  };
  if (letterMap[trimmed]) return letterMap[trimmed];

  // Numeric
  const normalized = normalizeDigits(trimmed);
  const num = parseInt(normalized, 10);
  if (!isNaN(num) && num >= 1 && num <= 4) return num;

  return null;
}

// Normalize a label: strip spaces, half-spaces, trailing colon
function normalizeLabel(s: string): string {
  return s
    .replace(/\u200c/g, '') // remove ZWNJ (نیم‌فاصله)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/:$/, '')
    .replace(/^:/, '')
    .trim();
}

// Known label aliases for each field
const QUESTION_LABELS = {
  stem: ['سوال', 'متن سوال', 'پرسش', 'question', 'q'],
  choice: ['گزینه', 'انتخاب', 'choice'],
  answer: ['پاسخ', 'پاسخ درست', 'گزینه درست', 'جواب', 'answer', 'correct'],
  explanation: ['تحلیل', 'تشریح', 'توضیح', 'راهنمایی', 'explanation'],
  hint: ['راهنما', 'نکته', 'hint'],
  difficulty: ['سطح', 'دشواری', 'سختی', 'difficulty'],
  year: ['سال', 'آزمون', 'year'],
  subject: ['درس', 'موضوع', 'subject'],
  topic: ['مبحث', 'topic'],
  tags: ['برچسب', 'تگ', 'tags'],
  legal: ['ماده', 'قانون', 'legal'],
};

const FLASHCARD_LABELS = {
  front: ['رو', 'جلو', 'روی', 'سوال', 'front'],
  back: ['پشت', 'پشت کارت', 'جواب', 'پاسخ', 'back'],
  subject: ['درس', 'موضوع', 'subject'],
};

const LEGAL_LABELS = {
  law: ['قانون', 'law'],
  article: ['ماده', 'article'],
  title: ['عنوان', 'title'],
  content: ['متن', 'محتوا', 'content'],
  category: ['دسته', 'category'],
  tags: ['برچسب', 'تگ', 'tags'],
};

// Detect which field a label refers to
function detectField(label: string, type: QuickImportType): string | null {
  const normalized = normalizeLabel(label);
  const labelSets = type === 'question' ? QUESTION_LABELS : type === 'flashcard' ? FLASHCARD_LABELS : LEGAL_LABELS;
  for (const [field, aliases] of Object.entries(labelSets)) {
    for (const alias of aliases) {
      if (normalized === alias || normalized.includes(alias)) {
        return field;
      }
    }
  }
  return null;
}

// ===== Question Parser =====
// Format example:
// سوال: متن سوال
// الف) گزینه اول
// ب) گزینه دوم
// ج) گزینه سوم
// د) گزینه چهارم
// پاسخ: ب
// تحلیل: توضیح پاسخ
// درس: حقوق مدنی
// سطح: متوسط
// ماده: قانون مدنی ۲۲۰ (اختیاری)
// ---
// سوال بعدی...

export function parseQuestionsText(text: string): ParsedQuestion[] {
  // Split by "---" separator (with tolerance for missing separator)
  // Each block starts with "سوال:" or "متن سوال:" or similar
  // If no separator, we detect block boundaries by "سوال:" appearing again

  const blocks = splitIntoBlocks(text, ['سوال', 'متن سوال', 'پرسش']);
  const results: ParsedQuestion[] = [];

  for (const block of blocks) {
    const parsed = parseQuestionBlock(block);
    if (parsed) results.push(parsed);
  }
  return results;
}

function splitIntoBlocks(text: string, blockStarters: string[]): string[] {
  // First try splitting by "---"
  let parts = text.split(/^---+\s*$/m);
  // If only 1 part, try to split by block starters
  if (parts.length <= 1) {
    // Find all positions where a block starter appears at the start of a line
    const lines = text.split('\n');
    const blocks: string[] = [];
    let current: string[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      const isStarter = blockStarters.some(s => {
        const normalized = normalizeLabel(trimmed);
        return normalized.startsWith(s) && (normalized.includes(':') || normalized.includes(' :'));
      });
      if (isStarter && current.length > 0) {
        blocks.push(current.join('\n'));
        current = [line];
      } else {
        current.push(line);
      }
    }
    if (current.length > 0) blocks.push(current.join('\n'));
    parts = blocks;
  }
  return parts.filter(p => p.trim());
}

function parseQuestionBlock(block: string): ParsedQuestion | null {
  const lines = block.split('\n').map(l => l.trim()).filter(l => l);
  const fields: Record<string, string> = {};
  const choices: Array<{ label: string; text: string }> = [];

  let currentField: string | null = null;
  let currentValue: string[] = [];

  for (const line of lines) {
    // Check if this is a choice line FIRST (before colon detection)
    // Match patterns like "الف) text", "1) text", "(الف) text", "الف- text", "a) text", "A) text"
    const choiceMatch = line.match(/^[\[\(]?(الف|ب|ج|د|ا|1|2|3|4|۱|۲|۳|۴|[a-dA-D])[\)\]\-‌\s]+(.+)$/);
    if (choiceMatch) {
      const num = normalizeChoiceLabel(choiceMatch[1]);
      if (num !== null && choiceMatch[2]) {
        choices.push({ label: String(num), text: choiceMatch[2].trim() });
        // Don't append to current field
        continue;
      }
    }

    // Check if this line starts with a known label
    const colonIdx = findColonPosition(line);
    if (colonIdx > 0) {
      const label = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();

      const field = detectField(label, 'question');
      if (field) {
        // Save previous field
        if (currentField) {
          fields[currentField] = currentValue.join(' ').trim();
        }
        currentField = field;
        currentValue = value ? [value] : [];
        continue;
      }
    }

    // If line doesn't start with a label and isn't a choice, append to current field
    if (currentField) {
      currentValue.push(line);
    }
  }
  // Save last field
  if (currentField) {
    fields[currentField] = currentValue.join(' ').trim();
  }

  // Build the ParsedQuestion
  // Map choices to choice1-4
  const choiceMap: Record<number, string> = {};
  for (const c of choices) {
    const num = parseInt(c.label, 10);
    if (num >= 1 && num <= 4) {
      choiceMap[num] = c.text;
    }
  }
  // If no labeled choices found, try to detect inline choices like "الف) ... ب) ..."
  if (choices.length === 0) {
    const inlineChoices = detectInlineChoices(block);
    for (const c of inlineChoices) {
      choiceMap[c.num] = c.text;
    }
  }

  // Get subject_slug from subject name
  const subjectName = fields.subject || '';
  const subjectSlug = slugify(subjectName);

  // Parse answer
  let correctChoice = 0;
  if (fields.answer) {
    correctChoice = normalizeChoiceLabel(fields.answer) || 0;
  }

  // Parse difficulty
  let difficulty = fields.difficulty || 'medium';
  difficulty = normalizeDifficulty(difficulty);

  // Parse legalDocRef
  let legalDocRef: string | null = null;
  if (fields.legal) {
    legalDocRef = fields.legal;
  }

  // Validate required fields
  if (!fields.stem) return null;
  if (!choiceMap[1] || !choiceMap[2] || !choiceMap[3] || !choiceMap[4]) return null;
  if (!correctChoice) return null;
  if (!fields.explanation) return null;

  return {
    subject_slug: subjectSlug,
    topic_title: subjectName || 'عمومی',
    stem: fields.stem,
    choice1: choiceMap[1],
    choice2: choiceMap[2],
    choice3: choiceMap[3],
    choice4: choiceMap[4],
    correct_choice: correctChoice,
    explanation: fields.explanation,
    hint: fields.hint || '',
    difficulty,
    year: fields.year || '',
    tags: fields.tags || '',
    legalDocRef,
  };
}

// We can't use await at top level in a sync function, so we'll use a sync slugify that returns a placeholder
// and resolve actual slug at insert time.
function slugify(name: string): string {
  if (!name) return '';
  // Try to map known Persian subject names to slugs
  const knownMap: Record<string, string> = {
    'حقوق مدنی': 'civil-law',
    'مدنی': 'civil-law',
    'حقوق تجارت': 'commercial-law',
    'تجارت': 'commercial-law',
    'حقوق کیفری': 'criminal-law',
    'کیفری': 'criminal-law',
    'آیین دادرسی مدنی': 'civil-procedure',
    'آیین دادرسی کیفری': 'criminal-procedure',
    'اصول فقه': 'usul-fiqh',
    'حقوق بین‌الملل خصوصی': 'private-international-law',
    'حقوق بین‌الملل': 'private-international-law',
  };
  const normalized = name.trim().replace(/\u200c/g, ' ');
  return knownMap[normalized] || knownMap[name.trim()] || name.trim().toLowerCase().replace(/\s+/g, '-');
}

function normalizeDifficulty(d: string): string {
  const normalized = d.trim().toLowerCase();
  if (normalized.includes('آسان') || normalized.includes('ساده') || normalized === 'easy') return 'easy';
  if (normalized.includes('دشوار') || normalized.includes('سخت') || normalized === 'hard') return 'hard';
  return 'medium';
}

// Find the position of the first colon (either : or ：) that's not inside a choice label
function findColonPosition(line: string): number {
  // Look for "label: value" pattern
  // The colon should be after a short label (less than 20 chars)
  const colonIdx = line.indexOf(':');
  if (colonIdx > 0 && colonIdx < 30) return colonIdx;
  const colonIdx2 = line.indexOf('：');
  if (colonIdx2 > 0 && colonIdx2 < 30) return colonIdx2;
  return -1;
}

// Detect inline choices in a single line: "الف) ... ب) ... ج) ... د) ..."
function detectInlineChoices(text: string): Array<{ num: number; text: string }> {
  const results: Array<{ num: number; text: string }> = [];
  // Match patterns like "الف) text" or "1- text" or "(الف) text"
  const regex = /[\[\(]?(الف|ب|ج|د|ا|1|2|3|4|۱|۲|۳|۴)[\)\]\-‌\s]+([^الفبجد۱۲۳۴1234\n\r\[\(]+)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const num = normalizeChoiceLabel(match[1]);
    if (num !== null) {
      results.push({ num, text: match[2].trim() });
    }
  }
  return results;
}

// ===== Flashcard Parser =====
// Format:
// رو: سوال/اصطلاح
// پشت: جواب/تعریف
// درس: حقوق مدنی (اختیاری)
// ---
// کارت بعدی...

export function parseFlashcardsText(text: string): ParsedFlashcard[] {
  const blocks = splitIntoBlocks(text, ['رو', 'جلو', 'روی', 'سوال']);
  const results: ParsedFlashcard[] = [];

  for (const block of blocks) {
    const parsed = parseFlashcardBlock(block);
    if (parsed) results.push(parsed);
  }
  return results;
}

function parseFlashcardBlock(block: string): ParsedFlashcard | null {
  const lines = block.split('\n').map(l => l.trim()).filter(l => l);
  const fields: Record<string, string> = {};
  let currentField: string | null = null;
  let currentValue: string[] = [];

  for (const line of lines) {
    const colonIdx = findColonPosition(line);
    if (colonIdx > 0) {
      const label = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();
      const field = detectField(label, 'flashcard');
      if (field) {
        if (currentField) {
          fields[currentField] = currentValue.join(' ').trim();
        }
        currentField = field;
        currentValue = value ? [value] : [];
        continue;
      }
    }
    if (currentField) {
      currentValue.push(line);
    }
  }
  if (currentField) {
    fields[currentField] = currentValue.join(' ').trim();
  }

  if (!fields.front || !fields.back) return null;

  return {
    subject_slug: fields.subject ? slugify(fields.subject) : '',
    front: fields.front,
    back: fields.back,
  };
}

// ===== Legal Document Parser =====
// Format:
// قانون: قانون مدنی
// ماده: 190
// عنوان: تعریف عقد (اختیاری)
// متن: عقد آن است که یکی طرف در مقابل دفع مالکیتی که به طرف دیگر می‌دهد، مالی از او اخذ کند.
// دسته: عقود (اختیاری)
// برچسب: عقد, تعریف (اختیاری)
// ---
// ماده بعدی...

export function parseLegalText(text: string): ParsedLegal[] {
  const blocks = splitIntoBlocks(text, ['قانون', 'ماده']);
  const results: ParsedLegal[] = [];

  for (const block of blocks) {
    const parsed = parseLegalBlock(block);
    if (parsed) results.push(parsed);
  }
  return results;
}

function parseLegalBlock(block: string): ParsedLegal | null {
  const lines = block.split('\n').map(l => l.trim()).filter(l => l);
  const fields: Record<string, string> = {};
  let currentField: string | null = null;
  let currentValue: string[] = [];

  for (const line of lines) {
    const colonIdx = findColonPosition(line);
    if (colonIdx > 0) {
      const label = line.slice(0, colonIdx).trim();
      const value = line.slice(colonIdx + 1).trim();
      const field = detectField(label, 'legal');
      if (field) {
        if (currentField) {
          fields[currentField] = currentValue.join(' ').trim();
        }
        currentField = field;
        currentValue = value ? [value] : [];
        continue;
      }
    }
    if (currentField) {
      currentValue.push(line);
    }
  }
  if (currentField) {
    fields[currentField] = currentValue.join(' ').trim();
  }

  if (!fields.law || !fields.article || !fields.content) return null;

  // Derive law_slug from law title
  const lawSlug = slugifyLaw(fields.law);

  return {
    law_slug: lawSlug,
    law_title: fields.law,
    article_number: normalizeDigits(fields.article).trim(),
    title: fields.title || '',
    content: fields.content,
    category: fields.category || '',
    tags: fields.tags || '',
  };
}

function slugifyLaw(lawTitle: string): string {
  const knownMap: Record<string, string> = {
    'قانون مدنی': 'civil-code',
    'قانون مجازات اسلامی': 'penal-code',
    'قانون تجارت': 'commercial-code',
    'آیین دادرسی مدنی': 'civil-procedure',
    'آیین دادرسی کیفری': 'criminal-procedure',
    'قانون اساسی': 'constitution',
  };
  const normalized = lawTitle.trim().replace(/\u200c/g, ' ');
  return knownMap[normalized] || knownMap[lawTitle.trim()] || lawTitle.trim().toLowerCase().replace(/\s+/g, '-');
}

// ===== Convert parsed records to validation rows (reusing import-service) =====
export function parsedQuestionsToValidations(parsed: ParsedQuestion[]): RowValidation[] {
  return parsed.map((q, idx) => {
    // Build cells array matching QUESTION_COLUMNS order
    const cells = [
      q.subject_slug, q.topic_title, q.stem,
      q.choice1, q.choice2, q.choice3, q.choice4,
      String(q.correct_choice), q.explanation, q.hint, q.difficulty, q.year, q.tags,
    ];
    // Build headerMap for QUESTION_COLUMNS
    const headerMap: Record<string, number> = {};
    ['subject_slug', 'topic_title', 'stem', 'choice1', 'choice2', 'choice3', 'choice4', 'correct_choice', 'explanation', 'hint', 'difficulty', 'year', 'tags'].forEach((col, i) => {
      headerMap[col] = i;
    });
    return validateQuestionRow(idx + 1, cells, headerMap);
  });
}

export function parsedFlashcardsToValidations(parsed: ParsedFlashcard[]): RowValidation[] {
  const headerMap: Record<string, number> = { subject_slug: 0, front: 1, back: 2 };
  return parsed.map((f, idx) => {
    const cells = [f.subject_slug, f.front, f.back];
    return validateFlashcardRow(idx + 1, cells, headerMap);
  });
}

export function parsedLegalToValidations(parsed: ParsedLegal[]): RowValidation[] {
  const headerMap: Record<string, number> = {
    law_slug: 0, law_title: 1, article_number: 2, title: 3, content: 4, category: 5, tags: 6,
  };
  return parsed.map((l, idx) => {
    const cells = [l.law_slug, l.law_title, l.article_number, l.title, l.content, l.category, l.tags];
    return validateLegalRow(idx + 1, cells, headerMap);
  });
}

// ===== Main parse entry point =====
export function parseQuickImport(text: string, type: QuickImportType): RowValidation[] {
  switch (type) {
    case 'question':
      return parsedQuestionsToValidations(parseQuestionsText(text));
    case 'flashcard':
      return parsedFlashcardsToValidations(parseFlashcardsText(text));
    case 'legal':
      return parsedLegalToValidations(parseLegalText(text));
  }
}

// ===== Default templates (for the textarea) =====
export const QUESTION_TEMPLATE = `سوال: متن سوال اینجا نوشته شود
الف) گزینه اول
ب) گزینه دوم
ج) گزینه سوم
د) گزینه چهارم
پاسخ: ب
تحلیل: توضیح پاسخ درست
درس: حقوق مدنی
سطح: متوسط
---
سوال: سوال دوم
الف) گزینه اول
ب) گزینه دوم
ج) گزینه سوم
د) گزینه چهارم
پاسخ: 1
تحلیل: توضیح پاسخ
درس: حقوق کیفری
سطح: آسان`;

export const FLASHCARD_TEMPLATE = `رو: اصطلاح یا سوال
پشت: تعریف یا جواب
درس: حقوق مدنی
---
رو: اصطلاح دوم
پشت: تعریف دوم
درس: حقوق مدنی`;

export const LEGAL_TEMPLATE = `قانون: قانون مدنی
ماده: 190
عنوان: تعریف عقد
متن: عقد آن است که یکی طرف در مقابل دفع مالکیتی که به طرف دیگر می‌دهد، مالی از او اخذ کند.
دسته: عقود
برچسب: عقد, تعریف
---
قانون: قانون مدنی
ماده: 191
عنوان: عقد لازم
متن: عقد بر دو قسم است: لازم و جایز. عقد لازم عقدی است که هیچ یک از طرفین نمی‌تواند آن را فسخ کند.
دسته: عقود`;

export function getTemplate(type: QuickImportType): string {
  switch (type) {
    case 'question': return QUESTION_TEMPLATE;
    case 'flashcard': return FLASHCARD_TEMPLATE;
    case 'legal': return LEGAL_TEMPLATE;
  }
}
