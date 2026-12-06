'use client';

import { useEffect } from 'react';
import { useOfflineStore } from '@/store/offline';
import { Badge } from '@/components/ui/badge';
import { Wifi, WifiOff, RefreshCw, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toFaDigits } from '@/lib/icons';

export function OfflineIndicator() {
  const { isOnline, isSyncing, pendingActions, lastSync, initDb, setOnline, syncActions } = useOfflineStore();

  useEffect(() => {
    // Initialize IndexedDB
    initDb();

    // Listen for online/offline events
    const handleOnline = () => {
      setOnline(true);
      // Tell the service worker to replay any queued offline actions
      try {
        navigator.serviceWorker?.controller?.postMessage({ type: 'REPLAY_QUEUE' });
      } catch {}
    };
    const handleOffline = () => setOnline(false);

    setOnline(navigator.onLine);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Check periodically if online
    const interval = setInterval(() => {
      const currentlyOnline = navigator.onLine;
      if (currentlyOnline !== useOfflineStore.getState().isOnline) {
        if (currentlyOnline) handleOnline();
        else setOnline(false);
      }
    }, 5000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  const pendingCount = pendingActions.filter((a) => !a.synced).length;

  // Don't show if online and no pending actions and no recent sync
  if (isOnline && pendingCount === 0 && !lastSync) return null;

  // Compact indicator on mobile (only shows when relevant)
  return (
    <div className="fixed top-14 sm:top-16 left-2 z-30">
      {isOnline ? (
        pendingCount > 0 ? (
          <button
            onClick={() => syncActions()}
            className={cn(
              'flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-medium shadow-md border',
              'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/40',
              isSyncing && 'opacity-70',
            )}
            title={`${toFaDigits(pendingCount)} اقدام در انتظار همگام‌سازی`}
          >
            {isSyncing ? (
              <RefreshCw className="w-3 h-3 animate-spin" />
            ) : (
              <Wifi className="w-3 h-3" />
            )}
            <span>{toFaDigits(pendingCount)} در انتظار</span>
          </button>
        ) : lastSync && (Date.now() - lastSync) < 10000 ? (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-medium bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40 shadow-sm">
            <Check className="w-3 h-3" />
            <span>همگام شد</span>
          </div>
        ) : null
      ) : (
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-medium bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/40 shadow-md">
          <WifiOff className="w-3 h-3" />
          <span>آفلاین — محتوای ذخیره‌شده</span>
        </div>
      )}
    </div>
  );
}
