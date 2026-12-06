'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { useBattleStore } from '@/store/battle';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import {
  Swords, Users, Copy, Check, Crown, Trophy, Zap, Clock,
  ChevronLeft, ChevronRight, LogOut, Play, UserPlus, X, Target, Award, Brain,
} from 'lucide-react';
import { toFaDigits, formatRelativeTime } from '@/lib/icons';

type Phase = 'menu' | 'create' | 'join' | 'lobby' | 'playing' | 'finished';

export function BattleView() {
  const setView = useNav((s) => s.setView);
  const battle = useBattleStore();
  const [phase, setPhase] = useState<Phase>('menu');
  const [userId, setUserId] = useState<string>('');
  const [userName, setUserName] = useState<string>('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [timeLeft, setTimeLeft] = useState(0);

  // Load user once (client-safe: via API, not direct DB access)
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => {
        if (d && d.user) {
          setUserId(d.user.id);
          setUserName(d.user.name);
        }
      })
      .catch(() => {});
  }, []);

  // Connect socket on mount
  useEffect(() => {
    if (!battle.socket) {
      battle.connect();
    }
    return () => {
      // Don't disconnect on unmount, keep connection alive
    };
  }, []);

  // Derive phase from battle status (avoid setState in effect)
  // Phase: 'menu' is initial, but once we create/join we go to 'lobby'.
  // status changes from server (waiting->playing->finished) drive the rest.
  const [lastBattleStatus, setLastBattleStatus] = useState(battle.status);
  if (battle.status !== lastBattleStatus) {
    setLastBattleStatus(battle.status);
    if (battle.status === 'playing' && phase !== 'playing') {
      setPhase('playing');
    } else if (battle.status === 'finished' && phase !== 'finished') {
      setPhase('finished');
    } else if (battle.status === 'waiting' && phase === 'menu') {
      setPhase('lobby');
    }
  }

  // Watch error
  useEffect(() => {
    if (battle.errorMessage) {
      toast.error(battle.errorMessage);
    }
  }, [battle.errorMessage]);

  // Timer countdown during playing
  useEffect(() => {
    if (phase !== 'playing' || !battle.questionStartTime) return;
    const interval = setInterval(() => {
      const elapsed = Date.now() - battle.questionStartTime;
      const remaining = Math.max(0, battle.questionDuration - elapsed);
      setTimeLeft(remaining);
      if (remaining === 0) clearInterval(interval);
    }, 100);
    return () => clearInterval(interval);
  }, [phase, battle.questionStartTime, battle.questionDuration, battle.currentQuestionIdx]);

  // Reset selection on new question (using derived state pattern)
  const [lastQuestionIdx, setLastQuestionIdx] = useState(0);
  if (battle.currentQuestionIdx !== lastQuestionIdx) {
    setLastQuestionIdx(battle.currentQuestionIdx);
    setSelectedChoice(null);
    setHasAnswered(false);
  }

  const handleCreate = () => {
    if (!userId || !userName) return;
    battle.createRoom(userId, userName);
    setPhase('lobby');
  };

  const handleJoin = () => {
    if (!userId || !userName || !joinCode) return;
    battle.joinRoom(joinCode.toUpperCase(), userId, userName);
    setPhase('lobby');
  };

  const handleCopyCode = () => {
    if (battle.roomCode) {
      navigator.clipboard.writeText(battle.roomCode);
      setCopied(true);
      toast.success('کد اتاق کپی شد');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmitAnswer = (choice: number) => {
    if (hasAnswered || !battle.currentQuestion) return;
    setSelectedChoice(choice);
    setHasAnswered(true);
    battle.submitAnswer(userId, battle.currentQuestion.id, choice);
  };

  // Menu phase
  if (phase === 'menu') {
    return (
      <div className="space-y-5">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-600 flex items-center justify-center text-white shadow-lg shadow-rose-500/20">
            <Swords className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">رقابت زنده</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">با دوستانت رقابت کن</p>
          </div>
        </header>

        <Card className="bg-gradient-to-br from-rose-50 to-orange-50 dark:from-rose-950/20 dark:to-orange-950/20 border-rose-200 dark:border-rose-500/30">
          <CardContent className="p-4 sm:p-5 text-center">
            <Swords className="w-12 h-12 mx-auto mb-3 text-rose-500" />
            <h2 className="font-bold text-base sm:text-lg mb-2">چالش دوستانه</h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-6 mb-4">
              یک اتاق بساز، کد رو با دوستت به اشتراک بذار و در یک آزمون ۱۰ سوالی زنده رقابت کنید.
              سریع‌تر جواب بده، امتیاز بیشتری بگیر!
            </p>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <Card
            className="cursor-pointer card-lift hover:border-rose-300 dark:hover:border-rose-500/50 overflow-hidden"
            onClick={() => setPhase('create')}
          >
            <CardContent className="p-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-[var(--navy)] text-white flex items-center justify-center mx-auto mb-3">
                <UserPlus className="w-7 h-7" />
              </div>
              <h3 className="font-bold text-base mb-1">ساخت اتاق</h3>
              <p className="text-xs text-muted-foreground">یک اتاق جدید بساز و میزبان باش</p>
            </CardContent>
          </Card>

          <Card
            className="cursor-pointer card-lift hover:border-rose-300 dark:hover:border-rose-500/50 overflow-hidden"
            onClick={() => setPhase('join')}
          >
            <CardContent className="p-5 text-center">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white flex items-center justify-center mx-auto mb-3">
                <LogOut className="w-7 h-7 rotate-180" />
              </div>
              <h3 className="font-bold text-base mb-1">پیوستن به اتاق</h3>
              <p className="text-xs text-muted-foreground">با کد اتاق دوستت وارد شو</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Brain className="w-4 h-4 text-primary" />
              قوانین رقابت
            </h3>
            <ul className="space-y-2 text-xs sm:text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>هر اتاق تا ۶ نفر می‌تواند شرکت کند</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>آزمون شامل ۱۰ سوال تصادفی از تمام دروس است</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>برای هر سوال ۳۰ ثانیه وقت داری</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>پاسخ صحیح: ۱۰۰ امتیاز + امتیاز سرعت (تا ۵۰)</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <span>امتیاز هرچقدر سریع‌تر جواب بدهی، بیشتر میشه</span>
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Create phase
  if (phase === 'create') {
    return (
      <div className="space-y-4">
        <header className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setPhase('menu')}>
            <ChevronRight className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-bold">ساخت اتاق</h1>
        </header>
        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <label className="text-sm font-medium block mb-1">نام شما</label>
              <Input value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="نام خود را وارد کنید" />
            </div>
            <Button
              className="w-full font-bold text-[var(--navy)] hover:opacity-90 hover:text-[var(--navy)] transition-opacity"
              style={{ background: 'var(--grad-gold)', boxShadow: 'var(--shadow-gold)' }}
              disabled={!userName || !userId}
              onClick={handleCreate}
            >
              <UserPlus className="w-4 h-4 ml-1" />
              ساخت اتاق
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Join phase
  if (phase === 'join') {
    return (
      <div className="space-y-4">
        <header className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setPhase('menu')}>
            <ChevronRight className="w-5 h-5" />
          </Button>
          <h1 className="text-xl font-bold">پیوستن به اتاق</h1>
        </header>
        <Card>
          <CardContent className="p-5 space-y-4">
            <div>
              <label className="text-sm font-medium block mb-1">نام شما</label>
              <Input value={userName} onChange={(e) => setUserName(e.target.value)} placeholder="نام خود را وارد کنید" />
            </div>
            <div>
              <label className="text-sm font-medium block mb-1">کد اتاق</label>
              <Input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 6))}
                placeholder="ABCDEF"
                className="text-center text-lg font-bold tracking-widest uppercase"
                maxLength={6}
              />
            </div>
            <Button
              className="w-full bg-sky-600 hover:bg-sky-700"
              disabled={!userName || !userId || joinCode.length !== 6}
              onClick={handleJoin}
            >
              <LogOut className="w-4 h-4 ml-1 rotate-180" />
              پیوستن
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Lobby phase
  if (phase === 'lobby') {
    return (
      <div className="space-y-4">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => { battle.leaveRoom(userId); setPhase('menu'); }}>
              <X className="w-5 h-5" />
            </Button>
            <h1 className="text-xl font-bold">لابی انتظار</h1>
          </div>
          <Badge variant="outline" className="text-xs">
            <Users className="w-3 h-3 ml-1" />
            {toFaDigits(battle.participants.length)}/۶
          </Badge>
        </header>

        {/* Room code */}
        <Card className="bg-[var(--accent)] border-[var(--gold)]/30">
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs text-muted-foreground text-center mb-2">کد اتاق رو با دوستت به اشتراک بذار</p>
            <div className="flex items-center justify-center gap-2">
              <div className="text-3xl sm:text-4xl font-bold tracking-widest text-primary">
                {battle.roomCode || '------'}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleCopyCode}
                className="text-primary"
                disabled={!battle.roomCode}
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground text-center mt-2">
              لینک: <span className="font-mono">{typeof window !== 'undefined' ? window.location.origin : ''}?battle={battle.roomCode}</span>
            </p>
          </CardContent>
        </Card>

        {/* Participants list */}
        <Card>
          <CardContent className="p-4 sm:p-5">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              شرکت‌کنندگان ({toFaDigits(battle.participants.length)})
            </h3>
            <div className="space-y-2">
              {battle.participants.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground py-4">در انتظار شرکت‌کنندگان...</p>
              ) : (
                battle.participants.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-muted/40">
                    <div className={`w-9 h-9 rounded-full ${p.isHost ? 'bg-amber-400 text-amber-950' : 'bg-primary text-primary-foreground'} flex items-center justify-center font-bold text-sm`}>
                      {p.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.name}
                        {p.id === userId && <span className="text-muted-foreground"> (شما)</span>}
                      </p>
                      <div className="flex items-center gap-1.5">
                        {p.isHost && (
                          <Badge variant="outline" className="text-[9px] text-amber-700 border-amber-300">
                            <Crown className="w-2.5 h-2.5 ml-0.5" />
                            میزبان
                          </Badge>
                        )}
                        {p.isReady && (
                          <Badge variant="outline" className="text-[9px] text-emerald-700 border-emerald-300">
                            آماده
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
            <p className="text-xs text-muted-foreground text-center mt-3">
              {toFaDigits(battle.participants.length)} نفر در انتظار — حداقل ۲ نفر برای شروع لازم است
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="space-y-2">
          {battle.isHost ? (
            <Button
              className="w-full font-bold text-[var(--navy)] hover:opacity-90 hover:text-[var(--navy)] transition-opacity"
              style={{ background: 'var(--grad-gold)', boxShadow: 'var(--shadow-gold)' }}
              disabled={battle.participants.length < 2}
              onClick={() => battle.startBattle(userId)}
            >
              <Play className="w-4 h-4 ml-1" />
              شروع رقابت
            </Button>
          ) : (
            <Button
              className="w-full font-bold text-[var(--navy)] hover:opacity-90 hover:text-[var(--navy)] transition-opacity"
              style={{ background: 'var(--grad-gold)', boxShadow: 'var(--shadow-gold)' }}
              onClick={() => battle.setReady(userId)}
            >
              <Check className="w-4 h-4 ml-1" />
              اعلام آمادگی
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full"
            onClick={() => { battle.leaveRoom(userId); setPhase('menu'); }}
          >
            <LogOut className="w-4 h-4 ml-1" />
            خروج از اتاق
          </Button>
        </div>
      </div>
    );
  }

  // Playing phase
  if (phase === 'playing') {
    const q = battle.currentQuestion;
    const timePct = (timeLeft / battle.questionDuration) * 100;
    const isLowTime = timeLeft < 5000;

    return (
      <div className="space-y-4 max-w-3xl mx-auto pb-4">
        {/* Top bar */}
        <Card className={`sticky top-16 z-20 border-0 bg-background/95 backdrop-blur-xl shadow-sm ${isLowTime ? 'ring-2 ring-rose-500' : ''}`}>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <Swords className="w-4 h-4 text-rose-500 shrink-0" />
                <span className="text-sm font-bold truncate">رقابت زنده · {battle.roomCode}</span>
              </div>
              <div className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg font-mono font-bold ${
                isLowTime ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300 animate-pulse' : 'bg-muted'
              }`}>
                <Clock className="w-3.5 h-3.5" />
                {toFaDigits(Math.ceil(timeLeft / 1000))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Progress value={timePct} className="h-1.5 flex-1" />
              <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                {toFaDigits(battle.currentQuestionIdx)} / {toFaDigits(battle.totalQuestions)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Live scores */}
        <Card>
          <CardContent className="p-2.5 sm:p-3">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {battle.participants
                .sort((a, b) => b.score - a.score)
                .map((p, idx) => (
                  <div key={p.id} className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg shrink-0 ${
                    p.id === userId ? 'bg-primary/10 border border-primary/30' : 'bg-muted/40'
                  }`}>
                    <span className={`text-[10px] font-bold ${idx === 0 ? 'text-amber-500' : 'text-muted-foreground'}`}>
                      {toFaDigits(idx + 1)}
                    </span>
                    <span className="text-xs font-medium truncate max-w-[60px]">{p.name}</span>
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                      {toFaDigits(p.score)}
                    </span>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>

        {/* Question */}
        {q ? (
          <Card>
            <CardContent className="p-4 sm:p-7">
              <div className="flex items-start gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
                  {toFaDigits(battle.currentQuestionIdx)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    {q.subjectTitle && (
                      <Badge variant="outline" className="text-[10px]">{q.subjectTitle}</Badge>
                    )}
                    {q.difficulty && (
                      <Badge variant="secondary" className="text-[10px]">{q.difficulty}</Badge>
                    )}
                    {q.year && (
                      <Badge variant="outline" className="text-[10px]">آزمون {q.year}</Badge>
                    )}
                  </div>
                  <p className="text-base sm:text-lg leading-8 font-medium">{q.stem}</p>
                </div>
              </div>

              {/* Choices */}
              <div className="space-y-2.5">
                {q.choices.map((choice, idx) => {
                  const isCorrect = battle.revealData && (idx + 1) === battle.revealData.correctChoice;
                  const isSelected = selectedChoice === (idx + 1);
                  const showWrong = battle.revealData && isSelected && !isCorrect;

                  return (
                    <button
                      key={idx}
                      onClick={() => handleSubmitAnswer(idx + 1)}
                      disabled={hasAnswered && !battle.revealData}
                      className={`w-full text-right p-3 sm:p-4 rounded-xl border-2 transition-all spring-lift flex items-center gap-3 ${
                        isCorrect
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15'
                          : showWrong
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/15'
                            : isSelected
                              ? 'border-primary bg-primary/5'
                              : 'border-border bg-card hover:border-primary/40 hover:bg-muted/40 disabled:opacity-60'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isCorrect ? 'bg-emerald-500 text-white' :
                        showWrong ? 'bg-rose-500 text-white' :
                        isSelected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                      }`}>
                        {(['۱', '۲', '۳', '۴'])[idx]}
                      </div>
                      <span className="flex-1 text-sm sm:text-base leading-7">{choice}</span>
                    </button>
                  );
                })}
              </div>

              {/* Explanation after reveal */}
              {battle.revealData && (
                <div className="mt-4 bg-primary/5 dark:bg-primary/10 border-r-4 border-primary rounded-lg p-3 slide-up-fade">
                  <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                    <Brain className="w-3 h-3" />
                    تشریح پاسخ
                  </p>
                  <p className="text-sm leading-7">{battle.revealData.explanation}</p>
                </div>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-12 text-center">
              <Brain className="w-12 h-12 mx-auto mb-3 text-primary animate-pulse" />
              <p className="text-sm text-muted-foreground">در حال آماده‌سازی سوال...</p>
            </CardContent>
          </Card>
        )}

        {/* Last answer result */}
        {battle.lastAnswerResult && !battle.revealData && (
          <Card className="bg-muted/30">
            <CardContent className="p-3 flex items-center justify-between">
              <span className="text-sm">
                <span className="font-bold">{battle.lastAnswerResult.name}</span>
                {battle.lastAnswerResult.isCorrect ? ' درست جواب داد!' : ' پاسخ داد'}
              </span>
              <Badge variant="outline" className="text-[10px]">
                <Zap className="w-3 h-3 ml-0.5" />
                {toFaDigits(battle.lastAnswerResult.score)}
              </Badge>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // Finished phase
  if (phase === 'finished' && battle.finalResults) {
    const winner = battle.finalResults[0];
    const myResult = battle.finalResults.find((r) => r.id === userId);

    return (
      <div className="space-y-4 max-w-2xl mx-auto">
        {/* Winner card */}
        <Card className={`relative overflow-hidden border-0 ${
          winner?.id === userId
            ? 'bg-gradient-to-br from-amber-400 to-orange-500'
            : 'bg-[var(--navy)]'
        } text-white shadow-xl`}>
          <div className="absolute inset-0 opacity-20 bg-pattern" />
          <CardContent className="relative p-6 sm:p-8 text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white/20 backdrop-blur-sm border-2 border-white/30 mb-4 pop-in">
              <Crown className="w-10 h-10 sm:w-12 sm:h-12 text-amber-200" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">
              {winner?.id === userId ? 'تبریک! برنده شدید' : `${winner?.name} برنده شد!`}
            </h1>
            <p className="text-white/80 text-sm mb-4">
              با {toFaDigits(winner?.score || 0)} امتیاز و {toFaDigits(winner?.correctCount || 0)} پاسخ صحیح
            </p>
          </CardContent>
        </Card>

        {/* My result */}
        {myResult && (
          <Card className="bg-gradient-to-l from-primary/10 to-primary/5 border-primary/30">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">رتبه شما</p>
                <p className="text-2xl font-bold text-primary">{toFaDigits(myResult.rank)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">امتیاز</p>
                <p className="text-xl font-bold">{toFaDigits(myResult.score)}</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted-foreground">پاسخ صحیح</p>
                <p className="text-xl font-bold">{toFaDigits(myResult.correctCount)}/{toFaDigits(battle.totalQuestions)}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Full ranking */}
        <Card>
          <CardContent className="p-4 sm:p-5">
            <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              رتبه‌بندی نهایی
            </h3>
            <div className="space-y-2">
              {battle.finalResults.map((r) => (
                <div
                  key={r.id}
                  className={`flex items-center gap-3 p-2.5 rounded-lg ${
                    r.id === userId ? 'bg-primary/10 border border-primary/30' : 'bg-muted/40'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                    r.rank === 1 ? 'bg-amber-100 text-amber-700' :
                    r.rank === 2 ? 'bg-slate-100 text-slate-700' :
                    r.rank === 3 ? 'bg-orange-100 text-orange-700' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    {toFaDigits(r.rank)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {r.name}
                      {r.id === userId && <span className="text-muted-foreground"> (شما)</span>}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {toFaDigits(r.correctCount)} پاسخ صحیح
                    </p>
                  </div>
                  <span className="text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                    {toFaDigits(r.score)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Button
          className="w-full"
          onClick={() => {
            battle.leaveRoom(userId);
            battle.reset();
            setPhase('menu');
          }}
        >
          بازگشت به منو
        </Button>
      </div>
    );
  }

  return null;
}

function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={`bg-muted rounded-full overflow-hidden ${className || 'h-2'}`}>
      <div
        className={`h-full rounded-full transition-all duration-100 ${
          value < 30 ? 'bg-rose-500' : value < 60 ? 'bg-amber-500' : 'bg-emerald-500'
        }`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}
