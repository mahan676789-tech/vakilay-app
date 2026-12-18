'use client';

/**
 * وکیلو — فروشگاه ترازو (ترکیب دستاورد و فروشگاه)
 * ---------------------------------------------------------------------------
 * دیگر خرید با سکه نیست: هر قلم (جنس ترازو / مدل / افکت / اکسسوری) با رسیدن
 * ایکس‌پی به آستانه‌ی خودش «به صورت خودکار» قفل‌گشایی می‌شود — عین یک دستاورد.
 * کاربر فقط انتخاب می‌کند کدام‌یک فعال باشد؛ انتخاب روی پروفایل می‌نشیند و
 * ایستگاه‌های همین نردبان روی جاده پیشرفت سه‌بعدی دیده می‌شوند.
 */

import { useEffect, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Sparkles, Lock, Check, Zap, Gift } from 'lucide-react';
import { ScaleTierIcon, TIER_COLORS, SCALE_TIERS, SCALE_SHAPES, SCALE_EFFECTS } from './scale-mascot';
import { ScrollReveal } from './scroll-reveal';
import { feedback } from '@/lib/sound';
import { toFaDigits } from '@/lib/icons';
import {
  SCALE_LADDER, unlockedIds, nextUnlock,
  getEquipped, saveEquipped, normalizeEquipped, type EquippedScale,
} from '@/lib/scale-unlocks';

/** انیمیشن فنری نرم سایت — همه کارت‌های فروشگاه */
const SPRING_LIFT = { whileHover: { y: -4 }, transition: { type: 'spring' as const, stiffness: 300 } };

const ADDON_META: Record<string, { icon: string }> = {
  'judge-robe': { icon: 'robe' },
  'law-book': { icon: 'book' },
  'gavel': { icon: 'gavel' },
  'papers': { icon: 'papers' },
  'golden-base': { icon: 'base' },
  'laurel': { icon: 'laurel' },
};

export function AvatarShop() {
  const [xp, setXp] = useState<number | null>(null);
  const [equipped, setEquipped] = useState<EquippedScale | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const state = await fetch('/api/gamification/state').then(r => r.json()).catch(() => null);
      const userXp = state?.xp ?? 0;
      setXp(userXp);
      setEquipped(normalizeEquipped(getEquipped(), userXp));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const ids = xp === null ? new Set<string>() : unlockedIds(xp);
  const unlocked = (ladderId: string) => ids.has(ladderId);
  const ladderItem = (ladderId: string) => SCALE_LADDER.find(it => it.id === ladderId);
  const next = xp === null ? null : nextUnlock(xp);

  const applyEquip = (patch: Partial<EquippedScale>) => {
    if (!equipped) return;
    const nextEq = { ...equipped, ...patch };
    setEquipped(nextEq);
    saveEquipped(nextEq);
    try { feedback('tap'); } catch {}
  };

  const equipTier = (tier: string) => {
    if (!unlocked(`tier-${tier}`)) {
      const it = ladderItem(`tier-${tier}`);
      toast.error(`در ${toFaDigits(it?.xp ?? 0)} ایکس‌پی باز می‌شود`);
      return;
    }
    if (equipped?.tier === tier) return;
    applyEquip({ tier });
    toast.success(`${TIER_COLORS[tier].label} فعال شد`);
  };

  const equipShape = (shape: string) => {
    if (!unlocked(`shape-${shape}`)) {
      const it = ladderItem(`shape-${shape}`);
      toast.error(`در ${toFaDigits(it?.xp ?? 0)} ایکس‌پی باز می‌شود`);
      return;
    }
    if (equipped?.shape === shape) return;
    applyEquip({ shape });
    toast.success(`مدل ${SCALE_SHAPES.find(s => s.id === shape)?.name} فعال شد`);
  };

  const equipEffect = (effect: string) => {
    if (!unlocked(`effect-${effect}`)) {
      const it = ladderItem(`effect-${effect}`);
      toast.error(`در ${toFaDigits(it?.xp ?? 0)} ایکس‌پی باز می‌شود`);
      return;
    }
    if (equipped?.effect === effect) return;
    applyEquip({ effect });
    toast.success(`${SCALE_EFFECTS.find(s => s.id === effect)?.name} فعال شد`);
  };

  const toggleAddon = (addonId: string) => {
    if (!equipped) return;
    if (!unlocked(`addon-${addonId}`)) {
      const it = ladderItem(`addon-${addonId}`);
      toast.error(`در ${toFaDigits(it?.xp ?? 0)} ایکس‌پی باز می‌شود`);
      return;
    }
    const isOn = equipped.addons.includes(addonId);
    applyEquip({
      addons: isOn ? equipped.addons.filter(a => a !== addonId) : [...equipped.addons, addonId],
    });
    toast.success(isOn ? 'اکسسوری غیرفعال شد' : 'اکسسوری فعال شد');
  };

  if (loading || xp === null || !equipped) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-16 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const shapeName = SCALE_SHAPES.find(s => s.id === equipped.shape)?.name ?? '';
  const nextPrevXp = next ? SCALE_LADDER.filter(it => it.xp <= xp).slice(-1)[0]?.xp ?? 0 : 0;
  const nextFrac = next ? Math.max(0.02, Math.min(1, (xp - nextPrevXp) / Math.max(1, next.xp - nextPrevXp))) : 1;

  return (
    <div className="space-y-5">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center"
            style={{ background: 'var(--grad-gold)', color: 'var(--navy)', boxShadow: 'var(--shadow-gold)' }}>
            <Sparkles className="w-6 h-6" strokeWidth={2.5} />
          </div>
          <div className="flex-1">
            <h1 className="text-xl sm:text-2xl font-extrabold">فروشگاه ترازو</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">با پیشرفتت، ترازو و اکسسوری‌ها خودکار باز می‌شوند</p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-card border border-border">
            <Zap className="w-4 h-4 text-[var(--gold)]" />
            <span className="font-bold tabular-nums">{toFaDigits(xp)}</span>
            <span className="text-[10px] text-muted-foreground">XP</span>
          </div>
        </header>
      </ScrollReveal>

      {/* Preview of equipped scale */}
      <ScrollReveal type="up" delay={100}>
        <Card className="relative overflow-hidden border-0 text-white" style={{
          background: 'linear-gradient(135deg, #161619 0%, #09090B 100%)',
          border: '1px solid var(--border-gold)',
        }}>
          <CardContent className="p-6 sm:p-8 text-center">
            <p className="text-[var(--gold-light)] text-xs mb-1 tracking-wider">ترازوی فعلی تو</p>
            <h2 className="text-lg font-bold mb-1">{TIER_COLORS[equipped.tier].label}</h2>
            <p className="text-[11px] text-white/50 mb-4">مدل {shapeName}</p>
            <div className="flex justify-center mb-4">
              <motion.div
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              >
                <ScaleTierIcon tier={equipped.tier} shape={equipped.shape} effect={equipped.effect} addons={equipped.addons} size={130} />
              </motion.div>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {equipped.effect !== 'none' && (
                <Badge className="bg-[var(--gold)]/20 text-[var(--gold-light)] text-[10px]">
                  افکت: {SCALE_EFFECTS.find(e => e.id === equipped.effect)?.name}
                </Badge>
              )}
              {equipped.addons.length === 0 ? (
                equipped.effect === 'none' && (
                  <span className="text-xs text-white/50">بدون اکسسوری</span>
                )
              ) : (
                equipped.addons.map(id => {
                  const item = ladderItem(`addon-${id}`);
                  return item ? (
                    <Badge key={id} className="bg-[var(--gold)]/20 text-[var(--gold-light)] text-[10px]">
                      {item.title}
                    </Badge>
                  ) : null;
                })
              )}
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Next unlock progress */}
      {next ? (
        <ScrollReveal type="up" delay={150}>
          <div className="rounded-2xl p-4" style={{ background: 'var(--card)', border: '1px solid var(--border-gold)' }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)', border: '1px solid var(--border-gold)' }}>
                <Gift className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-extrabold truncate">هدیه بعدی: {next.title}</p>
                <p className="text-[10px] text-muted-foreground tabular-nums">
                  {toFaDigits(next.xp - xp)} ایکس‌پی تا قفل‌گشایی خودکار
                </p>
              </div>
              <span className="text-[11px] font-extrabold tabular-nums shrink-0" style={{ color: 'var(--gold)' }}>
                {toFaDigits(Math.round(nextFrac * 100))}٪
              </span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700 relative" style={{ width: `${Math.max(2, nextFrac * 100)}%`, background: 'var(--grad-xp)' }}>
                <div className="absolute inset-0 shimmer" />
              </div>
            </div>
          </div>
        </ScrollReveal>
      ) : (
        <ScrollReveal type="up" delay={150}>
          <div className="rounded-2xl p-4 text-center" style={{ background: 'var(--grad-gold-soft)', border: '1px solid var(--border-gold)' }}>
            <p className="text-xs font-extrabold" style={{ color: 'var(--gold-dark)' }}>
              آفرین! همه اقلام ترازو قفل‌گشایی شد — تو ترازوی کامل وکیلو را داری
            </p>
          </div>
        </ScrollReveal>
      )}

      {/* Scale tiers */}
      <ScrollReveal type="up" delay={200}>
        <div className="space-y-2">
          <h2 className="text-sm font-bold px-1 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full" style={{ background: 'var(--grad-gold)' }} />
            جنس ترازو
          </h2>
          <p className="text-xs text-muted-foreground px-1 mb-3">
            از چوب تا الماس — هرچه ایکس‌پی‌ات بالاتر برود، ترازوت باشکوه‌تر می‌شود
          </p>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {SCALE_TIERS.map(tier => {
              const colors = TIER_COLORS[tier];
              const item = ladderItem(`tier-${tier}`)!;
              const isUnlocked = unlocked(item.id);
              const isActive = equipped.tier === tier;
              return (
                <motion.button
                  key={tier}
                  {...SPRING_LIFT}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => equipTier(tier)}
                  className="relative rounded-2xl p-3 sm:p-4"
                  style={{
                    background: isActive ? 'linear-gradient(135deg, var(--gold) 0%, var(--gold-dark) 100%)' : 'var(--card)',
                    border: isActive ? '1px solid var(--gold-dark)' : '1px solid var(--border)',
                    color: isActive ? 'var(--navy)' : 'var(--foreground)',
                    opacity: !isUnlocked && !isActive ? 0.62 : 1,
                  }}
                >
                  {isActive && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--navy)] flex items-center justify-center">
                      <Check className="w-3 h-3 text-[var(--gold)]" strokeWidth={3} />
                    </div>
                  )}
                  {!isUnlocked && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/40 flex items-center justify-center">
                      <Lock className="w-3 h-3 text-white/70" />
                    </div>
                  )}
                  <div className="flex justify-center mb-2">
                    <ScaleTierIcon tier={tier} size={48} animate={false} />
                  </div>
                  <p className="text-xs font-bold text-center mb-1">{colors.label}</p>
                  <p className="text-[10px] text-center tabular-nums" style={{
                    color: isActive ? 'var(--navy)' : isUnlocked ? 'var(--gold)' : 'var(--muted-foreground)',
                  }}>
                    {isActive ? 'فعال' : isUnlocked ? 'انتخاب' : `${toFaDigits(item.xp)} XP`}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      {/* Shapes */}
      <ScrollReveal type="up" delay={250}>
        <div className="space-y-2">
          <h2 className="text-sm font-bold px-1 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full" style={{ background: 'var(--grad-gold)' }} />
            مدل ترازو
          </h2>
          <p className="text-xs text-muted-foreground px-1 mb-3">شکل و سبک ترازوی خودت را انتخاب کن</p>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {SCALE_SHAPES.map(shape => {
              const item = ladderItem(`shape-${shape.id}`)!;
              const isUnlocked = unlocked(item.id);
              const isActive = equipped.shape === shape.id;
              return (
                <motion.button
                  key={shape.id}
                  {...SPRING_LIFT}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => equipShape(shape.id)}
                  className="relative rounded-2xl p-3"
                  style={{
                    background: isActive ? 'linear-gradient(135deg, var(--gold) 0%, var(--gold-dark) 100%)' : 'var(--card)',
                    border: isActive ? '1px solid var(--gold-dark)' : '1px solid var(--border)',
                    color: isActive ? 'var(--navy)' : 'var(--foreground)',
                    opacity: !isUnlocked && !isActive ? 0.62 : 1,
                  }}
                >
                  {isActive && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--navy)] flex items-center justify-center">
                      <Check className="w-3 h-3 text-[var(--gold)]" strokeWidth={3} />
                    </div>
                  )}
                  {!isUnlocked && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/40 flex items-center justify-center">
                      <Lock className="w-3 h-3 text-white/70" />
                    </div>
                  )}
                  <div className="flex justify-center mb-2">
                    <ScaleTierIcon tier={equipped.tier} shape={shape.id} size={44} animate={false} />
                  </div>
                  <p className="text-xs font-bold text-center mb-1">{shape.name}</p>
                  <p className="text-[10px] text-center tabular-nums" style={{
                    color: isActive ? 'var(--navy)' : isUnlocked ? 'var(--gold)' : 'var(--muted-foreground)',
                  }}>
                    {isActive ? 'فعال' : isUnlocked ? 'انتخاب' : `${toFaDigits(item.xp)} XP`}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      {/* Effects */}
      <ScrollReveal type="up" delay={300}>
        <div className="space-y-2">
          <h2 className="text-sm font-bold px-1 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full" style={{ background: 'var(--grad-gold)' }} />
            افکت‌ها
          </h2>
          <p className="text-xs text-muted-foreground px-1 mb-3">جلوه‌های نورانی دور ترازو</p>
          <div className="grid grid-cols-4 gap-2">
            {SCALE_EFFECTS.map(effect => {
              const item = ladderItem(`effect-${effect.id}`)!;
              const isUnlocked = unlocked(item.id);
              const isActive = equipped.effect === effect.id;
              return (
                <motion.button
                  key={effect.id}
                  {...SPRING_LIFT}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => equipEffect(effect.id)}
                  className="relative rounded-2xl p-2.5"
                  style={{
                    background: isActive ? 'linear-gradient(135deg, var(--gold) 0%, var(--gold-dark) 100%)' : 'var(--card)',
                    border: isActive ? '1px solid var(--gold-dark)' : '1px solid var(--border)',
                    color: isActive ? 'var(--navy)' : 'var(--foreground)',
                    opacity: !isUnlocked && !isActive ? 0.62 : 1,
                  }}
                >
                  {isActive && (
                    <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--navy)] flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-[var(--gold)]" strokeWidth={3} />
                    </div>
                  )}
                  {!isUnlocked && (
                    <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-black/40 flex items-center justify-center">
                      <Lock className="w-2.5 h-2.5 text-white/70" />
                    </div>
                  )}
                  <div className="flex justify-center mb-1.5">
                    <ScaleTierIcon tier={equipped.tier} effect={effect.id} size={40} animate={false} />
                  </div>
                  <p className="text-[10px] font-bold text-center mb-0.5 leading-3">{effect.name}</p>
                  <p className="text-[9px] text-center tabular-nums" style={{
                    color: isActive ? 'var(--navy)' : isUnlocked ? 'var(--gold)' : 'var(--muted-foreground)',
                  }}>
                    {isActive ? 'فعال' : isUnlocked ? 'انتخاب' : `${toFaDigits(item.xp)} XP`}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      {/* Addons */}
      <ScrollReveal type="up" delay={350}>
        <div className="space-y-2">
          <h2 className="text-sm font-bold px-1 flex items-center gap-2">
            <span className="w-1 h-4 rounded-full" style={{ background: 'var(--grad-gold)' }} />
            اکسسوری‌ها
          </h2>
          <p className="text-xs text-muted-foreground px-1 mb-3">اکسسوری‌های حقوقی که با پیشرفت هدیه می‌گیرند</p>
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            {SCALE_LADDER.filter(it => it.kind === 'addon').map(item => {
              const addonId = item.refId;
              const isUnlocked = unlocked(item.id);
              const isActive = equipped.addons.includes(addonId);
              return (
                <motion.button
                  key={item.id}
                  {...SPRING_LIFT}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => toggleAddon(addonId)}
                  className="relative text-right rounded-2xl p-3"
                  style={{
                    background: isActive ? 'linear-gradient(135deg, rgba(183,166,246,0.14) 0%, rgba(108,86,201,0.08) 100%)' : 'var(--card)',
                    border: isActive ? '1px solid var(--border-gold)' : '1px solid var(--border)',
                    opacity: !isUnlocked ? 0.62 : 1,
                  }}
                >
                  {isActive && (
                    <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[var(--gold)] flex items-center justify-center">
                      <Check className="w-3 h-3 text-[var(--navy)]" strokeWidth={3} />
                    </div>
                  )}
                  {!isUnlocked && (
                    <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/40 flex items-center justify-center">
                      <Lock className="w-3 h-3 text-white/70" />
                    </div>
                  )}
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-2"
                    style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                    <AddonIcon type={ADDON_META[addonId]?.icon ?? 'sparkle'} />
                  </div>
                  <p className="text-xs font-bold mb-0.5">{item.title}</p>
                  <p className="text-[10px] text-muted-foreground mb-1.5 leading-4">{item.desc}</p>
                  <p className="text-[11px] font-bold tabular-nums" style={{
                    color: isActive ? 'var(--gold)' : isUnlocked ? 'var(--muted-foreground)' : 'var(--gold)',
                  }}>
                    {isActive ? 'فعال' : isUnlocked ? 'انتخاب' : `${toFaDigits(item.xp)} XP`}
                  </p>
                </motion.button>
              );
            })}
          </div>
        </div>
      </ScrollReveal>

      <p className="text-center text-[10px] text-muted-foreground pt-2">
        با مطالعه درس‌نامه و آزمون ایکس‌پی جمع کن — قلم‌های جدید خودکار به ترازوت اضافه می‌شوند
      </p>
    </div>
  );
}

function AddonIcon({ type }: { type: string }) {
  switch (type) {
    case 'robe':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <path d="M12 2 L8 6 L8 20 L10 22 L14 22 L16 20 L16 6 Z" />
          <rect x="11" y="6" width="2" height="16" fill="rgba(0,0,0,0.2)" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <path d="M4 4 L20 4 L20 20 L4 20 Z M12 4 L12 20" stroke="currentColor" strokeWidth="1" fill="none" />
          <rect x="4" y="4" width="16" height="2" />
        </svg>
      );
    case 'gavel':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <rect x="4" y="8" width="12" height="6" rx="1" transform="rotate(-30 10 11)" />
          <rect x="14" y="14" width="2" height="8" transform="rotate(-30 15 18)" />
        </svg>
      );
    case 'papers':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <rect x="6" y="3" width="12" height="16" rx="1" />
          <line x1="9" y1="7" x2="15" y2="7" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
          <line x1="9" y1="10" x2="15" y2="10" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
          <line x1="9" y1="13" x2="13" y2="13" stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
        </svg>
      );
    case 'base':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <ellipse cx="12" cy="18" rx="8" ry="2" />
          <rect x="9" y="10" width="6" height="8" />
          <ellipse cx="12" cy="10" rx="4" ry="1.5" />
        </svg>
      );
    case 'laurel':
      return (
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
          <path d="M12 4 Q6 8 6 14 Q6 18 12 20 Q18 18 18 14 Q18 8 12 4 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <ellipse cx="8" cy="10" rx="1.5" ry="3" transform="rotate(-30 8 10)" />
          <ellipse cx="16" cy="10" rx="1.5" ry="3" transform="rotate(30 16 10)" />
          <ellipse cx="7" cy="14" rx="1.5" ry="2.5" transform="rotate(-20 7 14)" />
          <ellipse cx="17" cy="14" rx="1.5" ry="2.5" transform="rotate(20 17 14)" />
        </svg>
      );
    default:
      return <Sparkles className="w-5 h-5" />;
  }
}
