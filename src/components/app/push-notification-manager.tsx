'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Check } from 'lucide-react';
import { toast } from 'sonner';
import { feedback } from '@/lib/sound';

const STORAGE_KEY = 'vakilo-push-enabled';

export function PushNotificationManager() {
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setSupported('Notification' in window && 'serviceWorker' in navigator);
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
    setEnabled(localStorage.getItem(STORAGE_KEY) === 'true');
  }, []);

  const handleToggle = async () => {
    if (!supported) {
      toast.error('مرورگر شما از نوتیفیکیشن پشتیبانی نمی‌کند');
      return;
    }

    if (permission === 'granted' && enabled) {
      // Disable
      setEnabled(false);
      localStorage.setItem(STORAGE_KEY, 'false');
      try { feedback('tap'); } catch {}
      toast.info('نوتیفیکیشن غیرفعال شد');
      return;
    }

    // Request permission
    if (permission !== 'granted') {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        toast.error('اجازه نوتیفیکیشن داده نشد');
        return;
      }
    }

    setEnabled(true);
    localStorage.setItem(STORAGE_KEY, 'true');
    try { feedback('achievement'); } catch {}

    // Schedule daily reminders
    scheduleReminders();

    toast.success('نوتیفیکیشن فعال شد! هر روز یادآوری مطالعه دریافت می‌کنی');
  };

  const scheduleReminders = () => {
    // Send a test notification
    if (permission === 'granted') {
      try {
        new Notification('وکیلای - نوتیفیکیشن فعال شد', {
          body: 'از این به بعد هر روز یادآوری مطالعه دریافت می‌کنی',
          icon: '/icon-256.png',
          badge: '/icon-192.png',
          dir: 'rtl',
          lang: 'fa',
          tag: 'vakilo-welcome',
        });
      } catch {}

      // Set up periodic reminders via setTimeout (every 24h)
      // Note: Real push would require a push server. This is a local reminder.
      const scheduleNext = () => {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(9, 0, 0, 0); // 9 AM next day
        const msUntil = tomorrow.getTime() - now.getTime();

        setTimeout(() => {
          if (localStorage.getItem(STORAGE_KEY) === 'true' && Notification.permission === 'granted') {
            try {
              new Notification('وکیلای - وقت مطالعه!', ({
                body: 'سلام! ماموریت‌های امروز منتظرت هستند. بیا با هم پیشرفت کنیم!',
                icon: '/icon-256.png',
                badge: '/icon-192.png',
                dir: 'rtl',
                lang: 'fa',
                tag: 'vakilo-daily',
                vibrate: [100, 50, 100],
              } as NotificationOptions & { vibrate: number[] }));
            } catch {}
          }
          scheduleNext();
        }, msUntil);
      };
      scheduleNext();
    }
  };

  if (!supported) return null;

  return (
    <button
      onClick={handleToggle}
      className="w-full glass-card rounded-2xl p-3 flex items-center gap-3 hover:border-[var(--gold)]/30 border border-transparent transition-all btn-press"
    >
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
        {enabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
      </div>
      <div className="flex-1 text-right">
        <p className="text-sm font-bold">یادآوری مطالعه</p>
        <p className="text-[11px] text-muted-foreground">
          {enabled ? 'فعال - هر روز ساعت ۹ صبح یادآوری می‌شود' : 'نوتیفیکیشن روزانه فعال کن'}
        </p>
      </div>
      {enabled && (
        <div className="w-6 h-6 rounded-full bg-[var(--gold)] flex items-center justify-center shrink-0">
          <Check className="w-3.5 h-3.5 text-[var(--navy)]" strokeWidth={3} />
        </div>
      )}
    </button>
  );
}
