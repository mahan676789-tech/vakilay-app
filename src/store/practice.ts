'use client';

import { create } from 'zustand';
import { loadPracticeResumeFor, clearPracticeResume, sanitizeAnswers } from '@/lib/practice-resume';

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

interface PracticeAnswer {
  choice: number;
  isCorrect: boolean;
  timeMs: number;
}

interface PracticeState {
  questions: PracticeQuestion[];
  currentIndex: number;
  answers: Record<string, PracticeAnswer>;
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

  /* ═══════════════════════════════════════════════════════════════════
     ۲۰۲۶-۱۲-۱۰ — قابلیت «ادامهٔ تمرین»
     تصمیم مالک: «خودکار ادامه بده» · «تمرین تایمر ندارد» · «همان مبحث»

     چرا قلاب اینجاست؟ چون startSession نقطهٔ مشترک همهٔ راه‌های
     شروع تمرین است:
         practice-view.tsx        (۲ جا)
         analytics-dashboard.tsx  (۱ جا)
         bookmarks-view.tsx       (۱ جا)
     اگر در هر فایل جداگانه می‌گذاشتم، ۴ جا می‌شد و ۳ تای آن
     فراموش می‌شد. یک قلاب در نقطهٔ مشترک = همه پوشش داده می‌شوند.

     تطبیق: label — دقیقاً همان رشته‌ای که modeLabel می‌شود.
     مثال‌ها:
       «جا خالی مدنی»            ← همان مبحث
       «تمرین هدفمند: مدنی»      ← همان مبحث
       «تمرین تصادفی»            ← کل تمرین تصادفی
     اگر کاربر همان مبحث را باز کند → خودکار همان جلسه برمی‌گردد.
     ═══════════════════════════════════════════════════════════════════ */
  startSession: (questions, mode, label) => {
    /* ── آیا برای همین مبحث، جلسهٔ نیمه‌تمام هست؟ ── */
    let restored = null;
    try {
      restored = loadPracticeResumeFor(label);
    } catch {
      /* localStorage در حالت خصوصی — بی‌صدا نادیده بگیر */
      restored = null;
    }

    if (restored) {
      /* ═══ خودکار ادامه بده — بدون پرسیدن ═══
         سؤال‌ها از snapshot می‌آیند، نه از درخواست تازه.
         چرا؟ همان باگ بحرانی آزمون: اگر سؤال‌های تازه بیایند،
         پاسخ‌های ذخیره‌شده به سؤال‌های اشتباه می‌چسبند. */
      const snap = restored as {
        questions: PracticeQuestion[];
        answers: Record<string, PracticeAnswer>;
        bookmarks: string[];
        currentIndex: number;
        mode?: string;
      };

      const bookmarksSet = new Set<string>();
      for (const b of Array.isArray(snap.bookmarks) ? snap.bookmarks : []) {
        if (typeof b === 'string' && b) bookmarksSet.add(b);
      }

      const answersSafe = sanitizeAnswers(snap.answers);

      const snapQuestions = Array.isArray(snap.questions) && snap.questions.length > 0
        ? snap.questions
        : questions;

      const maxIndex = Math.max(0, snapQuestions.length - 1);
      const idx = Number.isFinite(snap.currentIndex)
        ? Math.max(0, Math.min(Math.round(snap.currentIndex), maxIndex))
        : 0;

      set({
        questions: snapQuestions,
        currentIndex: idx,
        answers: answersSafe,
        bookmarks: bookmarksSet,
        startTime: Date.now(),
        mode: (snap.mode as PracticeMode) || mode,
        modeLabel: label,
        isActive: true,
        sessionResult: null,
      });
      return;
    }

    /* ── شروع عادی ── */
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
    });
  },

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
    const src = get().questions.find(q => q.id === questionId);
    const realId = (src as { realQuestionId?: string } | undefined)?.realQuestionId || questionId;

    // ═══ F-09 ═══ سرور خودش درست/غلط را از دیتابیس حساب می‌کند.
    // برای همین علاوه بر ایندکس ۱‑مبنا، «متنی که انتخاب شد» و «ادعای درست/غلط» هم فرستاده می‌شود
    // تا برای حالت‌های مشتق‌شده هم یک سیگنال قابل‌بازبینی در دسترس سرور باشد.
    const pickedText = src && Array.isArray(src.choices) ? (src.choices[choice - 1] ?? null) : null;
    const claimText = (src as { claim?: string } | undefined)?.claim ?? null;

    // Submit to API and handle gamification events
    fetch('/api/practice/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: realId,
        questionKey: questionId,      // شناسهٔ ترکیبی، تا سرور نوع سؤال را بداند
        selectedChoice: choice,       // ۱‑مبنا
        selectedText: pickedText,
        claim: claimText,
        correctChoice,                // فقط برای سازگاری با کلاینت قدیمی؛ سرور به آن اعتماد نمی‌کند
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
    /* تایپ صریح لازم است — Object.values روی Record<string, Interface>
       در نسخه‌های قدیم TS به unknown می‌رسد و isCorrect/timeMs گم می‌شوند. */
    const answered = Object.values(state.answers) as PracticeAnswer[];
    const correct = answered.filter(a => a.isCorrect).length;
    const totalTimeMs = answered.reduce((sum, a) => sum + a.timeMs, 0);
    const xp = correct * 10 + (correct === state.questions.length ? 20 : 0);

    /* ═══ ۲۰۲۶-۱۲-۱۰ — جلسهٔ تمام‌شده نباید ادامه پیشنهاد بدهد ═══
       همان باگ آزمون: اگر ذخیره پاک نشود، جلسهٔ مرده دوباره
       برمی‌گردد. حالا همان لحظه پاک می‌شود. */
    try { clearPracticeResume(); } catch { /* ignore */ }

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

export type { PracticeAnswer };
