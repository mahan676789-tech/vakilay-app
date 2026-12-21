'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import {
  User, Trophy, Zap, Target, Award, BookOpen, Brain, Coins,
  Flame, TrendingUp, ChevronLeft, Crown, Calendar, Activity as ActivityIcon,
  Medal, Star, CheckCircle2, Gift, Volume2, Smartphone,
  KeyRound, Save, AlertCircle,
} from 'lucide-react';
import { getIcon, getColor, TIER_LABELS, toFaDigits, formatRelativeTime } from '@/lib/icons';
import { toast } from 'sonner';
import { ScaleMascot } from './scale-mascot';
import { AchievementsView } from './achievements-view';
import { ActivitiesView } from './activities-view';
import { PushNotificationManager } from './push-notification-manager';
import { getEquipped, normalizeEquipped, nextUnlock, type EquippedScale } from '@/lib/scale-unlocks';

interface ProfileData {
  user: {
    id: string;
    name: string;
    avatar?: string | null;
    xp: number;
    level: number;
    streak: number;
    coins: number;
    accuracy: number;
    totalQuizzes: number;
    totalCorrect: number;
    totalQuestions: number;
    totalLessons: number;
  };
  progress: {
    currentLevelXp: number;
    nextLevelXp: number;
    levelProgress: number;
  };
  badges: {
    earned: any[];
    available: any[];
    totalEarned: number;
    totalBadges: number;
  };
  userRank: number;
}

type ProfileSection = 'overview' | 'achievements' | 'activities';

export function ProfileView({ section = 'overview' }: { section?: ProfileSection }) {
  const setView = useNav((s) => s.setView);
  const tabs: { id: ProfileSection; label: string }[] = [
    { id: 'overview', label: 'پروفایل' },
    { id: 'achievements', label: 'دستاوردها' },
    { id: 'activities', label: 'فعالیت‌ها' },
  ];
  return (
    <div className="space-y-5">
      <nav aria-label="بخش‌های پروفایل" className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-card border border-border">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" aria-current={section === tab.id ? 'page' : undefined}
            className={`rounded-xl px-2 py-3 text-xs sm:text-sm font-bold transition-colors ${section === tab.id ? 'bg-[var(--gold)] text-white' : 'text-muted-foreground hover:bg-muted'}`}
            onClick={() => setView({ name: 'profile', section: tab.id })}>{tab.label}</button>
        ))}
      </nav>
      <div>
        {section === 'overview' ? <ProfileOverview /> : section === 'achievements' ? <AchievementsView /> : <ActivitiesView />}
      </div>
    </div>
  );
}

function ProfileOverview() {
  const setView = useNav((s) => s.setView);
  const [data, setData] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [eq, setEq] = useState<EquippedScale | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/dashboard')
      .then(r => r.json())
      .then(d => { if (active) setData(d); })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  // ترازوی مجهزشده از فروشگاه — با آستانه‌ی ایکس‌پی اعتبارسنجی می‌شود
  useEffect(() => {
    setEq(normalizeEquipped(getEquipped(), data?.user.xp ?? 0));
  }, [data]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const u = data.user;
  const xpInLevel = u.xp - data.progress.currentLevelXp;
  const xpForNext = data.progress.nextLevelXp - data.progress.currentLevelXp;

  // Group earned badges by tier
  const earnedBadges = data.badges.earned;
  const tierCounts: Record<string, number> = { bronze: 0, silver: 0, gold: 0, platinum: 0 };
  for (const b of earnedBadges) {
    const tier = b.tier || 'bronze';
    if (tierCounts[tier] !== undefined) tierCounts[tier]++;
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Profile header card — subject-hero keeps brand navy readable in BOTH themes */}
      <Card className="subject-hero relative overflow-hidden border-0 text-white shadow-xl shadow-[var(--navy)]/20">
        <div className="absolute inset-0 opacity-20 bg-pattern" />
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/10 blur-3xl" />

        <CardContent className="relative p-4 sm:p-6 lg:p-8 text-center">
          {/* Avatar — Scale mascot with auto-unlocked customization (XP ladder) */}
          <div className="inline-flex items-center justify-center mb-3 pop-in">
            <div className="relative">
              <ScaleMascot
                size={96}
                tier={eq?.tier ?? 'wood'}
                shape={eq?.shape}
                effect={eq?.effect}
                addons={eq?.addons}
              />
            </div>
          </div>

          <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold mb-1">{u.name}</h1>
          <p className="text-white/80 text-xs sm:text-sm mb-4">دانشجوی حقوق · سطح {toFaDigits(u.level)}</p>

          {/* Level progress */}
          <div className="max-w-md mx-auto">
            <div className="flex items-center justify-between text-[10px] sm:text-xs text-white/90 mb-1.5">
              <span className="flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" />
                {toFaDigits(u.xp)} امتیاز
              </span>
              <span>{toFaDigits(xpInLevel)} / {toFaDigits(xpForNext)} تا سطح بعد</span>
            </div>
            <div className="h-2.5 bg-white/20 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${Math.max(2, data.progress.levelProgress * 100)}%`,
                  background: 'var(--grad-xp)',
                  boxShadow: '0 0 12px rgba(232,103,71,0.40)',
                }}
              />
            </div>
          </div>

          {/* Next scale unlock — نردبان ایکس‌پی */}
          {(() => {
            const nextU = nextUnlock(u.xp || 0);
            if (!nextU) return (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-bold"
                style={{ background: 'rgba(232,103,71,0.18)', border: '1px solid rgba(232,103,71,0.4)', color: 'var(--gold-light)' }}>
                تمام اقلام ترازو قفل‌گشایی شد
              </div>
            );
            return (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] sm:text-[11px] font-bold"
                style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.22)' }}>
                <Gift className="w-3 h-3 text-[var(--gold-light)]" />
                <span className="text-white/90">
                  هدیه بعدی ترازو: <span className="font-extrabold" style={{ color: 'var(--gold-light)' }}>{nextU.title}</span>{' '}
                  <span className="tabular-nums">در {toFaDigits(nextU.xp)} ایکس‌پی</span>
                </span>
              </div>
            );
          })()}

          {/* Tier badges summary — gold-only palette */}
          <div className="mt-5 flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
            {(['bronze', 'silver', 'gold', 'platinum'] as const).map((tier) => {
              const count = tierCounts[tier];
              const label = TIER_LABELS[tier];
              return (
                <div key={tier} className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl bg-white/10 border border-white/20 text-white text-[10px] sm:text-xs font-bold flex items-center gap-1.5 ${count === 0 ? 'opacity-50' : ''}">
                  <Medal className="w-3 h-3 sm:w-4 sm:h-4 text-[var(--gold-light)]" />
                  <span>{toFaDigits(count)} {label.label}</span>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Account settings: change name & password */}
      <AccountSettingsCard currentName={u.name} />

      {/* Push notification manager */}
      <PushNotificationManager />

      {/* Sound & Effects Settings */}
      <SoundAndEffectsSettings />

      {/* Stats grid — gold palette */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-3">
        <StatCard
          icon={Trophy}
          label="آزمون‌های انجام‌شده"
          value={toFaDigits(u.totalQuizzes)}
          gradient="from-[var(--gold)] to-[var(--gold-dark)]"
          onClick={() => setView({ name: 'activities' })}
        />
        <StatCard
          icon={Target}
          label="دقت پاسخ‌ها"
          value={`${toFaDigits(u.accuracy)}٪`}
          gradient="from-[var(--navy)] to-[var(--navy-light)]"
          onClick={() => setView({ name: 'analytics' })}
        />
        <StatCard
          icon={BookOpen}
          label="درس‌های خوانده"
          value={toFaDigits(u.totalLessons)}
          gradient="from-[var(--gold-dark)] to-[var(--gold)]"
          onClick={() => setView({ name: 'subjects' })}
        />
        <StatCard
          icon={Flame}
          label="زنجیره روزانه"
          value={`${toFaDigits(u.streak)} روز`}
          gradient="from-[var(--gold)] to-[var(--gold-dark)]"
          highlight={u.streak > 0}
        />
        <StatCard
          icon={Brain}
          label="سوالات پاسخ‌شده"
          value={toFaDigits(u.totalQuestions)}
          gradient="from-[var(--gold-dark)] to-[var(--gold)]"
        />
        <StatCard
          icon={CheckCircle2}
          label="پاسخ‌های صحیح"
          value={toFaDigits(u.totalCorrect)}
          gradient="from-[var(--navy)] to-[var(--navy-light)]"
        />
        <StatCard
          icon={Award}
          label="نشان‌های کسب‌شده"
          value={`${toFaDigits(data.badges.totalEarned)}/${toFaDigits(data.badges.totalBadges)}`}
          gradient="from-amber-400 to-yellow-500"
          onClick={() => setView({ name: 'achievements' })}
        />
        <StatCard
          icon={Coins}
          label="سکه‌ها"
          value={toFaDigits(u.coins)}
          gradient="from-amber-500 to-orange-500"
        />
      </div>

      {/* Rank card */}
      <Card className="bg-gradient-to-l from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-amber-200 dark:border-amber-500/30">
        <CardContent className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex items-center justify-center shrink-0">
            <Crown className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm text-muted-foreground">جایگاه شما بین هم‌دوره‌ای‌ها</p>
            <p className="text-2xl sm:text-3xl font-bold text-amber-600 dark:text-amber-400">
              {toFaDigits(data.userRank || 0)}
              <span className="text-sm font-normal text-muted-foreground mr-1">از {toFaDigits(13)}</span>
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            onClick={() => setView({ name: 'achievements' })}
          >
            مشاهده
            <ChevronLeft className="w-4 h-4" />
          </Button>
        </CardContent>
      </Card>

      {/* Recent badges */}
      {earnedBadges.length > 0 && (
        <Card>
          <CardContent className="p-4 sm:p-5">
            <h3 className="font-bold text-sm sm:text-base flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-amber-500" />
              نشان‌های اخیر
            </h3>
            <div className="space-y-2">
              {earnedBadges.slice(0, 5).map((b) => {
                const Icon = getIcon(b.icon);
                const color = getColor(b.color);
                const tierLabel = TIER_LABELS[b.tier] || TIER_LABELS.bronze;
                return (
                  <div key={b.id} className="flex items-center gap-3 p-2 sm:p-3 rounded-xl bg-muted/40">
                    <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-xl ${color.bg} text-white flex items-center justify-center shrink-0`}>
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{b.title}</p>
                      <p className="text-[11px] sm:text-xs text-muted-foreground truncate">{b.description}</p>
                    </div>
                    <Badge variant="outline" className={`text-[10px] ${tierLabel.class} shrink-0`}>
                      {tierLabel.label}
                    </Badge>
                    <span className="text-[10px] sm:text-xs text-muted-foreground shrink-0 hidden sm:block">
                      {formatRelativeTime(b.earnedAt)}
                    </span>
                  </div>
                );
              })}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="w-full mt-3"
              onClick={() => setView({ name: 'achievements' })}
            >
              مشاهده همه نشان‌ها ({toFaDigits(data.badges.totalEarned)} از {toFaDigits(data.badges.totalBadges)})
              <ChevronLeft className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Quick links */}
      <Card>
        <CardContent className="p-2 sm:p-3">
          <LinkRow icon={ActivityIcon} label="تاریخچه فعالیت‌ها" onClick={() => setView({ name: 'activities' })} />
          <LinkRow icon={TrendingUp} label="تحلیل عملکرد" onClick={() => setView({ name: 'analytics' })} />
          <LinkRow icon={Award} label="همه دستاوردها" onClick={() => setView({ name: 'achievements' })} />
          <LinkRow icon={BookOpen} label="بانک دروس" onClick={() => setView({ name: 'subjects' })} />
        </CardContent>
      </Card>

      {/* About */}
      <Card className="bg-muted/30">
        <CardContent className="p-4 text-center">
          <p className="text-xs text-muted-foreground leading-6">
            حقوق‌یار v3 · پلتفرم آموزشی گیمیفیکیشن‌شده آزمون وکالت ایران
          </p>
          <p className="text-[10px] text-muted-foreground mt-1">
            برای دانشجویان حقوق
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({
  icon: Icon, label, value, gradient, onClick, highlight = false,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  gradient: string;
  onClick?: () => void;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!onClick}
      className={`text-right ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      <Card className={`overflow-hidden card-lift ${highlight ? 'border-amber-300 dark:border-amber-500/30' : ''}`}>
        <CardContent className="p-3 sm:p-4">
          <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-gradient-to-br ${gradient} text-white flex items-center justify-center mb-2 ${highlight ? 'flame-pulse' : ''}`}>
            <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <p className="text-lg sm:text-xl font-bold tabular-nums leading-tight">{value}</p>
          <p className="text-[10px] sm:text-xs text-muted-foreground mt-0.5">{label}</p>
        </CardContent>
      </Card>
    </button>
  );
}

function LinkRow({ icon: Icon, label, onClick }: { icon: React.ElementType; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-3 p-2.5 sm:p-3 rounded-lg hover:bg-muted/50 transition-colors text-right"
    >
      <Icon className="w-5 h-5 text-muted-foreground shrink-0" />
      <span className="flex-1 text-sm font-medium">{label}</span>
      <ChevronLeft className="w-4 h-4 text-muted-foreground shrink-0" />
    </button>
  );
}

// ===== Account Settings: change name & password =====
function AccountSettingsCard({ currentName }: { currentName: string }) {
  const [name, setName] = useState(currentName);
  const [savingName, setSavingName] = useState(false);
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const saveName = async () => {
    setNameMsg(null);
    if (name.trim().length < 2) {
      setNameMsg({ ok: false, text: 'نام باید حداقل ۲ حرف باشد' });
      return;
    }
    setSavingName(true);
    try {
      const r = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'خطا');
      setNameMsg({ ok: true, text: 'نام با موفقیت تغییر کرد' });
      toast.success('نام حسابت تغییر کرد');
      setTimeout(() => window.location.reload(), 800);
    } catch (e: any) {
      setNameMsg({ ok: false, text: e.message });
    } finally {
      setSavingName(false);
    }
  };

  const savePassword = async () => {
    setPassMsg(null);
    if (newPassword.length < 8 || newPassword.length > 72) {
      setPassMsg({ ok: false, text: 'رمز جدید باید بین ۸ تا ۷۲ کاراکتر باشد' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassMsg({ ok: false, text: 'تکرار رمز جدید مطابقت ندارد' });
      return;
    }
    setSavingPass(true);
    try {
      const r = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'خطا');
      setPassMsg({ ok: true, text: 'رمز عبور با موفقیت تغییر کرد' });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      toast.success('رمز عبور عوض شد');
    } catch (e: any) {
      setPassMsg({ ok: false, text: e.message });
    } finally {
      setSavingPass(false);
    }
  };

  const fieldStyle: React.CSSProperties = {
    background: 'var(--muted, rgba(255,255,255,0.05))',
    border: '1px solid var(--border)',
  };

  return (
    <Card className="glass-card">
      <CardContent className="p-4 space-y-5">
        <h3 className="font-bold text-sm flex items-center gap-2">
          <User className="w-4 h-4 text-[var(--gold)]" />
          تنظیمات حساب کاربری
        </h3>

        {/* --- Change name --- */}
        <div>
          <p className="text-xs font-bold mb-2">تغییر نام نمایشی</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={30}
              placeholder="نام و نام خانوادگی"
              className="flex-1 h-10 px-3 rounded-xl text-sm outline-none focus:border-[var(--gold)] transition-colors"
              style={fieldStyle}
              dir="rtl"
            />
            <Button
              size="sm"
              onClick={saveName}
              disabled={savingName || name.trim() === currentName}
              className="h-10 px-4 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] shrink-0"
            >
              <Save className="w-3.5 h-3.5 ml-1" />
              {savingName ? '...' : 'ذخیره'}
            </Button>
          </div>
          {nameMsg && (
            <p className={`text-[11px] mt-1.5 flex items-center gap-1 ${nameMsg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>
              <AlertCircle className="w-3 h-3" />{nameMsg.text}
            </p>
          )}
        </div>

        {/* --- Change password --- */}
        <div className="pt-4 border-t border-border">
          <p className="text-xs font-bold mb-2 flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[var(--gold)]" />
            تغییر رمز عبور
          </p>
          <div className="space-y-2">
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="رمز عبور فعلی"
              maxLength={72}
              className="w-full h-10 px-3 rounded-xl text-sm outline-none focus:border-[var(--gold)] transition-colors"
              style={fieldStyle}
              dir="ltr"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="رمز عبور جدید"
                minLength={8}
                maxLength={72}
                className="w-full h-10 px-3 rounded-xl text-sm outline-none focus:border-[var(--gold)] transition-colors"
                style={fieldStyle}
                dir="ltr"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="تکرار رمز جدید"
                maxLength={72}
                className="w-full h-10 px-3 rounded-xl text-sm outline-none focus:border-[var(--gold)] transition-colors"
                style={fieldStyle}
                dir="ltr"
              />
            </div>
          </div>
          {passMsg && (
            <p className={`text-[11px] mt-1.5 flex items-center gap-1 ${passMsg.ok ? 'text-emerald-500' : 'text-rose-500'}`}>
              <AlertCircle className="w-3 h-3" />{passMsg.text}
            </p>
          )}
          <Button
            size="sm"
            onClick={savePassword}
            disabled={savingPass || !newPassword}
            className="mt-2.5 w-full h-10 bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)]"
          >
            <KeyRound className="w-3.5 h-3.5 ml-1" />
            {savingPass ? 'در حال ذخیره...' : 'تغییر رمز عبور'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ===== Sound & Effects Settings Card =====
function SoundAndEffectsSettings() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundVolume, setSoundVolume] = useState(0.4);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    // Load from localStorage
    try {
      const s = localStorage.getItem('vakilo:soundEnabled');
      if (s !== null) setSoundEnabled(s === 'true');
      const v = localStorage.getItem('vakilo:soundVolume');
      if (v !== null) setSoundVolume(parseFloat(v));
      const vib = localStorage.getItem('vakilo:vibrationEnabled');
      if (vib !== null) setVibrationEnabled(vib === 'true');
      const rm = localStorage.getItem('vakilo:reducedMotion');
      if (rm !== null) setReducedMotion(rm === 'true');
    } catch {}
  }, []);

  const handleSoundToggle = async (enabled: boolean) => {
    setSoundEnabled(enabled);
    setSoundEnabled(enabled); // for SoundManager
    if (typeof window !== 'undefined') {
      localStorage.setItem('vakilo:soundEnabled', String(enabled));
    }
    // Sync with server
    try {
      await fetch('/api/gamification/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ soundEnabled: enabled }),
      });
    } catch {}
  };

  const handleVolumeChange = (vol: number) => {
    setSoundVolume(vol);
    if (typeof window !== 'undefined') {
      localStorage.setItem('vakilo:soundVolume', String(vol));
      // Update Howler volume
      const { Howler } = require('howler');
      Howler.volume(vol);
    }
  };

  const handleVibrationToggle = async (enabled: boolean) => {
    setVibrationEnabled(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem('vakilo:vibrationEnabled', String(enabled));
    }
    try {
      await fetch('/api/gamification/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vibrationEnabled: enabled }),
      });
    } catch {}
  };

  const handleReducedMotionToggle = (enabled: boolean) => {
    setReducedMotion(enabled);
    if (typeof window !== 'undefined') {
      localStorage.setItem('vakilo:reducedMotion', String(enabled));
    }
  };

  return (
    <Card className="glass-card">
      <CardContent className="p-4">
        <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-[var(--gold)]" />
          تنظیمات صدا و جلوه‌ها
        </h3>

        {/* Sound toggle */}
        <div className="flex items-center justify-between py-2">
          <div>
            <p className="text-sm font-medium">صدا</p>
            <p className="text-[11px] text-muted-foreground">پخش جلوه‌های صوتی</p>
          </div>
          <ToggleSwitch checked={soundEnabled} onChange={handleSoundToggle} />
        </div>

        {/* Volume slider */}
        {soundEnabled && (
          <div className="py-2">
            <div className="flex items-center justify-between mb-1.5">
              <p className="text-sm font-medium">حجم صدا</p>
              <span className="text-xs text-muted-foreground tabular-nums">{toFaDigits(Math.round(soundVolume * 100))}٪</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={soundVolume}
              onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
              className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer accent-[var(--gold)]"
            />
          </div>
        )}

        {/* Vibration toggle */}
        <div className="flex items-center justify-between py-2 border-t border-border mt-2">
          <div>
            <p className="text-sm font-medium">لرزش</p>
            <p className="text-[11px] text-muted-foreground">واکنش لرزشی دستگاه</p>
          </div>
          <ToggleSwitch checked={vibrationEnabled} onChange={handleVibrationToggle} />
        </div>

        {/* Reduced motion */}
        <div className="flex items-center justify-between py-2 border-t border-border">
          <div>
            <p className="text-sm font-medium">حالت کم‌جلوه</p>
            <p className="text-[11px] text-muted-foreground">برای گوشی‌های ضعیف — انیمیشن‌ها و confetti غیرفعال می‌شوند</p>
          </div>
          <ToggleSwitch checked={reducedMotion} onChange={handleReducedMotionToggle} />
        </div>

        {/* Test buttons */}
        <div className="flex gap-2 mt-3 pt-3 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              import('@/lib/sound').then(({ play }) => play('correct'));
            }}
          >
            <Volume2 className="w-3 h-3 ml-1" /> تست صدا
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => {
              if (navigator.vibrate) navigator.vibrate([20, 30, 20]);
            }}
          >
            <Smartphone className="w-3 h-3 ml-1" /> تست لرزش
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-[var(--gold)]' : 'bg-muted'}`}
    >
      {/* v13: حرکت با transform به‌جای left — بدون چیدمان‌ریزی (INP) */}
      <span
        className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200"
        style={{ transform: checked ? 'translateX(20px)' : 'translateX(0)' }}
      />
    </button>
  );
}
