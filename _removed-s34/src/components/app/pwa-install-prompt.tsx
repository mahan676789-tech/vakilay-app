'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, X, Smartphone } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      return;
    }

    // Check localStorage for previous dismissal
    const dismissedAt = localStorage.getItem('pwa-install-dismissed');
    if (dismissedAt) {
      const oneDayAgo = Date.now() - 86400000;
      if (parseInt(dismissedAt, 10) > oneDayAgo) {
        return;
      }
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Primary action: open the dedicated download page (APK + store links)
  const handleGoToDownload = () => {
    window.location.href = '/download';
  };

  // Optional: native browser install if available (kept as secondary path on download page)
  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setShowPrompt(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem('pwa-install-dismissed', Date.now().toString());
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-4 left-3 right-3 lg:left-4 lg:right-auto lg:max-w-sm z-50 slide-up-fade">
      <Card className="shadow-2xl border-[var(--gold)]/40 bg-card/95 backdrop-blur-xl">
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm mb-0.5">نصب اپلیکیشن وکیلو</h3>
              <p className="text-[11px] sm:text-xs text-muted-foreground leading-5 mb-3">
                فایل APK یا نصب از بازار، مایکت و پلی‌استور
              </p>
              {/* High-contrast gold CTA (was navy-on-navy = low contrast) */}
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="h-9 px-4 text-xs font-extrabold text-[var(--navy)] border border-[var(--gold-dark)] hover:brightness-105"
                  style={{
                    background: 'var(--grad-gold)',
                    boxShadow: 'var(--shadow-gold), inset 0 1px 0 rgba(255,255,255,0.30)',
                  }}
                  onClick={handleGoToDownload}
                >
                  <Download className="w-3.5 h-3.5 ml-1" />
                  نصب اپلیکیشن
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-9 text-xs"
                  onClick={handleDismiss}
                >
                  بعداً
                </Button>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="p-1 rounded-lg hover:bg-muted text-muted-foreground shrink-0"
              aria-label="بستن"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
