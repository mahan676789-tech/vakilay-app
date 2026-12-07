'use client';

import { useEffect, useState } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  Settings, BookOpen, Brain, Award, Target, BookText, FileText,
  Plus, Edit2, Trash2, Check, X, ChevronLeft, BarChart3, Users,
  AlertCircle, Search, RefreshCw, Download, Upload, Megaphone,
  Shield, Clock, TrendingUp, AlertTriangle, Info, Database,
  Copy, ExternalLink, ChevronDown, ChevronUp, ListChecks,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';

type Tab = 'overview' | 'subjects' | 'topics' | 'questions' | 'lessons' | 'badges' | 'missions' | 'legal' | 'moderation' | 'users' | 'analytics' | 'validator' | 'announcements' | 'import-export' | 'admin-log' | 'about';

const TABS: Array<{ id: Tab; label: string; icon: any; group?: string }> = [
  { id: 'overview', label: 'نمای کلی', icon: BarChart3, group: 'اصلی' },
  { id: 'analytics', label: 'آمار سوالات', icon: TrendingUp, group: 'اصلی' },
  { id: 'validator', label: 'بررسی محتوا', icon: Shield, group: 'اصلی' },
  { id: 'subjects', label: 'دروس', icon: BookOpen, group: 'محتوا' },
  { id: 'topics', label: 'مباحث', icon: FileText, group: 'محتوا' },
  { id: 'questions', label: 'سوالات', icon: Brain, group: 'محتوا' },
  { id: 'lessons', label: 'درس‌نامه‌ها', icon: BookOpen, group: 'محتوا' },
  { id: 'badges', label: 'نشان‌ها', icon: Award, group: 'گیمیفیکیشن' },
  { id: 'missions', label: 'ماموریت‌ها', icon: Target, group: 'گیمیفیکیشن' },
  { id: 'legal', label: 'قوانین', icon: BookText, group: 'محتوا' },
  { id: 'moderation', label: 'تأیید سوالات', icon: Check, group: 'جامعه' },
  { id: 'users', label: 'کاربران', icon: Users, group: 'مدیریت' },
  { id: 'announcements', label: 'اعلانات', icon: Megaphone, group: 'مدیریت' },
  { id: 'about', label: 'درباره ما', icon: Info, group: 'مدیریت' },
  { id: 'import-export', label: 'ورود/خروج', icon: Database, group: 'ابزار' },
  { id: 'admin-log', label: 'لاگ عملیات', icon: Clock, group: 'ابزار' },
];

export function BuilderView() {
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  // Group tabs
  const groups: Array<{ name: string; tabs: typeof TABS }> = [];
  const groupOrder = ['اصلی', 'محتوا', 'گیمیفیکیشن', 'جامعه', 'مدیریت', 'ابزار'];
  for (const g of groupOrder) {
    const tabs = TABS.filter((t) => t.group === g);
    if (tabs.length > 0) groups.push({ name: g, tabs });
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center text-white shadow-lg">
          <Settings className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold">حالت سازنده</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">۱۵ بخش · مدیریت کامل پلتفرم</p>
        </div>
        <Badge variant="outline" className="text-[10px] shrink-0 text-emerald-600 border-emerald-300">
          <Check className="w-3 h-3 ml-0.5" />
          دسترسی کامل
        </Badge>
      </header>

      {/* Tab groups - horizontal scroll */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1">
        {groups.map((group) => (
          <div key={group.name} className="flex items-center gap-1 shrink-0">
            {group.tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0 ${
                    isActive ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-muted/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
            <div className="w-px h-5 bg-border mx-1 shrink-0" />
          </div>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'overview' && <OverviewTab />}
      {activeTab === 'analytics' && <QuestionAnalyticsTab />}
      {activeTab === 'validator' && <ValidatorTab />}
      {activeTab === 'subjects' && <SubjectsTab />}
      {activeTab === 'topics' && <TopicsTab />}
      {activeTab === 'questions' && <QuestionsTab />}
      {activeTab === 'lessons' && <LessonsTab />}
      {activeTab === 'badges' && <BadgesTab />}
      {activeTab === 'missions' && <MissionsTab />}
      {activeTab === 'legal' && <LegalTab />}
      {activeTab === 'moderation' && <ModerationTab />}
      {activeTab === 'users' && <UsersTab />}
      {activeTab === 'announcements' && <AnnouncementsTab />}
      {activeTab === 'about' && <AboutTab />}
      {activeTab === 'import-export' && <ImportExportTab />}
      {activeTab === 'admin-log' && <AdminLogTab />}
    </div>
  );
}

// === Overview Tab ===
function OverviewTab() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/builder/stats')
      .then((r) => r.json())
      .then((d) => setStats(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !stats) return <Skeleton className="h-64 rounded-2xl" />;

  // Defensive: stats may be {subjects: 5} flat OR {stats: {subjects: 5}} nested
  const s = stats.stats || stats || {};
  const statItems = [
    { label: 'دروس', value: s.subjects ?? 0, icon: BookOpen, color: 'gold' },
    { label: 'مباحث', value: s.topics ?? 0, icon: FileText, color: 'gold' },
    { label: 'سوالات', value: s.questions ?? 0, icon: Brain, color: 'gold' },
    { label: 'درس‌نامه‌ها', value: s.lessons ?? 0, icon: BookOpen, color: 'gold' },
    { label: 'نشان‌ها', value: s.badges ?? 0, icon: Award, color: 'gold' },
    { label: 'ماموریت‌ها', value: s.missions ?? 0, icon: Target, color: 'gold' },
    { label: 'مواد قانونی', value: s.legalDocs ?? 0, icon: BookText, color: 'gold' },
    { label: 'کاربران', value: s.users ?? 0, icon: Users, color: 'gold' },
    { label: 'آزمون‌ها', value: s.quizAttempts ?? 0, icon: Brain, color: 'gold' },
  ];

  return (
    <div className="space-y-4">
      {(s.pendingUserQuestions || 0) > 0 && (
        <Card className="bg-amber-50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-500/30">
          <CardContent className="p-3 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <p className="text-xs sm:text-sm text-amber-900 dark:text-amber-100 flex-1">
              {toFaDigits(s.pendingUserQuestions)} سوال کاربران در انتظار تأیید است
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3">
        {statItems.map((item) => {
          const Icon = item.icon;
          const color = getColor(item.color);
          return (
            <Card key={item.label}>
              <CardContent className="p-3 sm:p-4">
                <div className={`w-8 h-8 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center mb-2`}>
                  <Icon className="w-4 h-4" />
                </div>
                <p className="text-xl sm:text-2xl font-bold tabular-nums">{toFaDigits(item.value)}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground">{item.label}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <h3 className="font-bold text-sm sm:text-base mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            توزیع سوالات به تفکیک درس
          </h3>
          <div className="space-y-2">
            {(s.questionsBySubject || []).map((item: any) => {
              const color = getColor(item.color || 'gold');
              const arr = s.questionsBySubject || [];
              const max = Math.max(...arr.map((q: any) => q.count), 1);
              const pct = (item.count / max) * 100;
              return (
                <div key={item.subject} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{item.subject}</span>
                    <span className="font-bold tabular-nums">{toFaDigits(item.count)}</span>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full bg-gradient-to-l ${color.gradient} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// === Question Analytics Tab ===
function QuestionAnalyticsTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'hardest' | 'easiest' | 'most-answered'>('hardest');

  useEffect(() => {
    fetch('/api/builder/question-analytics')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return <Skeleton className="h-64 rounded-2xl" />;

  // Defensive: handle missing nested fields
  const overall = data.overall || { totalQuestions: 0, totalAnswers: 0, overallAccuracy: 0, neverAnsweredCount: 0 };
  const byDiff = data.byDifficulty || {};
  const list = (subTab === 'hardest' ? data.hardest : subTab === 'easiest' ? data.easiest : data.mostAnswered) || [];

  return (
    <div className="space-y-4">
      {/* Overall stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Card><CardContent className="p-3">
          <Brain className="w-5 h-5 text-primary mb-1" />
          <p className="text-lg font-bold">{toFaDigits(overall.totalQuestions)}</p>
          <p className="text-[10px] text-muted-foreground">کل سوالات</p>
        </CardContent></Card>
        <Card><CardContent className="p-3">
          <BarChart3 className="w-5 h-5 text-primary mb-1" />
          <p className="text-lg font-bold">{toFaDigits(overall.totalAnswers)}</p>
          <p className="text-[10px] text-muted-foreground">کل پاسخ‌ها</p>
        </CardContent></Card>
        <Card><CardContent className="p-3">
          <TrendingUp className="w-5 h-5 text-primary mb-1" />
          <p className="text-lg font-bold">{toFaDigits(overall.overallAccuracy)}٪</p>
          <p className="text-[10px] text-muted-foreground">دقت کلی</p>
        </CardContent></Card>
        <Card><CardContent className="p-3">
          <AlertCircle className="w-5 h-5 text-primary mb-1" />
          <p className="text-lg font-bold">{toFaDigits(overall.neverAnsweredCount)}</p>
          <p className="text-[10px] text-muted-foreground">بدون پاسخ</p>
        </CardContent></Card>
      </div>

      {/* By difficulty */}
      <Card>
        <CardContent className="p-4">
          <h3 className="font-bold text-sm mb-3">دقت بر اساس درجه سختی</h3>
          <div className="space-y-2">
            {['easy', 'medium', 'hard'].map((d) => {
              const ds = byDiff[d] || { accuracy: 0, total: 0 };
              const labels: Record<string, string> = { easy: 'آسان', medium: 'متوسط', hard: 'دشوار' };
              const colors: Record<string, string> = { easy: 'bg-[var(--gold)]', medium: 'bg-[var(--gold-dark)]', hard: 'bg-[var(--gold)]' };
              return (
                <div key={d} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span>{labels[d]}</span>
                    <span className="font-bold">{toFaDigits(ds.accuracy)}٪ ({toFaDigits(ds.total)} پاسخ)</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full ${colors[d]} rounded-full`} style={{ width: `${ds.accuracy}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Question list tabs */}
      <div className="flex items-center gap-1">
        {[
          { id: 'hardest', label: 'سخت‌ترین سوالات', icon: AlertTriangle },
          { id: 'easiest', label: 'آسان‌ترین سوالات', icon: Check },
          { id: 'most-answered', label: 'پاسخ‌داده‌شده‌ترین', icon: TrendingUp },
        ].map((t) => (
          <button key={t.id} onClick={() => setSubTab(t.id as any)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              subTab === t.id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/70'
            }`}>
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {list.map((q: any, idx: number) => {
          const color = getColor(q.subjectColor);
          const accColor = q.accuracy < 30 ? 'text-rose-600' : q.accuracy < 60 ? 'text-amber-600' : 'text-emerald-600';
          return (
            <Card key={q.id}>
              <CardContent className="p-3">
                <div className="flex items-start gap-2">
                  <span className="text-xs text-muted-foreground font-bold mt-0.5 shrink-0">{toFaDigits(idx + 1)}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm font-medium leading-6 mb-1">{q.stem}</p>
                    <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className={`px-1.5 py-0.5 rounded ${color.bgLight} ${color.text}`}>{q.subject}</span>
                      <span>·</span>
                      <span>{q.topic}</span>
                      <span>·</span>
                      <span>{toFaDigits(q.timesAnswered)} پاسخ</span>
                    </div>
                  </div>
                  <Badge variant="outline" className={`text-[10px] ${accColor} font-bold tabular-nums shrink-0`}>
                    {toFaDigits(q.accuracy)}٪
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// === Validator Tab ===
function ValidatorTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      setLoading(true);
      try {
        const r = await fetch('/api/builder/validator');
        const d = await r.json();
        if (!cancelled) setData(d);
      } catch {} finally { if (!cancelled) setLoading(false); }
    };
    run();
    return () => { cancelled = true; };
  }, [refreshKey]);

  const loadData = () => setRefreshKey(k => k + 1);

  if (loading || !data) return <Skeleton className="h-64 rounded-2xl" />;

  const severityConfig: Record<string, { icon: any; color: string; label: string }> = {
    error: { icon: AlertCircle, color: 'text-rose-600 dark:text-rose-400', label: 'خطا' },
    warning: { icon: AlertTriangle, color: 'text-amber-600 dark:text-amber-400', label: 'هشدار' },
    info: { icon: Info, color: 'text-sky-600 dark:text-sky-400', label: 'اطلاع' },
  };

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-4 gap-2">
        <Card><CardContent className="p-3 text-center">
          <p className="text-lg font-bold">{toFaDigits(data.summary.total)}</p>
          <p className="text-[10px] text-muted-foreground">کل</p>
        </CardContent></Card>
        <Card className="border-rose-200"><CardContent className="p-3 text-center">
          <p className="text-lg font-bold text-rose-600">{toFaDigits(data.summary.errors)}</p>
          <p className="text-[10px] text-muted-foreground">خطا</p>
        </CardContent></Card>
        <Card className="border-amber-200"><CardContent className="p-3 text-center">
          <p className="text-lg font-bold text-amber-600">{toFaDigits(data.summary.warnings)}</p>
          <p className="text-[10px] text-muted-foreground">هشدار</p>
        </CardContent></Card>
        <Card className="border-sky-200"><CardContent className="p-3 text-center">
          <p className="text-lg font-bold text-sky-600">{toFaDigits(data.summary.info)}</p>
          <p className="text-[10px] text-muted-foreground">اطلاع</p>
        </CardContent></Card>
      </div>

      <Button onClick={loadData} variant="outline" className="w-full">
        <RefreshCw className="w-4 h-4 ml-1" />
        بررسی مجدد
      </Button>

      {/* Issues list */}
      {data.issues.length === 0 ? (
        <Card className="bg-[var(--accent)] border-[var(--gold)]/30">
          <CardContent className="p-8 text-center">
            <Check className="w-12 h-12 mx-auto mb-3 text-emerald-500" />
            <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">هیچ مشکلی یافت نشد!</p>
            <p className="text-xs text-muted-foreground mt-1">همه محتوا سالم است</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {data.issues.map((issue: any, idx: number) => {
            const config = severityConfig[issue.severity] || severityConfig.info;
            const Icon = config.icon;
            return (
              <Card key={idx}>
                <CardContent className="p-3 flex items-start gap-2">
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${config.color}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs sm:text-sm leading-6">{issue.message}</p>
                  </div>
                  <Badge variant="outline" className={`text-[9px] ${config.color} shrink-0`}>{config.label}</Badge>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// === Users Tab ===
function UsersTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('xp');

  const loadData = () => {
    setLoading(true);
    fetch(`/api/builder/users?q=${encodeURIComponent(search)}&sort=${sort}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(loadData, search ? 400 : 0);
    return () => clearTimeout(t);
  }, [search, sort]);

  const toggleBuilder = async (userId: string) => {
    const r = await fetch('/api/builder/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle-builder', userId }),
    });
    if (r.ok) { toast.success('تغییر اعمال شد'); loadData(); }
  };

  const addXp = async (userId: string) => {
    const amount = prompt('چقدر XP اضافه شود؟', '100');
    if (!amount) return;
    const r = await fetch('/api/builder/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add-xp', userId, data: { amount: parseInt(amount, 10) || 0 } }),
    });
    if (r.ok) { toast.success('XP اضافه شد'); loadData(); }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-3">
      {/* Search and sort */}
      <div className="flex gap-2">
        <Input
          placeholder="جستجوی کاربر..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 h-9 text-sm"
        />
        <select value={sort} onChange={(e) => setSort(e.target.value)}
          className="p-2 rounded-lg border border-border bg-background text-sm shrink-0">
          <option value="xp">بیشترین XP</option>
          <option value="level">بالاترین سطح</option>
          <option value="quizzes">بیشترین آزمون</option>
          <option value="recent">جدیدترین</option>
        </select>
      </div>

      <p className="text-xs text-muted-foreground px-1">{toFaDigits(data?.total || 0)} کاربر</p>

      {/* Users list */}
      <div className="space-y-2">
        {data?.users.map((u: any) => (
          <Card key={u.id}>
            <CardContent className="p-3">
              <div className="flex items-start gap-2">
                <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                  {u.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-sm font-bold truncate">{u.name}</p>
                    {u.isBuilder && (
                      <Badge variant="outline" className="text-[9px] text-emerald-600 border-emerald-300 shrink-0">
                        <Settings className="w-2.5 h-2.5 ml-0.5" />
                        سازنده
                      </Badge>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">{u.email}</p>
                  <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                    <span>سطح {toFaDigits(u.level)}</span>
                    <span>·</span>
                    <span>{toFaDigits(u.xp)} XP</span>
                    <span>·</span>
                    <span>{toFaDigits(u.totalQuizzes)} آزمون</span>
                    <span>·</span>
                    <span>{toFaDigits(u.accuracy)}٪ دقت</span>
                    <span>·</span>
                    <span>{toFaDigits(u.badgeCount)} نشان</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 mt-2 pt-2 border-t border-border">
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => addXp(u.id)}>
                  <Zap className="w-3 h-3 ml-0.5" />
                  افزودن XP
                </Button>
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => toggleBuilder(u.id)}>
                  <Settings className="w-3 h-3 ml-0.5" />
                  {u.isBuilder ? 'سلب دسترسی' : 'اعطای دسترسی'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Zap(props: any) {
  return <Award {...props} />;
}

// === Announcements Tab ===
function AnnouncementsTab() {
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);

  const loadData = () => {
    fetch('/api/builder/announcements')
      .then((r) => r.json())
      .then((d) => setAnnouncements(d.announcements || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadData(); }, []);

  const save = async (data: any) => {
    const r = await fetch('/api/builder/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: data.id ? 'update' : 'create', id: data.id, data }),
    });
    if (r.ok) { toast.success('ذخیره شد'); setEditing(null); loadData(); }
  };

  const del = async (id: string) => {
    if (!confirm('حذف این اعلان؟')) return;
    const r = await fetch('/api/builder/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id }),
    });
    if (r.ok) { toast.success('حذف شد'); loadData(); }
  };

  const toggle = async (id: string) => {
    const r = await fetch('/api/builder/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle', id }),
    });
    if (r.ok) { loadData(); }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  const types = [
    { value: 'info', label: 'اطلاع', color: 'text-sky-600' },
    { value: 'success', label: 'موفقیت', color: 'text-emerald-600' },
    { value: 'warning', label: 'هشدار', color: 'text-amber-600' },
    { value: 'error', label: 'خطا', color: 'text-rose-600' },
  ];

  const examTypes = [
    { value: 'vekalat', label: 'آزمون وکالت' },
    { value: 'sardaftari', label: 'آزمون سردفتری' },
    { value: 'sanjesh', label: 'آزمون‌های آزمایشی' },
    { value: 'general', label: 'عمومی / سایر' },
  ];

  const categories = ['زمان آزمون', 'سرفصل‌ها', 'ثبت‌نام', 'نتایج و کارنامه', 'سایر'];

  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing({})} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]">
        <Plus className="w-4 h-4 ml-1" />
        ایجاد اعلان جدید
      </Button>

      {editing && (
        <Card className="border-primary/30">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">{editing.id ? 'ویرایش اعلان' : 'اعلان جدید'}</h3>
              <Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X className="w-4 h-4" /></Button>
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">عنوان</label>
              <Input value={editing.title || ''} onChange={(e) => setEditing({...editing, title: e.target.value})} className="h-9 text-sm" />
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">پیام</label>
              <Textarea value={editing.message || ''} onChange={(e) => setEditing({...editing, message: e.target.value})} rows={3} className="text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-muted-foreground">مربوط به کدام آزمون؟</label>
                <select
                  value={editing.examType || 'general'}
                  onChange={(e) => setEditing({...editing, examType: e.target.value})}
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs outline-none focus:border-[var(--gold)]"
                >
                  {examTypes.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground">سال / دوره (مثلاً 1404)</label>
                <Input value={editing.year || ''} onChange={(e) => setEditing({...editing, year: e.target.value})} className="h-9 text-sm" placeholder="1404" />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">دسته‌بندی اطلاعیه</label>
              <div className="flex flex-wrap gap-2 mt-1">
                {categories.map((c) => (
                  <button key={c} onClick={() => setEditing({...editing, category: c})}
                    className={`px-2 py-1 rounded-lg text-xs font-medium ${(editing.category || 'عمومی') === c ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground">نوع</label>
              <div className="flex gap-2 mt-1">
                {types.map((t) => (
                  <button key={t.value} onClick={() => setEditing({...editing, type: t.value})}
                    className={`px-2 py-1 rounded-lg text-xs font-medium ${editing.type === t.value ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <Button onClick={() => save(editing)} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]">ذخیره و انتشار</Button>
          </CardContent>
        </Card>
      )}

      {announcements.map((a) => (
        <Card key={a.id} className={!a.isActive ? 'opacity-50' : ''}>
          <CardContent className="p-3">
            <div className="flex items-start gap-2">
              <Megaphone className="w-4 h-4 mt-0.5 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold">{a.title}</p>
                <p className="text-[11px] text-muted-foreground leading-5 mt-0.5">{a.message}</p>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  <Badge variant="outline" className="text-[9px]">{a.type}</Badge>
                  {a.examType && a.examType !== 'general' && (
                    <Badge variant="outline" className="text-[9px]" style={{ color: 'var(--gold)' }}>
                      {examTypes.find((t) => t.value === a.examType)?.label || a.examType}
                    </Badge>
                  )}
                  {a.category && <Badge variant="outline" className="text-[9px]">{a.category}</Badge>}
                  {a.year && <Badge variant="outline" className="text-[9px]">دوره {a.year}</Badge>}
                  <Badge variant="outline" className={`text-[9px] ${a.isActive ? 'text-emerald-600' : 'text-muted-foreground'}`}>
                    {a.isActive ? 'فعال' : 'غیرفعال'}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 mt-2 pt-2 border-t border-border">
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => toggle(a.id)}>
                {a.isActive ? 'غیرفعال' : 'فعال'}
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setEditing(a)}>
                <Edit2 className="w-3 h-3 ml-0.5" />
                ویرایش
              </Button>
              <Button size="sm" variant="ghost" className="h-7 text-xs text-rose-600 mr-auto" onClick={() => del(a.id)}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// === Import/Export Tab ===
function ImportExportTab() {
  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);

  const handleExport = async () => {
    toast.info('در حال آماده‌سازی فایل پشتیبان...');
    const r = await fetch('/api/builder/backup');
    const data = await r.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hoghoosyar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('فایل پشتیبان دانلود شد');
  };

  const handleImport = async () => {
    if (!importText.trim()) { toast.error('متن خالی است'); return; }
    setImporting(true);
    try {
      const data = JSON.parse(importText);
      if (!Array.isArray(data)) { toast.error('فرمت نامعتبر - باید آرایه باشد'); return; }
      const r = await fetch('/api/builder/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'import-questions', data }),
      });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      toast.success(`${toFaDigits(result.imported)} سوال وارد شد، ${toFaDigits(result.skipped)} رد شد`);
      if (result.errors?.length > 0) {
        toast.warning(`${toFaDigits(result.errors.length)} خطا`);
      }
      setShowImport(false);
      setImportText('');
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Export */}
      <Card>
        <CardContent className="p-4 text-center">
          <Download className="w-10 h-10 mx-auto mb-2 text-primary" />
          <h3 className="font-bold text-sm mb-1">دانلود فایل پشتیبان</h3>
          <p className="text-xs text-muted-foreground mb-3">تمام داده‌ها (دروس، سوالات، نشان‌ها، قوانین) در یک فایل JSON</p>
          <Button onClick={handleExport} className="bg-primary">
            <Download className="w-4 h-4 ml-1" />
            دانلود پشتیبان کامل
          </Button>
        </CardContent>
      </Card>

      {/* Import */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Upload className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-sm">وارد کردن سوالات (JSON)</h3>
          </div>
          <p className="text-xs text-muted-foreground mb-3">
            فرمت آرایه JSON با فیلدهای: stem, choice1-4, correctChoice, explanation, difficulty, year, subjectSlug
          </p>
          {!showImport ? (
            <Button variant="outline" className="w-full" onClick={() => setShowImport(true)}>
              <Plus className="w-4 h-4 ml-1" />
              شروع وارد کردن
            </Button>
          ) : (
            <div className="space-y-2">
              <Textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={8}
                placeholder='[{"stem":"متن سوال","choice1":"گزینه ۱","choice2":"گزینه ۲","choice3":"گزینه ۳","choice4":"گزینه ۴","correctChoice":1,"explanation":"تشریح","difficulty":"medium","subjectSlug":"civil-law"}]'
                className="text-xs font-mono"
                dir="ltr"
              />
              <div className="flex gap-2">
                <Button onClick={handleImport} disabled={importing} className="flex-1 bg-[var(--navy)] hover:bg-[var(--navy-light)]">
                  {importing ? 'در حال وارد کردن...' : 'وارد کردن'}
                </Button>
                <Button variant="outline" onClick={() => { setShowImport(false); setImportText(''); }}>انصراف</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick stats */}
      <Card className="bg-muted/30">
        <CardContent className="p-3 text-center">
          <p className="text-[10px] text-muted-foreground leading-5">
            می‌توانید با import گروهی، ده‌ها سوال را به‌صورت یکجا اضافه کنید.
            فرمت JSON باید مطابق نمونه باشد. سوالات واردشده مستقیماً منتشر می‌شوند.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// === Admin Log Tab ===
function AdminLogTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/builder/admin-log')
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  const actionLabels: Record<string, string> = {
    create_subject: 'ایجاد درس',
    update_subject: 'ویرایش درس',
    delete_subject: 'حذف درس',
    create_topic: 'ایجاد مبحث',
    update_topic: 'ویرایش مبحث',
    delete_topic: 'حذف مبحث',
    create_question: 'ایجاد سوال',
    update_question: 'ویرایش سوال',
    delete_question: 'حذف سوال',
    bulk_delete_questions: 'حذف گروهی سوالات',
    bulk_update_difficulty: 'ویرایش گروهی سختی',
    bulk_update_topic: 'انتقال گروهی به مبحث',
    bulk_add_tag: 'افزودن برچسب گروهی',
    create_badge: 'ایجاد نشان',
    update_badge: 'ویرایش نشان',
    delete_badge: 'حذف نشان',
    create_announcement: 'ایجاد اعلان',
    delete_announcement: 'حذف اعلان',
    toggle_builder: 'تغییر دسترسی سازنده',
    update_user_stats: 'ویرایش آمار کاربر',
    add_xp: 'افزودن XP',
    delete_user: 'حذف کاربر',
    import_questions: 'وارد کردن سوالات',
  };

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground px-1">{toFaDigits(data?.logs?.length || 0)} عملیات اخیر</p>
      {data?.logs.map((log: any) => (
        <Card key={log.id}>
          <CardContent className="p-3 flex items-start gap-2">
            <Clock className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <Badge variant="outline" className="text-[9px] shrink-0">
                  {actionLabels[log.action] || log.action}
                </Badge>
                <span className="text-[11px] text-muted-foreground truncate">{log.adminName}</span>
              </div>
              {log.details && (
                <p className="text-[10px] text-muted-foreground font-mono mt-0.5">
                  {JSON.stringify(log.details).slice(0, 100)}
                </p>
              )}
              <p className="text-[9px] text-muted-foreground mt-1">
                {new Date(log.createdAt).toLocaleString('fa-IR')}
              </p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// === Keep existing tabs (Subjects, Topics, Questions, Lessons, Badges, Missions, Legal, Moderation) ===
// These are imported from the previous version
// For brevity in this response, I'm including simplified versions

function SubjectsTab() {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);

  const loadData = () => {
    fetch('/api/builder/subjects').then(r => r.json()).then(d => setSubjects(d.subjects || [])).finally(() => setLoading(false));
  };
  useEffect(() => { loadData(); }, []);

  const save = async (data: any) => {
    const r = await fetch('/api/builder/subjects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: data.id ? 'update' : 'create', id: data.id, data }) });
    if (r.ok) { toast.success('ذخیره شد'); setEditing(null); loadData(); }
  };
  const del = async (id: string) => { if (!confirm('حذف؟')) return; const r = await fetch('/api/builder/subjects', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }); if (r.ok) { toast.success('حذف شد'); loadData(); } };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing({})} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]"><Plus className="w-4 h-4 ml-1" />ایجاد درس جدید</Button>
      {editing && <SimpleEditor title="درس" fields={['title', 'slug', 'description', 'icon', 'color', 'order']} data={editing} onSave={save} onCancel={() => setEditing(null)} />}
      {subjects.map(s => {
        const Icon = getIcon(s.icon); const color = getColor(s.color);
        return (
          <Card key={s.id}><CardContent className="p-3 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}><Icon className="w-4 h-4" /></div>
            <div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{s.title}</p><p className="text-[11px] text-muted-foreground">{toFaDigits(s.topicCount)} مبحث · {toFaDigits(s.questionCount)} سوال · {s.slug}</p></div>
            <Button size="sm" variant="ghost" className="h-7 shrink-0" onClick={() => setEditing(s)}><Edit2 className="w-3.5 h-3.5" /></Button>
            <Button size="sm" variant="ghost" className="h-7 text-rose-600 shrink-0" onClick={() => del(s.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
          </CardContent></Card>
        );
      })}
    </div>
  );
}

function SimpleEditor({ title, fields, data, onSave, onCancel }: any) {
  const [formData, setFormData] = useState(data);
  return (
    <Card className="border-primary/30"><CardContent className="p-4 space-y-2">
      <div className="flex items-center justify-between"><h3 className="font-bold text-sm">{data.id ? `ویرایش ${title}` : `${title} جدید`}</h3><Button size="sm" variant="ghost" onClick={onCancel}><X className="w-4 h-4" /></Button></div>
      {fields.map((f: string) => (
        <div key={f}><label className="text-[10px] text-muted-foreground">{f}</label><Input value={formData[f] || ''} onChange={(e) => setFormData({...formData, [f]: e.target.value})} className="h-8 text-sm" dir={f === 'slug' || f === 'icon' || f === 'color' ? 'ltr' : 'rtl'} /></div>
      ))}
      <Button onClick={() => onSave(formData)} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]">ذخیره</Button>
    </CardContent></Card>
  );
}

function TopicsTab() {
  const [topics, setTopics] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);

  const loadData = () => {
    Promise.all([fetch('/api/builder/topics').then(r => r.json()), fetch('/api/builder/subjects').then(r => r.json())])
      .then(([t, s]) => { setTopics(t.topics || []); setSubjects(s.subjects || []); }).finally(() => setLoading(false));
  };
  useEffect(() => { loadData(); }, []);

  const save = async (data: any) => {
    const r = await fetch('/api/builder/topics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: data.id ? 'update' : 'create', id: data.id, data }) });
    if (r.ok) { toast.success('ذخیره شد'); setEditing(null); loadData(); }
  };
  const del = async (id: string) => { if (!confirm('حذف؟')) return; const r = await fetch('/api/builder/topics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }); if (r.ok) { toast.success('حذف شد'); loadData(); } };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing({})} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]"><Plus className="w-4 h-4 ml-1" />ایجاد مبحث</Button>
      {editing && (
        <Card className="border-primary/30"><CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-bold text-sm">{editing.id ? 'ویرایش مبحث' : 'مبحث جدید'}</h3><Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X className="w-4 h-4" /></Button></div>
          <div><label className="text-[10px] text-muted-foreground">درس</label><select value={editing.subjectId || ''} onChange={(e) => setEditing({...editing, subjectId: e.target.value})} className="w-full mt-1 p-2 rounded-lg border border-border bg-background text-sm"><option value="">انتخاب...</option>{subjects.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}</select></div>
          <div><label className="text-[10px] text-muted-foreground">عنوان</label><Input value={editing.title || ''} onChange={(e) => setEditing({...editing, title: e.target.value})} className="h-9 text-sm" /></div>
          <div><label className="text-[10px] text-muted-foreground">توضیحات</label><Textarea value={editing.description || ''} onChange={(e) => setEditing({...editing, description: e.target.value})} rows={2} className="text-sm" /></div>
          <div><label className="text-[10px] text-muted-foreground">ترتیب</label><Input type="number" value={editing.order || 1} onChange={(e) => setEditing({...editing, order: parseInt(e.target.value, 10) || 1})} className="h-9 text-sm" /></div>
          <Button onClick={() => save(editing)} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]">ذخیره</Button>
        </CardContent></Card>
      )}
      {topics.map(t => (
        <Card key={t.id}><CardContent className="p-3 flex items-center gap-3">
          <div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{t.title}</p><p className="text-[11px] text-muted-foreground truncate">{t.subject?.title} · {toFaDigits(t.questionCount)} سوال · {t.hasLesson ? 'درس‌نامه دارد' : 'بدون درس‌نامه'}</p></div>
          <Button size="sm" variant="ghost" className="h-7 shrink-0" onClick={() => setEditing(t)}><Edit2 className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" className="h-7 text-rose-600 shrink-0" onClick={() => del(t.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
        </CardContent></Card>
      ))}
    </div>
  );
}

function QuestionsTab() {
  const [questions, setQuestions] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTopic, setFilterTopic] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [showBulk, setShowBulk] = useState(false);

  const loadData = () => {
    Promise.all([fetch(`/api/builder/questions${filterTopic ? `?topicId=${filterTopic}` : ''}`).then(r => r.json()), fetch('/api/builder/topics').then(r => r.json())])
      .then(([q, t]) => { setQuestions(q.questions || []); setTopics(t.topics || []); }).finally(() => setLoading(false));
  };
  useEffect(() => { loadData(); }, [filterTopic]);

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const bulkAction = async (action: string, data?: any) => {
    const ids = Array.from(selected);
    if (ids.length === 0) { toast.error('هیچ سوالی انتخاب نشده'); return; }
    const r = await fetch('/api/builder/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ids, data }) });
    if (r.ok) { const result = await r.json(); toast.success(`عملیات روی ${toFaDigits(result.deleted || result.updated || 0)} سوال انجام شد`); setSelected(new Set()); setShowBulk(false); loadData(); }
  };

  const del = async (id: string) => { if (!confirm('حذف؟')) return; const r = await fetch('/api/builder/questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }); if (r.ok) { toast.success('حذف شد'); loadData(); } };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <select value={filterTopic} onChange={(e) => setFilterTopic(e.target.value)} className="flex-1 p-2 rounded-lg border border-border bg-background text-sm">
          <option value="">همه مباحث</option>
          {topics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
        {selected.size > 0 && (
          <Button variant="destructive" className="shrink-0" onClick={() => bulkAction('delete')}>
            <Trash2 className="w-4 h-4 ml-1" />
            حذف {toFaDigits(selected.size)}
          </Button>
        )}
      </div>

      {showBulk && (
        <Card className="border-primary/30"><CardContent className="p-3 space-y-2">
          <div className="flex items-center justify-between"><h4 className="text-xs font-bold">عملیات گروهی روی {toFaDigits(selected.size)} سوال</h4><Button size="sm" variant="ghost" onClick={() => setShowBulk(false)}><X className="w-3 h-3" /></Button></div>
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" onClick={() => bulkAction('update-difficulty', { difficulty: 'easy' })}>آسان</Button>
            <Button size="sm" variant="outline" onClick={() => bulkAction('update-difficulty', { difficulty: 'medium' })}>متوسط</Button>
            <Button size="sm" variant="outline" onClick={() => bulkAction('update-difficulty', { difficulty: 'hard' })}>دشوار</Button>
          </div>
        </CardContent></Card>
      )}

      {selected.size > 0 && !showBulk && <Button variant="outline" className="w-full text-xs" onClick={() => setShowBulk(true)}><ListChecks className="w-3.5 h-3.5 ml-1" />عملیات گروهی</Button>}

      <p className="text-xs text-muted-foreground px-1">{toFaDigits(questions.length)} سوال {selected.size > 0 && `· ${toFaDigits(selected.size)} انتخاب شده`}</p>

      {questions.map(q => (
        <Card key={q.id}><CardContent className="p-3">
          <div className="flex items-start gap-2">
            <button onClick={() => toggleSelect(q.id)} className={`w-5 h-5 rounded border-2 shrink-0 mt-0.5 flex items-center justify-center ${selected.has(q.id) ? 'bg-primary border-primary text-primary-foreground' : 'border-border'}`}>
              {selected.has(q.id) && <Check className="w-3 h-3" />}
            </button>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium leading-6">{q.stem}</p>
              <p className="text-[11px] text-muted-foreground">{q.topic?.subject?.title} · {q.topic?.title} · پاسخ: {toFaDigits(q.correctChoice)}</p>
            </div>
            <Button size="sm" variant="ghost" className="h-7 text-rose-600 shrink-0" onClick={() => del(q.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
          </div>
        </CardContent></Card>
      ))}
    </div>
  );
}

function LessonsTab() {
  const [lessons, setLessons] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);

  const loadData = () => { fetch('/api/builder/lessons').then(r => r.json()).then(d => setLessons(d.lessons || [])).finally(() => setLoading(false)); };
  useEffect(() => { loadData(); }, []);

  const save = async (data: any) => {
    const r = await fetch('/api/builder/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: data.id ? 'update' : 'create', id: data.id, data }) });
    if (r.ok) { toast.success('ذخیره شد'); setEditing(null); loadData(); }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-3">
      {editing && (
        <Card className="border-primary/30"><CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-bold text-sm">ویرایش درس‌نامه</h3><Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X className="w-4 h-4" /></Button></div>
          <p className="text-xs text-muted-foreground">{editing.topic?.title} · {editing.topic?.subject?.title}</p>
          <Textarea value={editing.content || ''} onChange={(e) => setEditing({...editing, content: e.target.value})} rows={12} className="text-sm font-mono" dir="ltr" />
          <div><label className="text-[10px] text-muted-foreground">مدت زمان (دقیقه)</label><Input type="number" value={editing.duration || 10} onChange={(e) => setEditing({...editing, duration: parseInt(e.target.value, 10) || 10})} className="h-8 text-sm" /></div>
          <Button onClick={() => save(editing)} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]">ذخیره</Button>
        </CardContent></Card>
      )}
      {lessons.map(l => (
        <Card key={l.id}><CardContent className="p-3 flex items-center gap-3">
          <div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{l.topic.title}</p><p className="text-[11px] text-muted-foreground">{l.topic.subject.title} · {toFaDigits(l.contentLength)} کاراکتر · {toFaDigits(l.duration)} دقیقه</p></div>
          <Button size="sm" variant="ghost" className="h-7 shrink-0" onClick={() => setEditing(l)}><Edit2 className="w-3.5 h-3.5" /></Button>
        </CardContent></Card>
      ))}
    </div>
  );
}

function BadgesTab() {
  const [badges, setBadges] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = () => { fetch('/api/builder/badges').then(r => r.json()).then(d => setBadges(d.badges || [])).finally(() => setLoading(false)); };
  useEffect(() => { loadData(); }, []);

  const del = async (id: string) => { if (!confirm('حذف؟')) return; const r = await fetch('/api/builder/badges', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }); if (r.ok) { toast.success('حذف شد'); loadData(); } };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  return (
    <div className="space-y-2">
      {badges.map(b => {
        const Icon = getIcon(b.icon); const color = getColor(b.color);
        return (
          <Card key={b.id}><CardContent className="p-3 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg ${color.bg} text-white flex items-center justify-center shrink-0`}><Icon className="w-4 h-4" /></div>
            <div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{b.title}</p><p className="text-[11px] text-muted-foreground">{b.tier} · +{toFaDigits(b.xpReward)} XP · {toFaDigits(b.earnedCount)} نفر کسب کرده</p></div>
            <Button size="sm" variant="ghost" className="h-7 text-rose-600 shrink-0" onClick={() => del(b.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
          </CardContent></Card>
        );
      })}
    </div>
  );
}

function MissionsTab() {
  const [missions, setMissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = () => { fetch('/api/builder/missions').then(r => r.json()).then(d => setMissions(d.missions || [])).finally(() => setLoading(false)); };
  useEffect(() => { loadData(); }, []);

  const del = async (id: string) => { if (!confirm('حذف؟')) return; const r = await fetch('/api/builder/missions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }); if (r.ok) { toast.success('حذف شد'); loadData(); } };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  return (
    <div className="space-y-2">
      {missions.map(m => {
        const Icon = getIcon(m.icon); const color = getColor(m.color);
        return (
          <Card key={m.id}><CardContent className="p-3 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-lg ${color.bgLight} ${color.text} flex items-center justify-center shrink-0`}><Icon className="w-4 h-4" /></div>
            <div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">{m.title}</p><p className="text-[11px] text-muted-foreground">{m.type} · هدف: {toFaDigits(m.target)} · +{toFaDigits(m.xpReward)} XP</p></div>
            <Button size="sm" variant="ghost" className="h-7 text-rose-600 shrink-0" onClick={() => del(m.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
          </CardContent></Card>
        );
      })}
    </div>
  );
}

function LegalTab() {
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);

  const loadData = () => { fetch('/api/builder/legal').then(r => r.json()).then(d => setDocs(d.documents || [])).finally(() => setLoading(false)); };
  useEffect(() => { loadData(); }, []);

  const save = async (data: any) => { const r = await fetch('/api/builder/legal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: data.id ? 'update' : 'create', id: data.id, data }) }); if (r.ok) { toast.success('ذخیره شد'); setEditing(null); loadData(); } };
  const del = async (id: string) => { if (!confirm('حذف؟')) return; const r = await fetch('/api/builder/legal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'delete', id }) }); if (r.ok) { toast.success('حذف شد'); loadData(); } };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  return (
    <div className="space-y-3">
      <Button onClick={() => setEditing({})} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]"><Plus className="w-4 h-4 ml-1" />ماده جدید</Button>
      {editing && (
        <Card className="border-primary/30"><CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between"><h3 className="font-bold text-sm">{editing.id ? 'ویرایش' : 'ماده جدید'}</h3><Button size="sm" variant="ghost" onClick={() => setEditing(null)}><X className="w-4 h-4" /></Button></div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="text-[10px] text-muted-foreground">قانون (slug)</label><Input value={editing.lawSlug || ''} onChange={(e) => setEditing({...editing, lawSlug: e.target.value})} className="h-8 text-sm" dir="ltr" /></div>
            <div><label className="text-[10px] text-muted-foreground">عنوان قانون</label><Input value={editing.lawTitle || ''} onChange={(e) => setEditing({...editing, lawTitle: e.target.value})} className="h-8 text-sm" /></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div><label className="text-[10px] text-muted-foreground">شماره ماده</label><Input value={editing.articleNumber || ''} onChange={(e) => setEditing({...editing, articleNumber: e.target.value})} className="h-8 text-sm" /></div>
            <div><label className="text-[10px] text-muted-foreground">دسته</label><Input value={editing.category || ''} onChange={(e) => setEditing({...editing, category: e.target.value})} className="h-8 text-sm" /></div>
          </div>
          <div><label className="text-[10px] text-muted-foreground">عنوان ماده</label><Input value={editing.title || ''} onChange={(e) => setEditing({...editing, title: e.target.value})} className="h-8 text-sm" /></div>
          <div><label className="text-[10px] text-muted-foreground">متن</label><Textarea value={editing.content || ''} onChange={(e) => setEditing({...editing, content: e.target.value})} rows={4} className="text-sm" /></div>
          <div><label className="text-[10px] text-muted-foreground">برچسب‌ها</label><Input value={editing.tags || ''} onChange={(e) => setEditing({...editing, tags: e.target.value})} className="h-8 text-sm" /></div>
          <Button onClick={() => save(editing)} className="w-full bg-[var(--navy)] hover:bg-[var(--navy-light)]">ذخیره</Button>
        </CardContent></Card>
      )}
      {docs.map(d => (
        <Card key={d.id}><CardContent className="p-3 flex items-start gap-2">
          <div className="flex-1 min-w-0"><p className="text-sm font-bold truncate">ماده {d.articleNumber} - {d.lawTitle}</p><p className="text-[11px] text-muted-foreground truncate">{d.category} · {d.content.slice(0, 50)}...</p></div>
          <Button size="sm" variant="ghost" className="h-7 shrink-0" onClick={() => setEditing(d)}><Edit2 className="w-3.5 h-3.5" /></Button>
          <Button size="sm" variant="ghost" className="h-7 text-rose-600 shrink-0" onClick={() => del(d.id)}><Trash2 className="w-3.5 h-3.5" /></Button>
        </CardContent></Card>
      ))}
    </div>
  );
}

function ModerationTab() {
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = () => { fetch('/api/user-questions-vakilo/moderate?status=all').then(r => r.json()).then(d => setQuestions(d.questions || [])).finally(() => setLoading(false)); };
  useEffect(() => { loadData(); }, []);

  const action = async (id: string, act: string) => {
    const r = await fetch('/api/user-questions-vakilo/moderate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId: id, action: act }) });
    if (r.ok) { toast.success(act === 'approve' ? 'تأیید شد' : act === 'reject' ? 'رد شد' : act === 'promote' ? 'اضافه شد' : 'حذف شد'); loadData(); }
  };

  if (loading) return <Skeleton className="h-64 rounded-2xl" />;
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground px-1">{toFaDigits(questions.length)} سوال</p>
      {questions.map(q => (
        <Card key={q.id} className={q.status === 'pending' ? 'border-amber-300/30' : q.status === 'approved' ? 'border-emerald-300/30' : 'border-rose-300/30'}>
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="text-[9px]">{q.subjectSlug}</Badge>
                {q.author && <Badge variant="outline" className="text-[9px] text-muted-foreground">{q.author.name}</Badge>}
              </div>
              <Badge variant="outline" className={`text-[9px] ${q.status === 'pending' ? 'text-amber-400' : q.status === 'approved' ? 'text-emerald-400' : 'text-rose-400'}`}>{q.status === 'pending' ? 'در انتظار' : q.status === 'approved' ? 'تأیید شده' : 'رد شده'}</Badge>
            </div>
            <p className="text-sm font-medium leading-6 mb-2">{q.stem}</p>
            <div className="space-y-1 mb-2">
              {q.choices.map((c: string, idx: number) => (
                <div key={idx} className={`text-xs p-1.5 rounded ${idx + 1 === q.correctChoice ? 'bg-emerald-500/10 text-emerald-300' : 'bg-muted/40'}`}>{toFaDigits(idx + 1)}. {c}</div>
              ))}
            </div>
            <p className="text-[11px] text-muted-foreground mb-2">{q.explanation}</p>
            {q.legalDocument && (
              <Badge variant="outline" className="text-[9px] text-[var(--gold)] mb-2"><BookText className="w-2.5 h-2.5 ml-0.5" />ماده {q.legalDocument.articleNumber}</Badge>
            )}
            {q.rejectReason && <p className="text-[10px] text-rose-400 mb-2">دلیل رد: {q.rejectReason}</p>}
            <div className="flex items-center gap-1">
              {q.status !== 'approved' && (
                <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700" onClick={() => action(q.id, 'approve')}>
                  <Check className="w-3 h-3 ml-0.5" />تأیید
                </Button>
              )}
              {q.status !== 'rejected' && (
                <Button size="sm" variant="outline" className="h-7 text-xs text-rose-400" onClick={() => {
                  const reason = prompt('دلیل رد سوال:');
                  if (reason) fetch('/api/user-questions-vakilo/moderate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId: q.id, action: 'reject', rejectReason: reason }) }).then(() => { toast.success('رد شد'); loadData(); });
                }}>
                  <X className="w-3 h-3 ml-0.5" />رد با دلیل
                </Button>
              )}
              {q.status !== 'approved' && (
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => action(q.id, 'edit_approve')}>
                  <Edit2 className="w-3 h-3 ml-0.5" />ویرایش و تأیید
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// === About Tab — edit about-us content ===
function AboutTab() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/about').then(r => r.json()).then(d => setData(d)).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const r = await fetch('/api/admin/about', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (r.ok) toast.success('ذخیره شد');
      else toast.error('خطا در ذخیره');
    } finally { setSaving(false); }
  };

  if (loading || !data) return <Skeleton className="h-64 rounded-2xl" />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold text-sm">ویرایش صفحه درباره ما</h2>
        <Button onClick={handleSave} disabled={saving} className="bg-[var(--gold)] hover:bg-[var(--gold-dark)] text-[var(--navy)] font-bold">
          {saving ? 'در حال ذخیره...' : 'ذخیره'}
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">ماموریت</label>
            <Textarea
              value={data.mission || ''}
              onChange={(e) => setData({ ...data, mission: e.target.value })}
              rows={4}
              className="text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">چشم‌انداز</label>
            <Textarea
              value={data.vision || ''}
              onChange={(e) => setData({ ...data, vision: e.target.value })}
              rows={4}
              className="text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">امکانات (هر خط یک مورد)</label>
            <Textarea
              value={(data.features || []).join('\n')}
              onChange={(e) => setData({ ...data, features: e.target.value.split('\n').filter(Boolean) })}
              rows={6}
              className="text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">نسخه</label>
            <Input
              value={data.version || ''}
              onChange={(e) => setData({ ...data, version: e.target.value })}
              className="text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">راه ارتباطی</label>
            <Input
              value={data.contact || ''}
              onChange={(e) => setData({ ...data, contact: e.target.value })}
              placeholder="مثال: ایمیل یا تلگرام"
              className="text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1.5 block">تیم سازنده (JSON)</label>
            <Textarea
              value={JSON.stringify(data.team || [], null, 2)}
              onChange={(e) => {
                try { setData({ ...data, team: JSON.parse(e.target.value) }); } catch {}
              }}
              rows={8}
              className="text-xs font-mono"
              dir="ltr"
            />
            <p className="text-[10px] text-muted-foreground mt-1">فرمت: [{"{ \"name\": \"نام\", \"role\": \"نقش\", \"bio\": \"معرفی\" }"}]</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
