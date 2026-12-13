/**
 * نقطهٔ ورود لایهٔ پذیرش — گام ۱.۵ب
 *
 * مصرف در کامپوننت‌ها:
 *
 *   import { AnswerRunner, CHECKPOINT_CSS_IMPORT } from '@/components/app/_runner';
 *   import { checkpointToRunner } from '@/components/app/_runner';
 *
 *   const q = checkpointToRunner(raw, i);
 *   <AnswerRunner question={q} options={{ revealCorrect: true, showPanel: true, showReport: true, mobilePanelFirst: true }} ... />
 */

export { AnswerRunner } from './AnswerRunner';
export { default } from './AnswerRunner';
export { QuestionTable } from './QuestionTable';

export {
  checkpointToRunner,
  practiceToRunner,
  isRenderable,
} from './adapters';

export type {
  CpQuestionRaw,
  PracticeQuestionRaw,
} from './adapters';

export type {
  RunnerQuestion,
  RunnerOptions,
  RunnerKind,
  RunnerSubject,
} from './types';

/** پیش‌فرض‌های تاییدشده — تصمیم مالک ۱.۵ح */
export const RUNNER_DEFAULTS = {
  revealCorrect: true,
  showPanel: true,
  showReport: true,
  mobilePanelFirst: true,
} as const;
