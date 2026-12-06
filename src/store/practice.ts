'use client';

import { create } from 'zustand';

export interface PracticeQuestion {
  id: string;
  stem: string;
  choices: string[];
  correctChoice: number;
  explanation: string;
  hint?: string | null;
  difficulty: string;
  year?: string | null;
  tags?: string | null;
  topic?: {
    id: string;
    title: string;
    subject: { id: string; title: string; slug: string; color: string; icon: string };
  };
  /** فرمت نمایش — چهارگزینه‌ای استاندارد / درست‌وغلط / جا خالی */
  format?: 'mcq' | 'truefalse' | 'blank';
  /** گزاره برای حالت درست‌وغلط */
  claim?: string | null;
  /** جمله با «......» برای حالت جا خالی */
  sentence?: string | null;
  /** شناسه سوال واقعی برای حالت‌های مشتق‌شده */
  realQuestionId?: string;
}

export type PracticeMode = 'subject' | 'random' | 'mistakes' | 'unlimited' | 'chapter' | 'truefalse' | 'blank' | 'flashcard-session';

interface PracticeState {
  questions: PracticeQuestion[];
  currentIndex: number;
  answers: Record<string, { choice: number; isCorrect: boolean; timeMs: number }>;
  bookmarks: Set<string>;
  startTime: number;
  mode: PracticeMode;
  modeLabel: string;
  isActive: boolean;
  sessionResult: {
    total: number;
    correct: number;
    totalTimeMs: number;
    xp: number;
  } | null;

  startSession: (questions: PracticeQuestion[], mode: PracticeMode, label: string) => void;
  answerQuestion: (questionId: string, choice: number, correctChoice: number) => void;
  toggleBookmark: (questionId: string) => void;
  nextQuestion: () => void;
  prevQuestion: () => void;
  finishSession: () => void;
  reset: () => void;
}

export const usePracticeStore = create<PracticeState>((set, get) => ({
  questions: [],
  currentIndex: 0,
  answers: {},
  bookmarks: new Set(),
  startTime: 0,
  mode: 'subject',
  modeLabel: '',
  isActive: false,
  sessionResult: null,

  startSession: (questions, mode, label) =>
    set({
      questions,
      currentIndex: 0,
      answers: {},
      bookmarks: new Set(),
      startTime: Date.now(),
      mode,
      modeLabel: label,
      isActive: true,
      sessionResult: null,
    }),

  answerQuestion: (questionId, choice, correctChoice) => {
    const isCorrect = choice === correctChoice;
    const timeMs = Date.now() - get().startTime;
    set((state) => ({
      answers: {
        ...state.answers,
        [questionId]: { choice, isCorrect, timeMs },
      },
    }));

    // سوالات مشتق‌شده (درست‌وغلط / جا خالی) شناسه ترکیبی دارند — پاسخ به سوال واقعی ثبت می‌شود
    const realId = get().questions.find(q => q.id === questionId)?.realQuestionId || questionId;

    // Submit to API and handle gamification events
    fetch('/api/practice/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: realId,
        selectedChoice: choice,
        correctChoice,
        timeSpentMs: timeMs,
      }),
    })
      .then(r => r.json())
      .then(result => {
        // Emit gamification events for the UI
        if (typeof window !== 'undefined') {
          // Trigger HUD refresh
          window.dispatchEvent(new CustomEvent('vakilo:refresh-hud'));

          // Emit XP gained event
          if (result.xpEarned > 0) {
            window.dispatchEvent(new CustomEvent('vakilo:gamification', {
              detail: { type: 'xp_gained', data: { xpEarned: result.xpEarned, coinsEarned: result.coinsEarned } },
            }));
          }

          // Emit level-up event
          if (result.leveledUp && result.levelUps?.length > 0) {
            window.dispatchEvent(new CustomEvent('vakilo:gamification', {
              detail: { type: 'level_up', data: { levelUps: result.levelUps } },
            }));
          }

          // v21: رویدادهای قلب حذف شدند — سیستم قلب برداشته شد

          // Emit achievements unlocked
          if (result.achievementsUnlocked?.length > 0) {
            window.dispatchEvent(new CustomEvent('vakilo:gamification', {
              detail: { type: 'achievement_unlocked', data: { achievements: result.achievementsUnlocked } },
            }));
          }
        }
      })
      .catch(() => {});
  },

  toggleBookmark: (questionId) => {
    set((state) => {
      const next = new Set(state.bookmarks);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return { bookmarks: next };
    });
  },

  nextQuestion: () =>
    set((state) => ({
      currentIndex: Math.min(state.currentIndex + 1, state.questions.length - 1),
      startTime: Date.now(),
    })),

  prevQuestion: () =>
    set((state) => ({
      currentIndex: Math.max(state.currentIndex - 1, 0),
      startTime: Date.now(),
    })),

  finishSession: () => {
    const state = get();
    const answered = Object.values(state.answers);
    const correct = answered.filter(a => a.isCorrect).length;
    const totalTimeMs = answered.reduce((sum, a) => sum + a.timeMs, 0);
    const xp = correct * 10 + (correct === state.questions.length ? 20 : 0);

    set({
      sessionResult: {
        total: state.questions.length,
        correct,
        totalTimeMs,
        xp,
      },
      isActive: false,
    });
  },

  reset: () =>
    set({
      questions: [],
      currentIndex: 0,
      answers: {},
      bookmarks: new Set(),
      startTime: 0,
      isActive: false,
      sessionResult: null,
    }),
}));
