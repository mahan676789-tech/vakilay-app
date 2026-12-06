'use client';

import { create } from 'zustand';

export type View =
  | { name: 'dashboard' }
  | { name: 'subjects' }
  | { name: 'announcements' }
  | { name: 'subject'; slug: string }
  | { name: 'lesson'; topicId: string; focusMode?: boolean }
  | { name: 'quiz-result'; attemptId: string }
  | { name: 'achievements' }
  | { name: 'leaderboard' }
  | { name: 'league' }
  | { name: 'avatar-shop' }
  | { name: 'activities' }
  | { name: 'analytics' }
  | { name: 'exam-config' }
  | { name: 'bookmarks' }
  | { name: 'profile' }
  | { name: 'study-plan' }
  | { name: 'past-exams' }
  | { name: 'past-exam-trend' }
  | { name: 'review' }
  | { name: 'battle' }
  | { name: 'question-create' }
  | { name: 'question-bank' }
  | { name: 'my-questions' }
  | { name: 'legal-library' }
  | { name: 'builder' }
  | { name: 'time-analysis' }
  | { name: 'flashcards' }
  | { name: 'about' }
  | { name: 'user-lessons' }
  | { name: 'practice'; mode?: 'unlimited' | 'random' };

interface NavState {
  view: View;
  history: View[];
  setView: (view: View) => void;
  goBack: () => void;
}

// v31 — اسکرول به بالا: اگر Lenis فعال باشد (دسکتاپ) از گلیـد نرم خودش استفاده
// می‌کنیم، وگرنه fallback به native smooth (موبایل / reduced-motion).
type LenisLike = { scrollTo: (target: number, options?: Record<string, unknown>) => void };
function scrollToTop() {
  if (typeof window === 'undefined') return;
  const lenis = (window as Window & { __lenis?: LenisLike | null }).__lenis;
  if (lenis) lenis.scrollTo(0, { duration: 0.9, force: true }); // force: حتی وقتی Lenis stop است (اورلی باز) گلیـد کار کند
  else window.scrollTo({ top: 0, behavior: 'smooth' });
}

export const useNav = create<NavState>((set, get) => ({
  view: { name: 'dashboard' },
  history: [],
  setView: (view) => {
    const prev = get().view;
    set({ view, history: [...get().history, prev].slice(-20) });
    scrollToTop();
  },
  goBack: () => {
    const hist = [...get().history];
    const prev = hist.pop();
    if (prev) set({ view: prev, history: hist });
    else set({ view: { name: 'dashboard' }, history: hist });
    scrollToTop();
  },
}));

// Active quiz state
interface QuizState {
  attemptId: string | null;
  questions: QuizQuestion[];
  currentIndex: number;
  answers: Record<string, number | null>;
  bookmarks: Record<string, boolean>;
  startTime: number;
  timeLimitSec?: number;
  isExam: boolean;
  mode: string;
  setTitle?: string;
  hintsUsed: Record<string, boolean>;
  startQuiz: (data: {
    attemptId: string;
    questions: QuizQuestion[];
    mode?: string;
    title?: string;
    timeLimitSec?: number;
    isExam?: boolean;
  }) => void;
  setAnswer: (questionId: string, choice: number | null) => void;
  toggleBookmark: (questionId: string) => void;
  revealHint: (questionId: string) => void;
  setCurrentIndex: (idx: number) => void;
  reset: () => void;
}

export interface QuizQuestion {
  id: string;
  topicId: string;
  stem: string;
  choice1: string;
  choice2: string;
  choice3: string;
  choice4: string;
  difficulty: string;
  year?: string | null;
  hint?: string | null;
  subjectTitle?: string;
  subjectColor?: string;
}

export const useQuizStore = create<QuizState>((set) => ({
  attemptId: null,
  questions: [],
  currentIndex: 0,
  answers: {},
  bookmarks: {},
  startTime: 0,
  timeLimitSec: undefined,
  isExam: false,
  mode: 'topic',
  setTitle: undefined,
  hintsUsed: {},
  startQuiz: ({ attemptId, questions, mode = 'topic', title, timeLimitSec, isExam = false }) =>
    set({
      attemptId,
      questions,
      currentIndex: 0,
      answers: {},
      bookmarks: {},
      startTime: Date.now(),
      mode,
      setTitle: title,
      timeLimitSec,
      isExam,
      hintsUsed: {},
    }),
  setAnswer: (questionId, choice) =>
    set((state) => ({ answers: { ...state.answers, [questionId]: choice } })),
  toggleBookmark: (questionId) =>
    set((state) => ({ bookmarks: { ...state.bookmarks, [questionId]: !state.bookmarks[questionId] } })),
  revealHint: (questionId) =>
    set((state) => ({ hintsUsed: { ...state.hintsUsed, [questionId]: true } })),
  setCurrentIndex: (idx) => set({ currentIndex: idx }),
  reset: () =>
    set({
      attemptId: null,
      questions: [],
      currentIndex: 0,
      answers: {},
      bookmarks: {},
      startTime: 0,
      timeLimitSec: undefined,
      isExam: false,
      mode: 'topic',
      setTitle: undefined,
      hintsUsed: {},
    }),
}));
