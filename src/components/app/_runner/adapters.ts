/**
 * دو آداپتر — گام ۱.۵ب
 *
 * هر کدام یک شکل داده را به RunnerQuestion تبدیل می‌کند.
 * این تابع‌ها «نقطهٔ تصمیم» هستند: اگر نوع دادهٔ خام عوض شد،
 * فقط همین‌جا اصلاح می‌شود، نه در UI مشترک.
 */

import type { RunnerQuestion, RunnerKind } from './types';

/* ═══════════════════ ۱) درس‌نامه (checkpoint-block) ═══════════════════ */

/**
 * تایپ خام نقطهٔ کنترلی — عیناً از checkpoint-block.tsx (خط ۲۱).
 * نکتهٔ مهم: نام‌ها با تمرین فرق دارند:
 *   درس‌نامه: options / answerIndex / analysis / prompt
 *   تمرین:    choices / correctChoice / explanation / stem
 * این لایه همان تفاوت را می‌پوشاند.
 */
export type CpQuestionRaw =
  | { type: 'mcq'; stem: string; options: string[]; answerIndex: number; analysis: string; source?: string | null }
  | { type: 'tf'; stem: string; answer: boolean; analysis: string }
  | { type: 'fill'; prompt?: string; sentence: string; options: string[]; answerIndex: number; analysis: string }
  | { type: 'categorize'; prompt: string; buckets: { name: string; cards: string[] }[]; analysis: string }
  | { type: 'match'; prompt: string; pairs: { left: string; right: string }[]; analysis: string };

export function checkpointToRunner(
  raw: CpQuestionRaw,
  index: number,
  idPrefix = 'cp',
): RunnerQuestion {
  const base = { id: `${idPrefix}-${index}`, index: index + 1 };

  switch (raw.type) {
    case 'mcq':
      return {
        ...base,
        stem: raw.stem,
        choices: raw.options,
        correctChoice: raw.answerIndex + 1,   // ۰-based → ۱-based
        explanation: raw.analysis,
        legalRef: raw.source ?? undefined,
        payload: { kind: 'mcq' as RunnerKind },
      };

    case 'tf':
      /* نکتهٔ بازبینی: در درس‌نامه گزاره در خودِ stem است و فیلد claim
         وجود ندارد (نگاه کن به CpQuestion در checkpoint-block).
         Cubic این را با تمرین قاطی کرده بود. پس اینجا تغییری لازم نیست. */
      return {
        ...base,
        stem: raw.stem,
        choices: ['درست', 'غلط'],
        correctChoice: raw.answer ? 1 : 2,
        explanation: raw.analysis,
        payload: { kind: 'tf' as RunnerKind },
      };

    case 'fill':
      return {
        ...base,
        stem: raw.sentence || raw.prompt || '',
        choices: raw.options,
        correctChoice: raw.answerIndex + 1,
        explanation: raw.analysis,
        payload: { kind: 'fill' as RunnerKind, sentence: raw.sentence },
      };

    case 'categorize':
      return {
        ...base,
        stem: raw.prompt,
        choices: [],
        explanation: raw.analysis,
        payload: { kind: 'categorize' as RunnerKind, buckets: raw.buckets },
      };

    case 'match':
      return {
        ...base,
        stem: raw.prompt,
        choices: [],
        explanation: raw.analysis,
        payload: { kind: 'match' as RunnerKind, pairs: raw.pairs },
      };
  }
}

/* ═══════════════════ ۲) تمرین/آزمون (practice-player) ═══════════════════ */

/**
 * شکل خام سؤال در تمرین.
 * منبع: practice-player.tsx — از /api/practice/*
 */
export interface PracticeQuestionRaw {
  id: string;
  stem: string;
  choices: string[];
  correctChoice?: number;     // در آزمون undefined تا submit
  explanation?: string;
  legalRef?: string;
  format?: string;            // 'truefalse' | 'blank' | ...
  /* نوع ۲۰۲۶-۱۲-۲۰: API/store واقعاً null می‌فرستند (خالی = این حالت نیست)،
     پس امضا نباید فقط string باشد. رفتار عوض نمی‌شود: پایین‌تر با
     `modeText || raw.stem` به stem برمی‌گردد. */
  claim?: string | null;
  sentence?: string | null;
  year?: string | null;
  difficulty?: string;
  /* index signature حذف شد: هیچ‌جا از دسترسی داینامیک استفاده نمی‌شود و
     تنها اثرش این بود که PracticeQuestion به این تایپ قابل‌انتساب نباشد. */
  topic?: { title: string; subject: { title: string; color?: string; slug?: string; icon?: string } };
}

export function practiceToRunner(
  raw: PracticeQuestionRaw,
  index: number,
): RunnerQuestion {
  /* ═══ باگ ۲۰ (نسخهٔ درست) — متن درست/غلط و جا خالی گم می‌شد ═══
     API تمرین برای حالت درست/غلط، متنِ حکمی را در claim می‌فرستد و
     stem سؤال اصلی می‌ماند. برای جا خالی، جملهٔ دارای جای خالی در
     sentence است. این تابع claim و sentence را داخل payload می‌گذاشت
     ولی هیچ‌کس آن‌ها را نمی‌خواند — ExamFrame فقط stem را چاپ می‌کرد.
     نتیجه: دانش‌آموز جمله‌ای را که باید قضاوت کند نمی‌دید و فقط
     دو دکمهٔ «درست / غلط» داشت.
     حالا مثل آداپتر درس‌نامه عمل می‌کنیم: متن مخصوص حالت را در stem
     می‌گذاریم و متن اصلی سؤال را در stemContext نگه می‌داریم. */
  const isTf = raw.format === 'truefalse';
  const isBlank = raw.format === 'blank';
  const modeText = isTf ? raw.claim : isBlank ? raw.sentence : undefined;

  return {
    id: raw.id,
    index: index + 1,
    stem: modeText || raw.stem,
    stemContext: modeText && raw.stem !== modeText ? raw.stem : undefined,
    choices: raw.choices ?? [],
    correctChoice: raw.correctChoice,
    explanation: raw.explanation,
    legalRef: raw.legalRef,
    payload: {
      kind: 'mcq' as RunnerKind,
      format: raw.format,
      claim: raw.claim,
      sentence: raw.sentence,
    },
    year: raw.year,
    difficulty: raw.difficulty,
    subject: raw.topic?.subject
      ? {
          title: raw.topic.subject.title,
          color: raw.topic.subject.color,
          slug: raw.topic.subject.slug,
          icon: raw.topic.subject.icon,
        }
      : undefined,
  };
}

/* ═══════════════════ آزمون — گام ۱.۵ج ═══════════════════
 *
 * تفاوت بنیادی با تمرین و درس‌نامه:
 *   - آزمون correctChoice ندارد (امنیت: /api/exam/create آن را نمی‌فرستد)
 *   - پس revealCorrect باید false باشد
 *   - قالب نمایش همیشه mcq است
 *
 * قاعدهٔ مالک (۲۰۲۶-۱۲-۰۹): ظاهر باید همان قالب مشترک باشد،
 * ولی رنگ سبز/قرمز نباید تا پایان آزمون دیده شود.
 */

export interface ExamQuestionRaw {
  id: string;
  index: number;
  stem: string;
  /** در آزمون همیشه آرایه است، ولی برای امنیت نوع اختیاری می‌گذاریم */
  choices?: string[];
  /** در آزمون undefined است — فقط بعد از submit می‌آید */
  correctChoice?: number;
  explanation?: string;
  legalRef?: string | null;
  difficulty?: string;
  year?: string | null;
  /** در ExamQuestion، subject یک رشته است (نام درس) */
  subject?: string | { title: string; color?: string; slug?: string; icon?: string } | null;
}

export function examToRunner(
  raw: ExamQuestionRaw,
  index: number,
): RunnerQuestion {
  return {
    id: raw.id,
    index: index + 1,
    stem: raw.stem,
    choices: raw.choices ?? [],
    /* عمداً undefined در آزمون — رنگ‌بندی فقط بعد از تحویل */
    correctChoice: raw.correctChoice,
    explanation: raw.explanation,
    legalRef: raw.legalRef ?? undefined,
    payload: { kind: 'mcq' as RunnerKind },
    year: raw.year,
    difficulty: raw.difficulty,
    /* در ExamQuestion، subject یک رشتهٔ ساده است (نام درس) — نه آبجکت */
    subject:
      typeof raw.subject === 'string'
        ? { title: raw.subject }
        : raw.subject
          ? {
              title: raw.subject.title,
              color: raw.subject.color,
              slug: raw.subject.slug,
              icon: raw.subject.icon,
            }
          : undefined,
  };
}

/* ═══════════════════ کمکی ═══════════════════ */

/** آیا این سؤال در UI مشترک قابل نمایش است؟ */
export function isRenderable(q: RunnerQuestion): boolean {
  const kind = (q.payload as { kind?: RunnerKind } | undefined)?.kind;
  if (kind === 'categorize' || kind === 'match') return true; // زیرکامپوننت دارد
  return q.choices.length > 0 || kind === 'fill';
}
