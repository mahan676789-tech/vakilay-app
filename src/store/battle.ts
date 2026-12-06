'use client';

import { create } from 'zustand';
import { io, Socket } from 'socket.io-client';

export interface BattleParticipant {
  id: string;
  name: string;
  score: number;
  correctCount: number;
  isHost: boolean;
  isReady: boolean;
}

export interface BattleQuestion {
  id: string;
  stem: string;
  choices: string[];
  subjectTitle?: string;
  subjectColor?: string;
  difficulty?: string;
  year?: string | null;
}

interface BattleState {
  socket: Socket | null;
  connected: boolean;
  roomCode: string | null;
  isHost: boolean;
  status: 'idle' | 'waiting' | 'playing' | 'finished';
  participants: BattleParticipant[];
  currentQuestion: BattleQuestion | null;
  currentQuestionIdx: number;
  totalQuestions: number;
  questionDuration: number;
  questionStartTime: number;
  lastAnswerResult: { userId: string; name: string; isCorrect: boolean; score: number } | null;
  revealData: { correctChoice: number; explanation: string; scores: any[] } | null;
  finalResults: Array<{ rank: number; id: string; name: string; score: number; correctCount: number; isHost: boolean }> | null;
  errorMessage: string | null;

  connect: () => void;
  disconnect: () => void;
  createRoom: (userId: string, name: string) => void;
  joinRoom: (code: string, userId: string, name: string) => void;
  setReady: (userId: string) => void;
  startBattle: (userId: string) => void;
  submitAnswer: (userId: string, questionId: string, choice: number) => void;
  leaveRoom: (userId: string) => void;
  reset: () => void;
}

const BATTLE_PORT = 3003;

export const useBattleStore = create<BattleState>((set, get) => ({
  socket: null,
  connected: false,
  roomCode: null,
  isHost: false,
  status: 'idle',
  participants: [],
  currentQuestion: null,
  currentQuestionIdx: 0,
  totalQuestions: 0,
  questionDuration: 30000,
  questionStartTime: 0,
  lastAnswerResult: null,
  revealData: null,
  finalResults: null,
  errorMessage: null,

  connect: () => {
    if (get().socket) return;
    const socket = io('/?XTransformPort=' + BATTLE_PORT, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
    });
    socket.on('connect', () => set({ connected: true }));
    socket.on('disconnect', () => set({ connected: false }));
    socket.on('error', (data: { message: string }) => set({ errorMessage: data.message }));
    socket.on('room:created', (data: { code: string; isHost: boolean }) => {
      set({ roomCode: data.code, isHost: data.isHost, status: 'waiting' });
    });
    socket.on('room:joined', (data: { code: string; isHost: boolean }) => {
      set({ roomCode: data.code, isHost: data.isHost, status: 'waiting' });
    });
    socket.on('room:state', (data: any) => {
      set({
        participants: data.participants || [],
        status: data.status as any,
        currentQuestionIdx: data.currentQuestionIdx || 0,
        totalQuestions: data.totalQuestions || 0,
      });
    });
    socket.on('battle:start', (data: { totalQuestions: number; duration: number }) => {
      set({
        status: 'playing',
        totalQuestions: data.totalQuestions,
        questionDuration: data.duration,
        currentQuestionIdx: 0,
      });
    });
    socket.on('question:show', (data: any) => {
      set({
        currentQuestion: data.question,
        currentQuestionIdx: data.index,
        totalQuestions: data.total,
        questionStartTime: data.startTime,
        questionDuration: data.duration,
        revealData: null,
        lastAnswerResult: null,
      });
    });
    socket.on('answer:received', (data: any) => {
      set({ lastAnswerResult: data });
    });
    socket.on('question:reveal', (data: any) => {
      set({ revealData: data });
    });
    socket.on('battle:finish', (data: { results: any[] }) => {
      set({ status: 'finished', finalResults: data.results });
    });
    set({ socket });
  },

  disconnect: () => {
    const socket = get().socket;
    if (socket) {
      socket.disconnect();
      set({ socket: null, connected: false });
    }
  },

  createRoom: (userId, name) => {
    const socket = get().socket;
    if (!socket) return;
    socket.emit('room:create', { userId, name });
  },

  joinRoom: (code, userId, name) => {
    const socket = get().socket;
    if (!socket) return;
    socket.emit('room:join', { code, userId, name });
  },

  setReady: (userId) => {
    const socket = get().socket;
    const code = get().roomCode;
    if (!socket || !code) return;
    socket.emit('participant:ready', { code, userId });
  },

  startBattle: (userId) => {
    const socket = get().socket;
    const code = get().roomCode;
    if (!socket || !code) return;
    socket.emit('battle:start', { code, userId });
  },

  submitAnswer: (userId, questionId, choice) => {
    const socket = get().socket;
    const code = get().roomCode;
    const startTime = get().questionStartTime;
    if (!socket || !code) return;
    const timeSpent = Date.now() - startTime;
    socket.emit('answer:submit', { code, userId, questionId, choice, timeSpent });
  },

  leaveRoom: (userId) => {
    const socket = get().socket;
    const code = get().roomCode;
    if (!socket || !code) return;
    socket.emit('room:leave', { code, userId });
    set({ roomCode: null, status: 'idle', participants: [], currentQuestion: null });
  },

  reset: () => {
    set({
      roomCode: null,
      isHost: false,
      status: 'idle',
      participants: [],
      currentQuestion: null,
      currentQuestionIdx: 0,
      totalQuestions: 0,
      questionStartTime: 0,
      lastAnswerResult: null,
      revealData: null,
      finalResults: null,
      errorMessage: null,
    });
  },
}));
