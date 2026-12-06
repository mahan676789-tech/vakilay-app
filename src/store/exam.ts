'use client';

import { create } from 'zustand';

export interface ExamQuestion {
  id: string;
  index: number;
  stem: string;
  choices: string[];
  correctChoice: number; // hidden until submit
  explanation: string;
  difficulty: string;
  year?: string | null;
  subject?: { title: string; color: string; slug: string; icon: string };
}

type AnswerStatus = 'unanswered' | 'answered' | 'flagged';

interface ExamState {
  attemptId: string | null;
  mode: string;
  title: string;
  questions: ExamQuestion[];
  currentIndex: number;
  answers: Record<string, number | null>;
  flagged: Set<string>;
  startTime: number;
  durationMin: number;
  negativeScoreRatio: number;
  correctScore: number;
  isActive: boolean;
  result: any | null;

  startExam: (data: any) => void;
  setAnswer: (questionId: string, choice: number) => void;
  toggleFlag: (questionId: string) => void;
  goToQuestion: (index: number) => void;
  next: () => void;
  prev: () => void;
  getAnswerStatus: (questionId: string) => AnswerStatus;
  getAnsweredCount: () => number;
  getFlaggedCount: () => number;
  finishExam: (result: any) => void;
  reset: () => void;
}

export const useExamStore = create<ExamState>((set, get) => ({
  attemptId: null,
  mode: '',
  title: '',
  questions: [],
  currentIndex: 0,
  answers: {},
  flagged: new Set(),
  startTime: 0,
  durationMin: 0,
  negativeScoreRatio: 3,
  correctScore: 1,
  isActive: false,
  result: null,

  startExam: (data) => set({
    attemptId: data.attemptId,
    mode: data.mode,
    title: data.title,
    questions: data.questions.map((q: any, idx: number) => ({
      ...q,
      index: idx + 1,
      correctChoice: q.correctChoice ?? 0,
    })),
    currentIndex: 0,
    answers: {},
    flagged: new Set(),
    startTime: Date.now(),
    durationMin: data.durationMin,
    negativeScoreRatio: data.negativeScoreRatio || 3,
    correctScore: data.correctScore || 1,
    isActive: true,
    result: null,
  }),

  setAnswer: (questionId, choice) =>
    set((state) => ({ answers: { ...state.answers, [questionId]: choice } })),

  toggleFlag: (questionId) =>
    set((state) => {
      const next = new Set(state.flagged);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return { flagged: next };
    }),

  goToQuestion: (index) => set({ currentIndex: Math.max(0, Math.min(index, get().questions.length - 1)) }),
  next: () => set((state) => ({ currentIndex: Math.min(state.currentIndex + 1, state.questions.length - 1) })),
  prev: () => set((state) => ({ currentIndex: Math.max(state.currentIndex - 1, 0) })),

  getAnswerStatus: (questionId) => {
    const state = get();
    if (state.flagged.has(questionId)) return 'flagged';
    if (state.answers[questionId] !== undefined && state.answers[questionId] !== null) return 'answered';
    return 'unanswered';
  },

  getAnsweredCount: () => {
    const answers = get().answers;
    return Object.values(answers).filter(v => v !== null && v !== undefined).length;
  },

  getFlaggedCount: () => get().flagged.size,

  finishExam: (result) => set({ result, isActive: false }),
  reset: () => set({
    attemptId: null, mode: '', title: '', questions: [], currentIndex: 0,
    answers: {}, flagged: new Set(), startTime: 0, durationMin: 0,
    isActive: false, result: null,
  }),
}));
