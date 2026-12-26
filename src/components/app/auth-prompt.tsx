'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Lock, LogIn, UserPlus, Ghost, AlertCircle, Phone, Mail } from 'lucide-react';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { toast } from 'sonner';
import { feedback } from '@/lib/sound';

const AUTH_FLAG = 'vakilo-auth-done';

export function AuthPrompt() {
  const [show, setShow] = useState(false);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (d && d.user) {
          // Already signed in (or guest) — no prompt
          localStorage.setItem(AUTH_FLAG, '1');
        } else {
          setTimeout(() => setShow(true), 300);
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  const finish = (msg: string) => {
    try { feedback('level-up'); } catch {}
    // ورود انجام شد → دیگر هیچ پنجره خوش‌آمدی بعد از ریلود باز نشود
    localStorage.setItem(AUTH_FLAG, '1');
    localStorage.setItem('vakilo-welcome-seen', '1');
    toast.success(msg);
    setSigningIn(true);
    setShow(false);
    // هویت تغییر کرد → کش پاسخ‌های قبلی API (مخصوص کاربر قبلی) باید پاک شود
    if (typeof caches !== 'undefined') {
      caches.keys().then((keys) => {
        keys.filter((k) => k.startsWith('vakilo')).forEach((k) => caches.delete(k));
      }).catch(() => {});
    }
    setTimeout(() => window.location.reload(), 350);
  };

  const handleLogin = async () => {
    setError('');
    if (!identifier.trim() || !password) {
      setError('شماره موبایل (یا ایمیل) و رمز عبور را وارد کن');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'خطا در ورود');
      finish(`خوش آمدی، ${d.user.name}!`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    setError('');
    if (name.trim().length < 2) {
      setError('نام باید حداقل ۲ حرف باشد');
      return;
    }
    if (!identifier.trim()) {
      setError('شماره موبایل یا ایمیل را وارد کن');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError('رمز عبور باید بین ۸ تا ۷۲ کاراکتر باشد');
      return;
    }
    setBusy(true);
    try {
      const r = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), identifier: identifier.trim(), password }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'خطا در ثبت‌نام');
      finish(`حساب ساخته شد؛ خوش آمدی ${d.user.name}!`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setError('');
    setBusy(true);
    try {
      const r = await fetch('/api/auth/guest', { method: 'POST' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'خطا');
      finish('به عنوان مهمان وارد شدی');
    } catch (e: any) {
      setError(e.message);
      setBusy(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid var(--border)',
    color: 'var(--foreground)',
  };

  return (
    <AnimatePresence>
      {/* Full-screen entering overlay — shown while the session reloads */}
      {signingIn && (
        <motion.div
          key="entering"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[300] flex flex-col items-center justify-center gap-4"
          style={{ background: 'linear-gradient(180deg, #1A1A1C 0%, #111114 100%)' }}
        >
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
            className="w-16 h-16 rounded-3xl flex items-center justify-center"
            style={{ background: 'var(--grad-brand)', boxShadow: '0 16px 40px -8px rgba(232,103,71,0.55)' }}
          >
            <VakiloScaleIcon className="w-8 h-8 text-[#141416]" strokeWidth={2.5} />
          </motion.div>
          <p className="text-sm font-bold text-white/85">در حال ورود به وکیلای...</p>
          <div className="w-8 h-8 rounded-full border-2 border-[var(--gold)] border-t-transparent animate-spin" />
        </motion.div>
      )}
      {show && !checking && !signingIn && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          data-lenis-prevent
          style={{ background: 'rgba(20, 20, 22, 0.85)', backdropFilter: 'blur(10px)' }}
        >
          <motion.div
            initial={{ scale: 0.88, y: 26, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: 'spring', bounce: 0.35 }}
            className="relative w-full max-w-sm rounded-3xl overflow-hidden"
            style={{
              background: 'linear-gradient(180deg, #1A1A1C 0%, #111114 100%)',
              border: '1px solid var(--border-gold)',
              boxShadow: '0 24px 60px -12px rgba(0,0,0,0.60), inset 0 1px 0 rgba(232,103,71,0.15)',
            }}
          >
            <div className="p-6">
              {/* Logo + title */}
              <div className="text-center mb-5">
                <div
                  className="inline-flex items-center justify-center w-16 h-16 rounded-3xl mb-3"
                  style={{
                    background: 'var(--grad-brand)',
                    boxShadow: '0 12px 28px -6px rgba(232,103,71,0.50), inset 0 1px 0 rgba(255,255,255,0.30)',
                  }}
                >
                  <VakiloScaleIcon className="w-8 h-8 text-[#141416]" strokeWidth={2.5} />
                </div>
                <h2 className="text-xl font-extrabold text-white">
                  به وکیلای خوش آمدی
                </h2>
                <p className="text-xs text-white/60 mt-1 leading-6">
                  {mode === 'register'
                    ? 'با شماره موبایل یا ایمیل عضو شو'
                    : 'برای ادامه وارد حسابت شو یا ثبت‌نام کن'}
                </p>
              </div>

              {/* Tabs */}
              <div
                className="flex p-1 rounded-2xl mb-4"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.06)' }}
              >
                <button
                  onClick={() => { setMode('login'); setError(''); }}
                  className={`flex-1 h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    mode === 'login' ? '' : 'text-white/55 hover:text-white/80'
                  }`}
                  style={mode === 'login' ? { background: 'var(--grad-gold)', color: '#141416' } : undefined}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  ورود
                </button>
                <button
                  onClick={() => { setMode('register'); setError(''); }}
                  className={`flex-1 h-9 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    mode === 'register' ? '' : 'text-white/55 hover:text-white/80'
                  }`}
                  style={mode === 'register' ? { background: 'var(--grad-gold)', color: '#141416' } : undefined}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  ثبت‌نام
                </button>
              </div>

              {/* Fields */}
              <div className="space-y-2.5">
                {mode === 'register' && (
                  <div className="relative">
                    <User className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="نام و نام خانوادگی"
                      maxLength={30}
                      autoFocus
                      className="w-full h-12 pr-10 pl-4 rounded-2xl text-sm font-medium outline-none transition-all focus:border-[var(--gold)]"
                      style={inputStyle}
                      dir="rtl"
                    />
                  </div>
                )}
                <div className="relative">
                  {identifier.includes('@')
                    ? <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    : <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />}
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={mode === 'register' ? '۰۹۱۲۳۴۵۶۷۸۹ یا ایمیل' : 'شماره موبایل، ایمیل یا نام کاربری'}
                    maxLength={40}
                    autoFocus={mode === 'login'}
                    inputMode={mode === 'register' ? 'text' : 'text'}
                    className="w-full h-12 pr-10 pl-4 rounded-2xl text-sm font-medium outline-none transition-all focus:border-[var(--gold)]"
                    style={inputStyle}
                    dir="ltr"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (mode === 'login' ? handleLogin() : handleRegister())}
                    placeholder="رمز عبور"
                    minLength={mode === 'register' ? 8 : undefined}
                    maxLength={72}
                    className="w-full h-12 pr-10 pl-4 rounded-2xl text-sm font-medium outline-none transition-all focus:border-[var(--gold)]"
                    style={inputStyle}
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Error */}
              {error && (
                <div
                  className="flex items-center gap-2 mt-3 p-2.5 rounded-xl text-[11px] font-medium"
                  style={{ background: 'rgba(248,113,113,0.10)', border: '1px solid rgba(248,113,113,0.25)', color: '#F87171' }}
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                onClick={mode === 'login' ? handleLogin : handleRegister}
                disabled={busy}
                className="vakilo-btn vakilo-btn-gold w-full h-12 rounded-2xl font-bold mt-4 disabled:opacity-50"
              >
                {busy ? 'لطفاً صبر کن...' : mode === 'login' ? 'ورود به وکیلای' : 'ساخت حساب کاربری'}
              </button>

              {/* Guest */}
              <button
                onClick={handleGuest}
                disabled={busy}
                className="w-full h-11 mt-2.5 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all hover:bg-white/5 disabled:opacity-50"
                style={{ border: '1px dashed rgba(232,103,71,0.40)', color: 'var(--gold-light)' }}
              >
                <Ghost className="w-4 h-4" />
                ورود مهمان (بدون ثبت‌نام)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
