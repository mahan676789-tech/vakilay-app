'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Medal, Lock, CheckCircle2, Trophy, Crown, Gem, Award } from 'lucide-react';
import { getIcon, getColor, formatRelativeTime, toFaDigits, TIER_LABELS } from '@/lib/icons';

interface Achievement {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  tier: string;
  requirement: string;
  requirementValue: number;
  xpReward: number;
  earnedAt: string | null;
  isEarned: boolean;
}

interface AchievementsData {
  badges: Achievement[];
  totalEarned: number;
  totalBadges: number;
}

const TIER_ORDER = ['bronze', 'silver', 'gold', 'platinum'];
const TIER_ICONS: Record<string, React.ElementType> = {
  bronze: Medal,
  silver: Award,
  gold: Trophy,
  platinum: Crown,
};

export function AchievementsView() {
  const [data, setData] = useState<AchievementsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTier, setSelectedTier] = useState<string>('all');

  useEffect(() => {
    let active = true;
    fetch('/api/achievements')
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  const filteredBadges = selectedTier === 'all'
    ? data.badges
    : data.badges.filter((b) => b.tier === selectedTier);

  // Group by tier
  const byTier = TIER_ORDER.map((tier) => ({
    tier,
    badges: filteredBadges.filter((b) => b.tier === tier),
  })).filter((g) => g.badges.length > 0);

  const progressPercent = data.totalBadges > 0 ? (data.totalEarned / data.totalBadges) * 100 : 0;

  // Tier counts
  const tierCounts = TIER_ORDER.map((tier) => {
    const total = data.badges.filter((b) => b.tier === tier).length;
    const earned = data.badges.filter((b) => b.tier === tier && b.isEarned).length;
    return { tier, total, earned };
  });

  return (
    <div className="space-y-6 sm:space-y-7">
      <header className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
          <Medal className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">دستاوردها</h1>
          <p className="text-sm text-muted-foreground">
            {toFaDigits(data.totalEarned)} از {toFaDigits(data.totalBadges)} نشان کسب شده
          </p>
        </div>
      </header>

      {/* Overall progress */}
      <Card className="bg-gradient-to-l from-amber-50 to-orange-50 dark:from-amber-950/20 dark:to-orange-950/20 border-amber-200 dark:border-amber-500/30">
        <CardContent className="p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              پیشرفت کلی
            </h3>
            <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
              {toFaDigits(Math.round(progressPercent))}٪
            </span>
          </div>
          <Progress value={progressPercent} className="h-2.5" />

          {/* Tier breakdown */}
          <div className="mt-4 grid grid-cols-4 gap-2">
            {tierCounts.map((t) => {
              const TierIcon = TIER_ICONS[t.tier];
              const tierLabel = TIER_LABELS[t.tier];
              return (
                <button
                  key={t.tier}
                  onClick={() => setSelectedTier(selectedTier === t.tier ? 'all' : t.tier)}
                  className={`p-2 rounded-lg text-center transition-all border spring-lift ${
                    selectedTier === t.tier
                      ? 'border-primary bg-primary/5'
                      : 'border-transparent hover:bg-muted/50'
                  }`}
                >
                  <TierIcon className={`w-5 h-5 mx-auto mb-1 bg-gradient-to-br ${tierLabel.gradient} text-white p-0.5 rounded`} style={{ maskImage: 'none' }} />
                  <p className="text-[10px] font-medium">{tierLabel.label}</p>
                  <p className="text-xs font-bold tabular-nums">
                    {toFaDigits(t.earned)} / {toFaDigits(t.total)}
                  </p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Filter chips */}
      <div className="flex items-center gap-2 flex-wrap">
        <FilterChip
          active={selectedTier === 'all'}
          onClick={() => setSelectedTier('all')}
          label="همه"
          count={data.badges.length}
        />
        {TIER_ORDER.map((tier) => {
          const count = data.badges.filter((b) => b.tier === tier).length;
          if (count === 0) return null;
          return (
            <FilterChip
              key={tier}
              active={selectedTier === tier}
              onClick={() => setSelectedTier(tier)}
              label={TIER_LABELS[tier].label}
              count={count}
            />
          );
        })}
      </div>

      {/* Badges by tier */}
      {byTier.map((group) => {
        const TierIcon = TIER_ICONS[group.tier];
        const tierLabel = TIER_LABELS[group.tier];
        return (
          <div key={group.tier}>
            <h2 className="text-lg font-bold mb-3 flex items-center gap-2">
              <TierIcon className={`w-5 h-5 bg-gradient-to-br ${tierLabel.gradient} text-white p-0.5 rounded`} />
              نشان‌های {tierLabel.label}
              <Badge variant="outline" className="text-[10px]">
                {toFaDigits(group.badges.filter((b) => b.isEarned).length)} / {toFaDigits(group.badges.length)}
              </Badge>
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {group.badges.map((b) => {
                const Icon = getIcon(b.icon);
                const color = getColor(b.color);
                return (
                  <Card
                    key={b.id}
                    className={`card-lift overflow-hidden transition-all ${
                      b.isEarned
                        ? 'border-[var(--gold)]/30 hover:border-[var(--gold)]'
                        : 'opacity-70 hover:opacity-90'
                    }`}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-start gap-3">
                        <div className={`relative w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                          b.isEarned ? `${color.bg} text-white shadow-lg pop-in` : 'bg-muted text-muted-foreground'
                        }`}>
                          <Icon className="w-7 h-7" />
                          {b.isEarned && (
                            <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center bg-gradient-to-br ${tierLabel.gradient} text-white border-2 border-background`}>
                              <TierIcon className="w-3 h-3" />
                            </div>
                          )}
                          {!b.isEarned && (
                            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-muted-foreground text-background flex items-center justify-center">
                              <Lock className="w-3 h-3" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-sm mb-1">{b.title}</h3>
                          <p className="text-xs text-muted-foreground leading-6 mb-2">{b.description}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant="outline" className={`text-[10px] ${tierLabel.class}`}>
                              {tierLabel.label}
                            </Badge>
                            {b.isEarned ? (
                              <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-300">
                                <CheckCircle2 className="w-3 h-3 ml-1" />
                                {b.earnedAt ? formatRelativeTime(b.earnedAt) : 'کسب شده'}
                              </Badge>
                            ) : (
                              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                <Gem className="w-3 h-3" />
                                +{toFaDigits(b.xpReward)} امتیاز
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        );
      })}

      <Card className="bg-muted/30">
        <CardContent className="p-5 text-center">
          <p className="text-sm text-muted-foreground leading-7">
            برای کسب نشان‌های پلاتینی، باید به سطح ۲۰ برسید یا ۱۰۰ روز پیاپی فعال باشید.
            هر نشان پلاتینی ۵۰۰ امتیاز اضافه دارد!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function FilterChip({
  active, onClick, label, count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/70'
      }`}
    >
      {label} ({toFaDigits(count)})
    </button>
  );
}
