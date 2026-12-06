'use client';

import { useEffect, useState } from 'react';
import { useSearchStore } from '@/store/search';
import { useNav } from '@/store/nav';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getIcon, getColor, toFaDigits } from '@/lib/icons';
import {
  Search, X, BookOpen, Brain, BookText, ArrowLeft, CornerDownLeft,
  Home, Dumbbell, FileText, History, BarChart3, Layers, RefreshCw, Bookmark,
  Landmark, Users, Swords, Trophy, User, Compass, CornerDownRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { useFlashcardsUi } from '@/store/flashcards-ui';

// Pinned navigation shortcuts — lets users FIND features by name,
// not just content. Shown above content results when matched.
const SECTIONS: Array<{
  view: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  keywords: string[];
  preTab?: string;
}> = [
  { view: 'dashboard', title: 'خانه', subtitle: 'صفحه اصلی و خلاصه پیشرفت', icon: Home, keywords: ['خانه', 'main', 'داشبورد', 'صفحه اصلی', 'مسیر'] },
  { view: 'practice', title: 'تمرین نامحدود', subtitle: 'سوال بی‌پایان از همه درس‌ها', icon: Dumbbell, keywords: ['تمرین', 'نامحدود', 'تمرین نامحدود', 'سوال', 'چهارگزینه', 'تست'] },
  { view: 'flashcards', title: 'فلش‌کارت‌های من', subtitle: 'ساخت و مرور فلش‌کارت‌های خودت', icon: Layers, keywords: ['فلش', 'فلشکارت', 'فلش‌کارت', 'کارت', 'کارت‌های من'], preTab: 'mine' },
  { view: 'exam-config', title: 'آزمون جامع', subtitle: 'شبیه‌ساز آزمون واقعی وکالت', icon: FileText, keywords: ['آزمون', 'جامع', 'شبیه‌ساز', 'ازمون'] },
  { view: 'past-exams', title: 'آزمون سال‌های قبل', subtitle: 'سوالات واقعی آزمون‌های گذشته', icon: History, keywords: ['سال', 'سال‌ها', 'گذشته', 'قبل', 'نمونه سوال'] },
  { view: 'study-plan', title: 'برنامه و تحلیل', subtitle: 'برنامه‌ریزی هوشمند و آمار', icon: BarChart3, keywords: ['برنامه', 'برنامه‌ریزی', 'تحلیل', 'آمار', 'کارنامه'] },
  { view: 'review', title: 'مرور فاصله‌دار', subtitle: 'مرور هوشمند سوالات اشتباه', icon: RefreshCw, keywords: ['مرور', 'فاصله‌دار', 'اشتباه', 'پیازده'] },
  { view: 'bookmarks', title: 'سوالات نشان‌شده', subtitle: 'سوالات ذخیره‌شده برای مرور', icon: Bookmark, keywords: ['نشان', 'ذخیره', 'بوکمارک', 'علاقه'] },
  { view: 'legal-library', title: 'قوانین', subtitle: 'متن کامل مواد قانونی', icon: Landmark, keywords: ['قانون', 'قوانین', 'ماده', 'مواد', 'کتابخانه'] },
  { view: 'user-lessons', title: 'درس‌نامه‌های کاربران', subtitle: 'جزوه‌های ساخته‌شده توسط بقیه', icon: Users, keywords: ['درس‌نامه', 'درسنامه', 'مردم', 'جزوه', 'کاربران'] },
  { view: 'battle', title: 'رقابت زنده', subtitle: 'نبرد سوالی هم‌زمان با دوستان', icon: Swords, keywords: ['رقابت', 'نبرد', 'battle', 'زنده', 'دو نفره'] },
  { view: 'league', title: 'لیگ هفتگی', subtitle: 'رقابت هفتگی بر اساس XP', icon: Trophy, keywords: ['لیگ', 'هفتگی', 'رقابت هفتگی'] },
  { view: 'leaderboard', title: 'رتبه‌بندی', subtitle: 'جایگاه تو بین همه کاربران', icon: Trophy, keywords: ['رتبه', 'رتبه‌بندی', 'برترین‌ها'] },
  { view: 'achievements', title: 'دستاوردها', subtitle: 'نشان‌ها و جوایز کسب‌شده', icon: Trophy, keywords: ['دستاورد', 'نشان', 'مدال', 'جوایز'] },
  { view: 'profile', title: 'پروفایل', subtitle: 'اطلاعات حساب و تنظیمات', icon: User, keywords: ['پروفایل', 'حساب', 'اطلاعات', 'رمز'] },
];

function matchSections(query: string) {
  const q = query.trim().replace(/\s+/g, ' ');
  if (q.length < 2) return [];
  return SECTIONS.filter((s) =>
    s.title.includes(q) ||
    s.keywords.some((k) => k.includes(q) || q.includes(k)),
  ).slice(0, 4);
}

interface SearchResult {
  type: 'subject' | 'topic' | 'question' | 'legal' | 'lesson';
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  slug?: string;
  topicId?: string;
  questionId?: string;
  lawSlug?: string;
  articleNumber?: string;
}

const TYPE_LABELS: Record<string, string> = {
  subject: 'درس',
  topic: 'مبحث',
  question: 'سوال',
  legal: 'ماده قانونی',
  lesson: 'درس‌نامه',
};

const TYPE_ICONS: Record<string, any> = {
  subject: VakiloScaleIcon,
  topic: BookOpen,
  question: Brain,
  legal: BookText,
  lesson: BookOpen,
};

export function GlobalSearch() {
  const { open, setOpen, query, setQuery } = useSearchStore();
  const setView = useNav((s) => s.setView);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
      if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, setOpen]);

  // Search with debounce
  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
      return;
    }
    if (query.length < 2) {
      setResults([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        const d = await r.json();
        if (!cancelled) {
          setResults(d.results || []);
          setSelectedIndex(0);
        }
      } catch (e) {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);

    return () => { cancelled = true; clearTimeout(t); };
  }, [query, open, setQuery]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        handleSelect(results[selectedIndex]);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, results, selectedIndex]);

  if (!open) return null;

  const sectionHits = matchSections(query);

  const handleSelect = (result: SearchResult) => {
    switch (result.type) {
      case 'subject':
        if (result.slug) setView({ name: 'subject', slug: result.slug });
        break;
      case 'topic':
      case 'lesson':
        if (result.topicId) setView({ name: 'lesson', topicId: result.topicId });
        break;
      case 'question':
        // Navigate to subject of the question (since we don't have a question detail view)
        setView({ name: 'subjects' });
        break;
      case 'legal':
        setView({ name: 'legal-library' });
        break;
    }
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[10vh] px-4 fade-in">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />

      {/* Modal */}
      <div className="relative w-full max-w-xl bg-card rounded-2xl shadow-2xl border border-border overflow-hidden slide-up-fade">
        {/* Search input */}
        <div className="flex items-center gap-2 p-3 border-b border-border">
          <Search className="w-5 h-5 text-muted-foreground shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جستجوی درس، مبحث، سوال، ماده قانونی..."
            className="flex-1 bg-transparent outline-none text-sm sm:text-base placeholder:text-muted-foreground"
          />
          <kbd className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-muted-foreground bg-muted rounded shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div data-lenis-prevent className="max-h-[60vh] overflow-y-auto">
          {/* Section shortcuts (navigation help) */}
          {!loading && query.length >= 2 && sectionHits.length > 0 && (
            <div className="p-2 border-b border-border">
              <p className="text-[10px] font-bold text-muted-foreground px-2 mb-1 flex items-center gap-1">
                <Compass className="w-3 h-3" />
                رفتن به بخش
              </p>
              {sectionHits.map((s) => {
                const Icon = s.icon;
                return (
                  <button
                    key={`sec-${s.view}`}
                    onClick={() => {
                      if (s.preTab === 'mine') {
                        useFlashcardsUi.getState().setInitialTab('mine');
                      }
                      setView({ name: s.view } as never); setOpen(false);
                    }}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg text-right transition-colors hover:bg-[var(--gold)]/10"
                  >
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-[var(--gold)]/15 text-[var(--gold)]">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{s.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{s.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-bold text-[var(--gold)] bg-[var(--gold)]/10 px-1.5 py-0.5 rounded shrink-0 flex items-center gap-0.5">
                      <CornerDownRight className="w-3 h-3" />
                      بخش
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {loading ? (
            <div className="p-3 space-y-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-12 rounded-lg" />
              ))}
            </div>
          ) : query.length < 2 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-50" />
              <p>حداقل ۲ حرف تایپ کنید</p>
              <p className="text-xs mt-1">جستجوی دروس، مباحث، سوالات، مواد قانونی یا نام بخش‌ها (مثل «فلش‌کارت»)</p>
            </div>
          ) : results.length === 0 ? (
            sectionHits.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                <p>نتیجه‌ای یافت نشد</p>
                <p className="text-xs mt-1">عبارت دیگری را امتحان کنید</p>
              </div>
            ) : null
          ) : (
            <div className="p-2">
              {results.map((result, idx) => {
                const Icon = TYPE_ICONS[result.type] || getIcon(result.icon);
                const color = getColor(result.color);
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={`${result.type}-${result.id}`}
                    onClick={() => handleSelect(result)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      'w-full flex items-center gap-3 p-2.5 rounded-lg text-right transition-colors',
                      isSelected ? 'bg-primary/10' : 'hover:bg-muted/50',
                    )}
                  >
                    <div className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                      color.bgLight, color.text,
                    )}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{result.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{result.subtitle}</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground bg-muted/50 px-1.5 py-0.5 rounded shrink-0">
                      {TYPE_LABELS[result.type]}
                    </span>
                    {isSelected && (
                      <CornerDownLeft className="w-3.5 h-3.5 text-primary shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-3 py-2 border-t border-border flex items-center justify-between text-[10px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="bg-muted px-1 py-0.5 rounded">↑↓</kbd>
              حرکت
            </span>
            <span className="flex items-center gap-1">
              <kbd className="bg-muted px-1 py-0.5 rounded">↵</kbd>
              انتخاب
            </span>
          </div>
          <span>{toFaDigits(results.length)} نتیجه</span>
        </div>
      </div>
    </div>
  );
}
