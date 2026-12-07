'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Crown, Medal, Zap } from 'lucide-react';
import { toFaDigits } from '@/lib/icons';

interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  avatar?: string | null;
  xp: number;
  level: number;
  isUser: boolean;
}

export function LeaderboardView() {
  const [data, setData] = useState<{ leaderboard: LeaderboardEntry[]; userRank: number | null } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/leaderboard')
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 rounded-2xl" />
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      </div>
    );
  }

  const top3 = data.leaderboard.slice(0, 3);
  const rest = data.leaderboard.slice(3);
  const podiumOrder = [top3[1], top3[0], top3[2]].filter(Boolean);

  return (
    <div className="space-y-5">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
          <Trophy className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">رتبه‌بندی</h1>
          <p className="text-sm text-muted-foreground">
            {data.userRank != null ? `رتبه شما: ${toFaDigits(data.userRank)}` : 'بدون رتبه'}
          </p>
        </div>
      </header>

      {/* Podium */}
      {top3.length === 3 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end">
          {podiumOrder.map((entry, idx) => {
            const isUser = entry?.isUser;
            const isFirst = idx === 1;
            const isSecond = idx === 0;
            const isThird = idx === 2;
            const rank = isFirst ? 1 : isSecond ? 2 : 3;
            const height = isFirst ? 'h-40' : isSecond ? 'h-32' : 'h-28';
            const bg = isFirst
              ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-amber-950'
              : isSecond
                ? 'bg-gradient-to-br from-slate-300 to-slate-400 text-slate-900'
                : 'bg-gradient-to-br from-orange-400 to-amber-600 text-orange-50';
            const icon = isFirst ? Crown : Medal;

            const Icon = icon;
            return (
              <div key={entry.id} className="flex flex-col items-center gap-2">
                <div className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-full ${bg} flex items-center justify-center text-2xl sm:text-3xl font-bold shadow-xl border-4 border-background`}>
                  {entry.name.charAt(0)}
                  {isFirst && <Crown className="absolute -top-5 right-1/2 translate-x-1/2 w-7 h-7 text-amber-500 drop-shadow" />}
                </div>
                <p className={`text-xs sm:text-sm font-medium text-center max-w-[8rem] truncate ${isUser ? 'text-primary' : ''}`}>
                  {entry.name}{isUser && ' (شما)'}
                </p>
                <p className="text-[10px] text-muted-foreground tabular-nums">
                  لول {toFaDigits(entry.level)}
                </p>
                <div className={`w-full ${height} ${bg} rounded-t-xl flex flex-col items-center justify-center relative`}>
                  <Icon className="w-7 h-7 mb-1" />
                  <span className="text-3xl sm:text-4xl font-bold tabular-nums">{toFaDigits(rank)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rest of leaderboard */}
      <Card>
        <CardContent className="p-3 sm:p-4">
          <div className="space-y-1.5">
            {rest.map((entry) => (
              <div
                key={entry.id || entry.rank}
                className={`flex items-center gap-3 px-3 py-3 rounded-xl transition-colors ${
                  entry.isUser ? 'bg-primary/10 border border-primary/30' : 'hover:bg-muted/50'
                }`}
              >
                <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-sm font-bold tabular-nums text-muted-foreground shrink-0">
                  {toFaDigits(entry.rank)}
                </div>
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white flex items-center justify-center text-sm font-bold shrink-0">
                  {entry.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`font-medium text-sm truncate ${entry.isUser ? 'text-primary' : ''}`}>
                    {entry.name}{entry.isUser && ' (شما)'}
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    لول {toFaDigits(entry.level)}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-sm font-bold text-amber-600 dark:text-amber-400 shrink-0 tabular-nums">
                  <Zap className="w-3.5 h-3.5" />
                  {toFaDigits(entry.xp)}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="bg-muted/30">
        <CardContent className="p-5 text-center">
          <p className="text-sm text-muted-foreground leading-7">
            با انجام آزمون‌های بیشتر و کسب امتیاز، می‌توانید رتبه خود را در جدول ارتقا دهید.
            هر آزمون کامل می‌تواند تا ۷۰ امتیاز به شما بدهد!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
