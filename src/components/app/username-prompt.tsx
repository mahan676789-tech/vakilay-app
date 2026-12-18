'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { feedback } from '@/lib/sound';
import { toast } from 'sonner';

const STORAGE_KEY = 'vakilo-username-set';

export function UsernamePrompt() {
  const [show, setShow] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Check if username has been set
    const set = localStorage.getItem(STORAGE_KEY);
    if (!set) {
      // Also check if user has a real name (not default)
      fetch('/api/gamification/state')
        .then(r => r.json())
        .then(s => {
          // If user name is default "دانشجوی حقوق", prompt for real name
          if (!s || s.error || !s.name || s.name === 'دانشجوی حقوق' || s.name === 'Student') {
            setTimeout(() => setShow(true), 2200); // wait for splash + welcome
          } else {
            localStorage.setItem(STORAGE_KEY, '1');
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error('نام باید حداقل ۲ حرف باشد');
      return;
    }
    if (trimmed.length > 30) {
      toast.error('نام خیلی طولانی است');
      return;
    }
    setSaving(true);
    try {
      const r = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      if (!r.ok) throw new Error('خطا در ذخیره');
      localStorage.setItem(STORAGE_KEY, '1');
      try { feedback('level-up'); } catch {}
      toast.success(`خوش آمدی، ${trimmed}!`);
      setShow(false);
      // Refresh to update name everywhere
      setTimeout(() => window.location.reload(), 500);
    } catch (e: any) {
      toast.error(e.message || 'خطا');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[180] flex items-center justify-center p-4"
          style={{ background: 'rgba(20, 20, 22, 0.80)', backdropFilter: 'blur(8px)' }}
        >
          <motion.div
            initial={{ scale: 0.85, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0.4 }}
            className="relative w-full max-w-sm rounded-3xl overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #1A1A1C 0%, #111114 100%)',
              border: '1px solid var(--border-gold)',
              boxShadow: '0 24px 60px -12px rgba(0,0,0,0.60), inset 0 1px 0 rgba(232,103,71,0.15)',
            }}
          >
            <div className="p-6 text-center">
              <div className="flex justify-center mb-4">
                {/* v20: آیکون جدید ترازو — هم‌طرح با پنجرهٔ ورود (VakiloScaleIcon در بج طلایی) */}
                <div
                  className="inline-flex items-center justify-center w-16 h-16 rounded-3xl"
                  style={{
                    background: 'var(--grad-brand)',
                    boxShadow: '0 12px 28px -6px rgba(232,103,71,0.50), inset 0 1px 0 rgba(255,255,255,0.30)',
                  }}
                >
                  <VakiloScaleIcon className="w-8 h-8 text-[#141416]" strokeWidth={2.5} />
                </div>
              </div>
              <h2 className="text-xl font-extrabold mb-1">
                به وکیلای خوش آمدی!
              </h2>
              <p className="text-sm text-foreground-muted mb-5 leading-7">
                اسمت را وارد کن تا تجربه‌ات را شخصی‌سازی کنیم
              </p>

              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                placeholder="نام شما..."
                autoFocus
                maxLength={30}
                className="w-full h-12 px-4 rounded-2xl text-center text-base font-semibold outline-none transition-all"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid var(--border)',
                  color: 'var(--foreground)',
                }}
                dir="rtl"
              />

              <button
                onClick={handleSubmit}
                disabled={saving || name.trim().length < 2}
                className="vakilo-btn vakilo-btn-gold w-full h-12 rounded-2xl font-bold mt-4 disabled:opacity-50"
              >
                {saving ? 'در حال ذخیره...' : 'شروع'}
              </button>

              <button
                onClick={() => { localStorage.setItem(STORAGE_KEY, '1'); setShow(false); }}
                className="mt-3 text-xs text-foreground-muted hover:text-foreground transition-colors"
              >
                رد کردن
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
