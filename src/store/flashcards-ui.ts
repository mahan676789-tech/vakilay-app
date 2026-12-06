'use client';

import { create } from 'zustand';

// UI state so entry points (dashboard «فلش‌کارت‌های من», global search, practice view)
// can land the FlashcardsView directly on the «کارت‌های من» tab — or with a subject filter.
type FlashcardTab = 'review' | 'dashboard' | 'mine';

interface SubjectFilter {
  id: string;
  title: string;
}

interface FlashcardsUiState {
  initialTab: FlashcardTab | null;
  subjectFilter: SubjectFilter | null;
  setInitialTab: (t: FlashcardTab) => void;
  setSubjectFilter: (f: SubjectFilter | null) => void;
  consumeInitialTab: () => FlashcardTab | null;
}

export const useFlashcardsUi = create<FlashcardsUiState>((set, get) => ({
  initialTab: null,
  subjectFilter: null,
  setInitialTab: (t) => set({ initialTab: t }),
  setSubjectFilter: (f) => set({ subjectFilter: f }),
  consumeInitialTab: () => {
    const t = get().initialTab;
    if (t) set({ initialTab: null });
    return t;
  },
}));
