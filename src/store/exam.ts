'use client';

import { create } from 'zustand';
import { loadResume, clearResume } from '@/lib/exam-resume';
import { abandonExamAttempt } from '@/lib/exam-abandon';

export interface ExamQuestion {
  id: string;
  index: number;
  stem: string;
  choices: string[];
  // امنیت: این دو فیلد عمداً اختیاری‌اند — /api/exam/create آن‌ها را نمی‌فرستد.
  // فقط /api/exam/submit پس از پایان آزمون برمی‌گرداند.
  correctChoice?: number;
  explanation?: string;
  legalRef?: string;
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
  /**
   * ═══ «خروج موقت» — تصمیم مالک ۲۰۲۶-۱۲-۱۰ (گزینهٔ ب) ═══
   * ثانیه‌هایی که قبل از خروج مصرف شده بود.
   * با این عدد تایمر بعد از بازگشت از همان‌جا ادامه می‌دهد،
   * نه از صفر و نه با احتساب زمان غیبت.
   */
  elapsedBeforeExit: number;
  /**
   * ═══ «ادامه یا از اول؟» — مالک ۲۰۲۶-۱۲-۱۰ ═══
   * وقتی کاربر روی همان مبحث/آزمون کلیک می‌کند و ذخیره‌ای برای آن هست،
   * startExam به‌جای شروع فوری، این را پر می‌کند.
   * ExamPlayer مودال می‌پرسد و بعد pendingResumeChoice را پاک می‌کند.
   */
  pendingResumeChoice: { snapshot: any; incoming: any } | null;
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
  /** کاربر گفت «ادامه بده» — snapshot را بازیابی کن و ادامه بده */
  applyResume: () => void;
  /** کاربر گفت «از اول» — ذخیره را دور بریز و آزمون تازه شروع کن */
  applyFresh: () => void;
  /** کاربر گفت «لغو» — هیچ کاری نکن */
  cancelResume: () => void;
  /** بازیابی آزمون از «خروج موقت» — مالک ۲۰۲۶-۱۲-۱۰ */
  resumeExam: (snap: {
    attemptId: string; title: string; mode: string;
    answers: Record<string, number>; flagged: string[];
    currentIndex: number; elapsedSec: number;
    durationMin: number; negativeScoreRatio: number; correctScore: number;
  }) => void;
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
  elapsedBeforeExit: 0,
  pendingResumeChoice: null,
  durationMin: 0,
  negativeScoreRatio: 3,
  correctScore: 1,
  isActive: false,
  result: null,

  startExam: (data) => {
    /* ═══ ۲۰۲۶-۱۲-۱۰ — «ادامه یا از اول؟» ═══
       مالک: «اگر روی همان مبحث یا آزمون کلیک کنم، دوباره یک گزینه بیاید
              که بگوید از آزمون قبلی ادامه بدهی یا از اول شروع کنی.»
       اینجا (تنها نقطهٔ شروع آزمون) چک می‌کنیم آیا ذخیره‌ای برای
       همین آزمون هست. اگر هست، شروع را متوقف و از ExamPlayer
       می‌خواهیم بپرسد. هیچ فایل دیگری لازم نیست عوض شود. */
    let saved: ReturnType<typeof loadResume> = null;
    try {
      /* هر آزمون نیمه‌تمامی (حتی دیگری) را حفظ می‌کنیم؛ بدون پرسیدن،
         ذخیرهٔ قبلی بی‌صدا بازنویسی می‌شد. */
      saved = loadResume();
    } catch {
      saved = null;
    }

    if (saved && saved.attemptId !== data.attemptId) {
      /* همان مبحث، آزمون تازه ساخت — یعنی کاربر دوباره کلیک کرد */
      set({ pendingResumeChoice: { snapshot: saved, incoming: data } });
      return;
    }

    set({
      attemptId: data.attemptId,
      mode: data.mode,
      title: data.title,
      questions: (data.questions ?? []).map((q: any, idx: number) => ({
        ...q,
        index: idx + 1,
      })),
      currentIndex: 0,
      answers: {},
      flagged: new Set(),
      startTime: Date.now(),
      elapsedBeforeExit: 0,
      pendingResumeChoice: null,
      durationMin: data.durationMin,
      negativeScoreRatio: data.negativeScoreRatio || 3,
      correctScore: data.correctScore || 1,
      isActive: true,
      result: null,
    });
  },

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
  /* ═══ «ادامه بده» — snapshot را بازیابی کن ═══
     questions از آزمونی که کاربر تازه ساخت گرفته می‌شود (incoming)
     ولی state (پاسخ‌ها، زمان، سؤال فعلی) از snapshot می‌آید. */
  applyResume: () => {
    const pend = get().pendingResumeChoice;
    if (!pend) return;
    const { snapshot: snap, incoming } = pend;
    /* محافظ: پیشرفت یک آزمون را با سؤال‌های آزمون دیگری ترکیب نکن.
       (cubic: ادامه‌ی آزمون نامرتبط، سؤال‌های قدیمی را با عنوان جدید نشان می‌داد) */
    if (!incoming || snap?.title !== incoming.title) return;
    /* تلاشِ تازه‌ای که ساخته شد ولی استفاده نمی‌شود، رهاشده ثبت شود */
    abandonExamAttempt(incoming.attemptId);
    const raw = Number(snap.elapsedSec);
    const elapsedSec = Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;

    set({
      attemptId: snap.attemptId,
      mode: incoming.mode ?? snap.mode,
      title: incoming.title ?? snap.title,
      /* ═══ سؤال‌ها از snapshot، نه از آزمون تازه ═══
         باگ بحرانی ۲۰۲۶-۱۲-۱۰: آزمون سفارشی هر بار سؤال‌های تصادفی
         متفاوتی دارد. اگر سؤال‌ها از incoming بیایند، پاسخ‌های
         ذخیره‌شده به سؤال‌های اشتباه می‌چسبند. */
      questions: (Array.isArray(snap.questions) && snap.questions.length > 0
        ? snap.questions
        : (incoming.questions ?? [])
      ).map((q: any, idx: number) => ({ ...q, index: idx + 1 })),
      currentIndex:
        typeof snap.currentIndex === 'number' && snap.currentIndex >= 0
          ? snap.currentIndex
          : 0,
      answers: snap.answers ?? {},
      flagged: new Set(Array.isArray(snap.flagged) ? snap.flagged : []),
      startTime: Date.now() - elapsedSec * 1000,
      elapsedBeforeExit: elapsedSec,
      pendingResumeChoice: null,
      durationMin: snap.durationMin > 0 ? snap.durationMin : (incoming.durationMin ?? 60),
      negativeScoreRatio: snap.negativeScoreRatio ?? incoming.negativeScoreRatio ?? 3,
      correctScore: snap.correctScore ?? incoming.correctScore ?? 1,
      isActive: true,
      result: null,
    });
  },

  /* ═══ «از اول» — ذخیره را دور بریز و آزمون تازه شروع کن ═══ */
  applyFresh: () => {
    const pend = get().pendingResumeChoice;
    if (!pend) return;
    const { incoming, snapshot } = pend;
    try { clearResume(); } catch { /* ignore */ }
    /* تلاش قبلی دیگر ادامه داده نمی‌شود: روی سرور رهاشده ثبت شود */
    abandonExamAttempt(snapshot?.attemptId);
    set({
      attemptId: incoming.attemptId,
      mode: incoming.mode,
      title: incoming.title,
      questions: (incoming.questions ?? []).map((q: any, idx: number) => ({
        ...q,
        index: idx + 1,
      })),
      currentIndex: 0,
      answers: {},
      flagged: new Set(),
      startTime: Date.now(),
      elapsedBeforeExit: 0,
      pendingResumeChoice: null,
      durationMin: incoming.durationMin,
      negativeScoreRatio: incoming.negativeScoreRatio || 3,
      correctScore: incoming.correctScore || 1,
      isActive: true,
      result: null,
    });
  },

  /* ═══ «لغو» — هیچ کاری نکن، برگرد به همان صفحه ═══ */
  cancelResume: () => {
    const pend = get().pendingResumeChoice;
    set({ pendingResumeChoice: null });
    /* تلاشِ تازه‌ای که ساخته شده ولی استفاده نشد، رهاشده ثبت شود */
    abandonExamAttempt(pend?.incoming?.attemptId);
  },

  /* ═══ بازیابی از «خروج موقت» ═══
     startTime را «حالا منهای زمان مصرف‌شده» می‌گذاریم.
     نتیجه: تایمر دقیقاً از همان ثانیه ادامه می‌دهد و زمان غیبت
     کاربر حساب نمی‌شود — همان چیزی که مالک خواست (گزینهٔ ب). */
  resumeExam: (snap) => set(() => {
    /* ═══ اعتبارسنجی — ۲۰۲۶-۱۲-۱۰ ═══
       اگر elapsedSec نامعتبر باشد (undefined، NaN، رشته)،
       startTime به NaN می‌رود و تایمر برای همیشه صفر می‌ماند.
       در این حالت از صفر شروع می‌کنیم — بهتر از آزمون مرده. */
    const raw = Number(snap.elapsedSec);
    const elapsedSec = Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;

    return {
    attemptId: snap.attemptId,
    mode: snap.mode,
    title: snap.title,
    /* سؤال‌ها از snapshot — همان دلیل باگ بحرانی */
    questions: (Array.isArray((snap as any).questions) && (snap as any).questions.length > 0
      ? (snap as any).questions
      : get().questions
    ).map((q: any, idx: number) => ({ ...q, index: idx + 1 })),
    currentIndex: typeof snap.currentIndex === 'number' && snap.currentIndex >= 0 ? snap.currentIndex : 0,
    answers: snap.answers ?? {},
    flagged: new Set(Array.isArray(snap.flagged) ? snap.flagged : []),
    startTime: Date.now() - elapsedSec * 1000,
    elapsedBeforeExit: elapsedSec,
    durationMin: snap.durationMin > 0 ? snap.durationMin : 60,
    negativeScoreRatio: snap.negativeScoreRatio ?? 3,
    correctScore: snap.correctScore ?? 1,
    isActive: true,
    result: null as any,
    };
  }),

  reset: () => set({
    attemptId: null, mode: '', title: '', questions: [], currentIndex: 0,
    answers: {}, flagged: new Set(), startTime: 0,
    elapsedBeforeExit: 0, durationMin: 0,
    isActive: false, result: null,
  }),
}));
