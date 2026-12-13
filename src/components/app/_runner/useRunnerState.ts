'use client';

/**
 * حالت مشترک یک جریان سؤال — گام ۱.۵ب
 *
 * هر دو کامپوننت (درس‌نامه و تمرین) قبلاً state خودشان را داشتند.
 * این hook همان حالت را یکسان می‌کند تا منطق «انتخاب → پاسخ → بعدی» یک بار نوشته شود.
 */

import { useCallback, useMemo, useState } from 'react';
import type { RunnerQuestion } from './types';

export interface RunnerState {
  index: number;
  /** پاسخ‌ها: کلید = index، مقدار = شمارهٔ گزینه (۱-based) */
  answers: Record<number, number>;
  /** آیا برای سؤال فعلی پاسخ داده شده؟ */
  answered: boolean;
  /** انتخاب فعلی برای سؤال فعلی */
  picked: number | null;
  /** شمارهٔ گزینهٔ انتخاب‌شده برای هر سؤال — برای برگشت */
  answerFor: (i: number) => number | null;
  pick: (oneBased: number) => void;
  next: () => void;
  prev: () => void;
  goTo: (i: number) => void;
  canPrev: boolean;
  canNext: boolean;
  isLast: boolean;
  total: number;
  /** چند سؤال بی‌پاسخ مانده */
  unansweredCount: number;
  reset: () => void;
}

export function useRunnerState(questions: RunnerQuestion[]): RunnerState {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const total = questions.length;

  const picked = answers[index] ?? null;
  const answered = picked !== null;

  const pick = useCallback((oneBased: number) => {
    setAnswers((prev) => (prev[index] !== undefined ? prev : { ...prev, [index]: oneBased }));
  }, [index]);

  const next = useCallback(() => {
    setIndex((i) => Math.min(i + 1, total - 1));
  }, [total]);

  const prev = useCallback(() => {
    setIndex((i) => Math.max(i - 1, 0));
  }, []);

  const goTo = useCallback((i: number) => {
    setIndex(Math.max(0, Math.min(i, total - 1)));
  }, [total]);

  const reset = useCallback(() => {
    setIndex(0);
    setAnswers({});
  }, []);

  const answerFor = useCallback((i: number) => answers[i] ?? null, [answers]);

  const unansweredCount = useMemo(
    () => questions.filter((_, i) => answers[i] === undefined).length,
    [questions, answers],
  );

  return {
    index,
    answers,
    answered,
    picked,
    answerFor,
    pick,
    next,
    prev,
    goTo,
    canPrev: index > 0,
    canNext: answered,
    isLast: index === total - 1,
    total,
    unansweredCount,
    reset,
  };
}
