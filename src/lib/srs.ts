// SM-2 Spaced Repetition System - Vakilo
// Pure logic, no side effects, fully testable

export interface SRSState {
  easeFactor: number;   // default 2.5, min 1.3
  interval: number;     // in days, default 0
  repetitions: number;   // consecutive correct, default 0
  nextReviewAt: number;  // timestamp (ms)
  lastReviewAt: number | null;
}

export type Quality = 1 | 2 | 3 | 4;
// 1 = "یادم نبود سخت" (forgot, hard)
// 2 = "حدس زدم متوسط" (guessed, medium)
// 3 = "یادم بود آسان" (remembered, easy)

export const QUALITY_MAP: Record<number, number> = {
  1: 1,   // hard → SM-2 quality 1-2
  2: 3,   // medium → SM-2 quality 3
  3: 5,   // easy → SM-2 quality 5
};

export const DEFAULT_STATE: SRSState = {
  easeFactor: 2.5,
  interval: 0,
  repetitions: 0,
  nextReviewAt: Date.now(),
  lastReviewAt: null,
};

/**
 * Calculate next SRS state based on quality rating.
 * Implements the standard SM-2 algorithm.
 *
 * @param current - current SRS state
 * @param quality - 1 (hard/forgot), 2 (guessed), 3 (easy/remembered)
 * @returns new SRS state
 */
export function calculateNextReview(
  current: SRSState,
  quality: Quality,
): SRSState {
  // Map UI quality to SM-2 quality (0-5 scale)
  const q = QUALITY_MAP[quality];

  let { easeFactor, interval, repetitions } = current;

  if (q >= 3) {
    // Correct response
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  } else {
    // Incorrect response - reset
    repetitions = 0;
    interval = 1;
  }

  // Update ease factor with standard SM-2 formula
  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  const now = Date.now();
  const nextReviewAt = now + interval * 86400000;

  return {
    easeFactor,
    interval,
    repetitions,
    nextReviewAt,
    lastReviewAt: now,
  };
}

/**
 * Check if a card is due for review (nextReviewAt <= now)
 */
export function isDue(state: SRSState, now: number = Date.now()): boolean {
  return state.nextReviewAt <= now;
}

/**
 * Format interval for display
 */
export function formatInterval(days: number): string {
  if (days === 0) return 'امروز';
  if (days === 1) return 'فردا';
  if (days < 7) return `${days} روز بعد`;
  if (days < 30) return `${Math.round(days / 7)} هفته بعد`;
  if (days < 365) return `${Math.round(days / 30)} ماه بعد`;
  return `${Math.round(days / 365)} سال بعد`;
}

/**
 * Calculate retention rate from review history
 */
export function calculateRetentionRate(
  reviews: Array<{ isCorrect: boolean }>,
): number {
  if (reviews.length === 0) return 0;
  const correct = reviews.filter(r => r.isCorrect).length;
  return Math.round((correct / reviews.length) * 100);
}
