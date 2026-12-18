'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Trophy, Crown, ArrowUp, ArrowDown, Clock, User } from 'lucide-react';
import { toFaDigits } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';
import { CompositeAvatar, type AvatarLayer } from './composite-avatar';

// Mini composite avatar for league ranking
function UserMiniAvatar() {
  const [avatarState, setAvatarState] = useState<any>(null);
  useEffect(() => {
    fetch('/api/avatar/state')
      .then(r => r.json())
      .then(d => setAvatarState(d))
      .catch(() => {});
  }, []);
  if (!avatarState?.equipped) {
    return <div className="w-full h-full bg-muted flex items-center justify-center text-[var(--gold)] font-bold">ش</div>;
  }
  return (
    <CompositeAvatar
      background={avatarState.equipped.background as AvatarLayer}
      body={avatarState.equipped.body as AvatarLayer}
      outfit={avatarState.equipped.outfit as AvatarLayer}
      accessory={avatarState.equipped.accessory as AvatarLayer}
      size={32}
    />
  );
}

interface LeagueState {
  tier: string;
  tierLabel: string;
  tierColor: { bg: string; text: string; gradient: string };
  nextTier: string | null;
  weekNumber: number;
  year: number;
  members: Array<{
    userId: string;
    name: string;
    avatar: string | null;
    level: number;
    xpEarned: number;
    isBot: boolean;
  }>;
  userRank: number;
  userXpEarned: number;
  promotionZone: string[];
  demotionZone: string[];
  promotionCount: number;
  demotionCount: number;
  daysLeft: number;
  hoursLeft: number;
}

export function LeagueView() {
  const [state, setState] = useState<LeagueState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/gamification/league')
      .then(r => r.json())
      .then(d => setState(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !state) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${state.tierColor.gradient} text-white flex items-center justify-center shadow-lg`}>
            <Trophy className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">لیگ {state.tierLabel}</h1>
            <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {state.daysLeft > 0 ? `${toFaDigits(state.daysLeft)} روز و ${toFaDigits(state.hoursLeft)} ساعت` : `${toFaDigits(state.hoursLeft)} ساعت`} تا پایان هفته
            </p>
          </div>
        </header>
      </ScrollReveal>

      {/* League tier info */}
      <ScrollReveal type="up" delay={50}>
        <Card className={`glass-card border-2 ${state.tierColor.text.replace('text-', 'border-')}/30`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground mb-1">رتبه شما</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold gold-shine">#{toFaDigits(state.userRank)}</span>
                  <span className="text-xs text-muted-foreground">از {toFaDigits(state.members.length)}</span>
                </div>
              </div>
              <div className="text-left">
                <p className="text-xs text-muted-foreground mb-1">XP این هفته</p>
                <span className="text-2xl font-bold text-[var(--gold)] tabular-nums">{toFaDigits(state.userXpEarned)}</span>
              </div>
            </div>

            {/* Zones legend */}
            <div className="flex items-center justify-center gap-4 mt-3 pt-3 border-t border-border text-[10px]">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-muted-foreground">ناحیه صعود ({toFaDigits(state.promotionCount)} نفر اول)</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="text-muted-foreground">ناحیه سقوط ({toFaDigits(state.demotionCount)} نفر آخر)</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Ranking table */}
      <ScrollReveal type="up" delay={100}>
        <Card className="glass-card">
          <CardContent className="p-3">
            <div className="space-y-1">
              {state.members.map((member, idx) => {
                const rank = idx + 1;
                const isUser = member.userId === state.members[state.userRank - 1]?.userId && !member.isBot;
                // Better: isUser should be based on whether this is the actual user (not bot)
                const isRealUser = !member.isBot;
                const inPromotion = rank <= state.promotionCount;
                const inDemotion = rank > state.members.length - state.demotionCount;

                return (
                  <motion.div
                    key={`${member.userId}-${idx}`}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className={`flex items-center gap-2 p-2 rounded-xl transition-colors ${
                      isRealUser ? 'bg-[var(--gold)]/10 border border-[var(--gold)]/30' : 'hover:bg-muted/40'
                    }`}
                  >
                    {/* Rank */}
                    <div className={`w-7 text-center text-sm font-bold ${
                      rank === 1 ? 'text-amber-400' :
                      rank === 2 ? 'text-slate-300' :
                      rank === 3 ? 'text-orange-400' :
                      inPromotion ? 'text-emerald-400' :
                      inDemotion ? 'text-rose-400' : 'text-muted-foreground'
                    }`}>
                      {rank === 1 && <Crown className="w-4 h-4 mx-auto" />}
                      {rank !== 1 && toFaDigits(rank)}
                    </div>

                    {/* Avatar */}
                    {isRealUser ? (
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0">
                        <UserMiniAvatar />
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-base shrink-0">
                        {member.avatar || <User className="w-5 h-5" />}
                      </div>
                    )}

                    {/* Name + level */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-medium truncate ${isRealUser ? 'text-[var(--gold)]' : ''}`}>
                        {member.name} {isRealUser && <span className="text-[10px] text-muted-foreground">(شما)</span>}
                      </p>
                      <p className="text-[10px] text-muted-foreground">سطح {toFaDigits(member.level)}</p>
                    </div>

                    {/* XP */}
                    <span className="text-sm font-bold tabular-nums text-[var(--gold)]">
                      {toFaDigits(member.xpEarned)}
                    </span>

                    {/* Zone indicator */}
                    {inPromotion && <ArrowUp className="w-3 h-3 text-emerald-400 shrink-0" />}
                    {inDemotion && <ArrowDown className="w-3 h-3 text-rose-400 shrink-0" />}
                  </motion.div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Promotion/Demotion info */}
      <ScrollReveal type="up" delay={150}>
        <Card className="glass-card">
          <CardContent className="p-3">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-2">
                <p className="text-[10px] text-emerald-400 mb-0.5">صعود به</p>
                <p className="text-sm font-bold text-emerald-300">
                  {state.nextTier ? `لیگ بعدی` : 'بدون صعود'}
                </p>
              </div>
              <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-2">
                <p className="text-[10px] text-rose-400 mb-0.5">سقوط به</p>
                <p className="text-sm font-bold text-rose-300">
                  {state.tier !== 'bronze' ? 'لیگ قبل' : 'ثابت می‌ماند'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>
    </div>
  );
}
