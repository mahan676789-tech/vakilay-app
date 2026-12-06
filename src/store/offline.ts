'use client';

import { create } from 'zustand';

const DB_NAME = 'hoghoosyar-offline';
const DB_VERSION = 1;
const STORE_ACTIONS = 'pending-actions';
const STORE_CACHE = 'cache';

interface PendingAction {
  id: string;
  type: string; // 'lesson-read' | 'quiz-submit' | 'bookmark' | 'vote'
  data: any;
  timestamp: number;
  synced: boolean;
  error?: string;
}

interface OfflineState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingActions: PendingAction[];
  lastSync: number | null;
  dbReady: boolean;

  initDb: () => Promise<void>;
  setOnline: (online: boolean) => void;
  queueAction: (type: string, data: any) => Promise<void>;
  syncActions: () => Promise<void>;
  loadPendingActions: () => Promise<void>;
  clearSynced: () => Promise<void>;
}

let dbInstance: IDBDatabase | null = null;

async function openDb(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance;
  if (typeof indexedDB === 'undefined') {
    throw new Error('IndexedDB not available');
  }
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ACTIONS)) {
        db.createObjectStore(STORE_ACTIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CACHE)) {
        db.createObjectStore(STORE_CACHE, { keyPath: 'key' });
      }
    };
  });
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const useOfflineStore = create<OfflineState>((set, get) => ({
  isOnline: true,
  isSyncing: false,
  pendingActions: [],
  lastSync: null,
  dbReady: false,

  initDb: async () => {
    try {
      await openDb();
      set({ dbReady: true });
      // Load pending actions
      await get().loadPendingActions();
    } catch (e) {
      console.warn('[offline] DB init failed:', e);
    }
  },

  setOnline: (online) => {
    set({ isOnline: online });
    if (online) {
      // Try to sync when coming back online
      get().syncActions();
    }
  },

  queueAction: async (type, data) => {
    try {
      const db = await openDb();
      const action: PendingAction = {
        id: generateId(),
        type,
        data,
        timestamp: Date.now(),
        synced: false,
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_ACTIONS, 'readwrite');
        tx.objectStore(STORE_ACTIONS).add(action);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      set((state) => ({ pendingActions: [...state.pendingActions, action] }));
      console.log(`[offline] queued action: ${type}`);
    } catch (e) {
      console.error('[offline] failed to queue action:', e);
    }
  },

  loadPendingActions: async () => {
    try {
      const db = await openDb();
      const actions = await new Promise<PendingAction[]>((resolve, reject) => {
        const tx = db.transaction(STORE_ACTIONS, 'readonly');
        const store = tx.objectStore(STORE_ACTIONS);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result as PendingAction[]);
        request.onerror = () => reject(request.error);
      });
      set({ pendingActions: actions });
    } catch (e) {
      console.error('[offline] failed to load actions:', e);
    }
  },

  syncActions: async () => {
    const { isSyncing, pendingActions } = get();
    if (isSyncing || pendingActions.length === 0) return;

    set({ isSyncing: true });

    try {
      const unsynced = pendingActions.filter((a) => !a.synced);
      if (unsynced.length === 0) {
        set({ isSyncing: false, lastSync: Date.now() });
        return;
      }

      // Send to sync API
      const response = await fetch('/api/sync/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actions: unsynced.map((a) => ({
            type: a.type,
            data: a.data,
            timestamp: a.timestamp,
          })),
        }),
      });

      if (response.ok) {
        const result = await response.json();
        // Mark synced actions
        const db = await openDb();
        const tx = db.transaction(STORE_ACTIONS, 'readwrite');
        const store = tx.objectStore(STORE_ACTIONS);
        for (const action of unsynced) {
          action.synced = true;
          store.put(action);
        }
        await new Promise<void>((resolve) => {
          tx.oncomplete = () => resolve();
        });
        await get().loadPendingActions();
        set({ isSyncing: false, lastSync: Date.now() });
        console.log(`[offline] synced ${unsynced.length} actions`);
      } else {
        set({ isSyncing: false });
        console.warn('[offline] sync failed');
      }
    } catch (e) {
      console.error('[offline] sync error:', e);
      set({ isSyncing: false });
    }
  },

  clearSynced: async () => {
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_ACTIONS, 'readwrite');
      const store = tx.objectStore(STORE_ACTIONS);
      // Get all and delete synced ones
      const request = store.getAll();
      request.onsuccess = () => {
        const actions = request.result as PendingAction[];
        for (const a of actions) {
          if (a.synced) store.delete(a.id);
        }
      };
      await get().loadPendingActions();
    } catch (e) {
      console.error('[offline] clear failed:', e);
    }
  },
}));
