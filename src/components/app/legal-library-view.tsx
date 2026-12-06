'use client';

import { useEffect, useState, useCallback } from 'react';
import { useNav } from '@/store/nav';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
  BookText, Search, ChevronRight, X, Copy, Check, Bookmark,
  Gavel, ScrollText, ShieldAlert, Briefcase, Landmark, Globe,
  ChevronLeft, ArrowLeft, Brain, BookOpen, ChevronDown,
} from 'lucide-react';
import { toFaDigits, getIcon, getColor } from '@/lib/icons';
import { ScrollReveal } from './scroll-reveal';
import { VakiloScaleIcon } from './vakilo-scale-icon';

const PAGE_SIZE = 60;

const LAW_ICONS: Record<string, any> = {
  'civil-code': VakiloScaleIcon,
  'penal-code': Gavel,
  'civil-procedure': ScrollText,
  'criminal-procedure': ShieldAlert,
  'commercial-code': Briefcase,
  'constitution': Landmark,
  'private-international-law': Globe,
};

// Highlight search term in text
function highlightText(text: string, query: string): React.ReactNode {
  if (!query || query.length < 2) return text;
  const parts = text.split(new RegExp(`(${query})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={i} className="bg-[var(--gold)]/30 text-[var(--gold)] rounded px-0.5">{part}</mark>
      : part
  );
}

export function LegalLibraryView() {
  const setView = useNav((s) => s.setView);
  const [view, setViewMode] = useState<'list' | 'article'>('list');
  const [search, setSearch] = useState('');
  const [activeLaw, setActiveLaw] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [articleData, setArticleData] = useState<any>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [copied, setCopied] = useState('');

  const loadData = useCallback(() => {
    setLoading(true);
    let url = '/api/legal-library/search?';
    const params: string[] = [];
    if (search) params.push(`q=${encodeURIComponent(search)}`);
    if (activeLaw) params.push(`law=${activeLaw}`);
    if (!search) params.push(`limit=${PAGE_SIZE}`, 'offset=0');
    url += params.join('&');
    fetch(url).then(r => r.json()).then(d => {
      // Normalize: if API returns flat articles array; if search, returns laws grouped
      if (d.articles && !d.laws) {
        const byLaw = new Map<string, { lawSlug: string; lawTitle: string; articles: any[] }>();
        for (const a of d.articles) {
          if (!byLaw.has(a.lawSlug)) {
            byLaw.set(a.lawSlug, { lawSlug: a.lawSlug, lawTitle: a.lawTitle, articles: [] });
          }
          byLaw.get(a.lawSlug)!.articles.push(a);
        }
        setData({
          laws: Array.from(byLaw.values()),
          total: d.total ?? d.articles.length,
          hasMore: !!d.hasMore,
          allLaws: d.allLaws,
          loadedCount: d.articles.length,
        });
      } else {
        setData(d);
      }
    }).finally(() => setLoading(false));
  }, [search, activeLaw]);

  useEffect(() => {
    const t = setTimeout(loadData, search ? 300 : 0);
    return () => clearTimeout(t);
  }, [search, activeLaw, loadData]);

  const loadMore = useCallback(() => {
    if (loadingMore || !data?.hasMore) return;
    setLoadingMore(true);
    const offset = data.loadedCount || 0;
    let url = '/api/legal-library/search?';
    const params: string[] = [`limit=${PAGE_SIZE}`, `offset=${offset}`];
    if (search) params.push(`q=${encodeURIComponent(search)}`);
    if (activeLaw) params.push(`law=${activeLaw}`);
    fetch(url + params.join('&')).then(r => r.json()).then(d => {
      setData((prev: any) => {
        if (!prev?.laws) return prev;
        const byLaw = new Map<string, any>(prev.laws.map((l: any) => [l.lawSlug, { ...l, articles: [...l.articles] }]));
        for (const a of d.articles) {
          if (!byLaw.has(a.lawSlug)) {
            byLaw.set(a.lawSlug, { lawSlug: a.lawSlug, lawTitle: a.lawTitle, articles: [] });
          }
          byLaw.get(a.lawSlug)!.articles.push(a);
        }
        return {
          ...prev,
          laws: Array.from(byLaw.values()),
          loadedCount: offset + d.articles.length,
          hasMore: !!d.hasMore,
        };
      });
    }).finally(() => setLoadingMore(false));
  }, [search, activeLaw, data, loadingMore]);

  // Auto-open article if we came from bookmarks via sessionStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const articleId = sessionStorage.getItem('vakilo:openArticleId');
    if (articleId) {
      sessionStorage.removeItem('vakilo:openArticleId');
      setViewMode('article');
      setArticleLoading(true);
      fetch(`/api/legal-library/article?id=${articleId}`)
        .then(r => r.json())
        .then(d => setArticleData(d))
        .finally(() => setArticleLoading(false));
    }
  }, []);

  const openArticle = async (articleId: string) => {
    setViewMode('article');
    setArticleLoading(true);
    try {
      const r = await fetch(`/api/legal-library/article?id=${articleId}`);
      const d = await r.json();
      setArticleData(d);
    } catch { toast.error('خطا'); }
    finally { setArticleLoading(false); }
  };

  const copyArticle = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('کپی شد');
    setTimeout(() => setCopied(''), 2000);
  };

  const toggleBookmark = async (articleId: string) => {
    const r = await fetch('/api/legal-library/article', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId }),
    });
    if (r.ok) {
      const result = await r.json();
      toast.success(result.bookmarked ? 'نشان شد' : 'حذف از نشان‌شده‌ها');
      if (articleData) {
        setArticleData({ ...articleData, isBookmarked: result.bookmarked });
      }
    }
  };

  // Article detail view
  if (view === 'article') {
    if (articleLoading || !articleData) {
      return <div className="space-y-4"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>;
    }
    const a = articleData.article;
    const isRepealed = (a.tags || '').includes('حذف‌شده');
    return (
      <div className="space-y-4">
        <button onClick={() => setViewMode('list')} className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ChevronRight className="w-4 h-4" />بازگشت به فهرست
        </button>

        {/* Article card */}
        <Card className="glass-card">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="text-sm font-bold">ماده {a.articleNumber}</Badge>
                <span className="text-sm text-muted-foreground">{a.lawTitle}</span>
                {isRepealed && (
                  <Badge className="bg-amber-500/15 text-amber-600 border border-amber-500/30 text-[10px]">حذف‌شده از قانون</Badge>
                )}
              </div>
              <div className="flex gap-1">
                <button onClick={() => copyArticle(`ماده ${a.articleNumber} ${a.lawTitle}\n${a.content}`, a.id)}
                  className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground">
                  {copied === a.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                </button>
                <button onClick={() => toggleBookmark(a.id)}
                  className={`p-1.5 rounded-lg hover:bg-muted ${articleData.isBookmarked ? 'text-[var(--gold)]' : 'text-muted-foreground'}`}>
                  <Bookmark className={`w-4 h-4 ${articleData.isBookmarked ? 'fill-current' : ''}`} />
                </button>
              </div>
            </div>
            {a.title && <p className="text-sm font-semibold mb-3">{a.title}</p>}
            <p className="serif-legal text-base leading-9 whitespace-pre-line">{a.content}</p>
            {a.category && <Badge variant="secondary" className="mt-3 text-xs">{a.category}</Badge>}
          </CardContent>
        </Card>

        {/* Prev/Next */}
        <div className="flex justify-between gap-2">
          {articleData.prev ? (
            <Button variant="outline" size="sm" onClick={() => openArticle(articleData.prev.id)} className="text-xs">
              <ChevronRight className="w-3.5 h-3.5" />
              ماده {articleData.prev.articleNumber}
            </Button>
          ) : <div />}
          {articleData.next ? (
            <Button variant="outline" size="sm" onClick={() => openArticle(articleData.next.id)} className="text-xs">
              ماده {articleData.next.articleNumber}
              <ChevronLeft className="w-3.5 h-3.5" />
            </Button>
          ) : <div />}
        </div>

        {/* Related questions */}
        {articleData.relatedQuestions?.length > 0 && (
          <Card className="glass-card">
            <CardContent className="p-4">
              <h3 className="font-bold text-sm mb-3 flex items-center gap-2"><Brain className="w-4 h-4 text-[var(--gold)]" />سوالات مرتبط</h3>
              <div className="space-y-2">
                {articleData.relatedQuestions.map((q: any) => (
                  <button key={q.id}
                    onClick={() => setView({ name: 'subjects' })}
                    className="w-full text-right p-2.5 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors">
                    <p className="text-xs font-medium line-clamp-1">{q.stem}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-[9px]">{q.topic.subject.title}</Badge>
                      <span className="text-[9px] text-muted-foreground">{q.difficulty}</span>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Related lessons */}
        {articleData.relatedLessons?.length > 0 && (
          <Card className="glass-card">
            <CardContent className="p-4">
              <h3 className="font-bold text-sm mb-3 flex items-center gap-2"><BookOpen className="w-4 h-4 text-[var(--gold)]" />درس‌نامه‌های مرتبط</h3>
              <div className="space-y-2">
                {articleData.relatedLessons.map((l: any) => (
                  <button key={l.lessonId}
                    onClick={() => setView({ name: 'lesson', topicId: l.topicId })}
                    className="w-full text-right p-2.5 rounded-lg bg-muted/40 hover:bg-muted/60 transition-colors">
                    <p className="text-xs font-medium">{l.subject.title} - {l.topicTitle}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // List view
  const lawsForChips: any[] = data?.allLaws
    ? data.allLaws.map((l: any) => ({ lawSlug: l.slug, lawTitle: l.title, count: l.count }))
    : (data?.laws || []);

  return (
    <div className="space-y-4">
      <ScrollReveal type="fade">
        <header className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[var(--gold)] text-[var(--navy)] flex items-center justify-center shadow-lg">
            <BookText className="w-5 h-5" />
          </div>
          <div>
            <span className="kicker">کتابخانه حقوقی</span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">قوانین</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">مواد قانونی با جستجوی زنده</p>
          </div>
        </header>
      </ScrollReveal>

      {/* Search */}
      <ScrollReveal type="up" delay={100}>
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="جستجو در متن مواد قانون..." value={search} onChange={(e) => setSearch(e.target.value)} className="pr-10 bg-card border-border" />
          {search && <button onClick={() => setSearch('')} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"><X className="w-4 h-4" /></button>}
        </div>
      </ScrollReveal>

      {/* Law filter */}
      {!search && lawsForChips.length > 0 && (
        <ScrollReveal type="up" delay={150}>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            <button onClick={() => setActiveLaw('')} className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 ${!activeLaw ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-card border border-border text-muted-foreground'}`}>
              همه
            </button>
            {lawsForChips.map((law: any) => {
              const Icon = LAW_ICONS[law.lawSlug] || BookText;
              return (
                <button key={law.lawSlug} onClick={() => setActiveLaw(law.lawSlug)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 flex items-center gap-1 ${activeLaw === law.lawSlug ? 'bg-[var(--gold)] text-[var(--navy)]' : 'bg-card border border-border text-muted-foreground'}`}>
                  <Icon className="w-3 h-3" />{law.lawTitle}
                  {law.count && <span className="opacity-60">({toFaDigits(law.count)})</span>}
                </button>
              );
            })}
          </div>
        </ScrollReveal>
      )}

      {/* Results */}
      {loading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>
      ) : !data || (data.total === 0 && !data.laws?.length) ? (
        <Card className="glass-card"><CardContent className="p-8 text-center text-muted-foreground text-sm">نتیجه‌ای یافت نشد</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {data.total !== undefined && <p className="text-xs text-muted-foreground px-1">{toFaDigits(data.total)} ماده یافت شد</p>}
          {data.laws?.map((lawGroup: any) => (
            <div key={lawGroup.lawSlug} className="space-y-2">
              {!search && <h3 className="text-sm font-bold px-1 flex items-center gap-2"><BookText className="w-4 h-4 text-[var(--gold)]" />{lawGroup.lawTitle}<Badge variant="outline" className="text-[9px]">{toFaDigits(lawGroup.articles.length)}</Badge></h3>}
              {lawGroup.articles.map((article: any) => (
                <Card key={article.id} className="glass-card card-lift cursor-pointer hover:border-[var(--gold)]/30" onClick={() => openArticle(article.id)}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <Badge variant="outline" className="text-[10px] shrink-0">ماده {article.articleNumber}</Badge>
                      {article.category && <Badge variant="secondary" className="text-[9px]">{article.category}</Badge>}
                    </div>
                    {article.title && <p className="text-xs font-medium mb-1">{highlightText(article.title, search)}</p>}
                    <p className={`serif-legal text-xs text-muted-foreground leading-6 whitespace-pre-line ${search ? '' : 'line-clamp-2'}`}>{highlightText(article.content, search)}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ))}

          {/* Load more */}
          {data.hasMore && (
            <Button variant="outline" className="w-full rounded-2xl" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? <span className="animate-pulse">در حال بارگذاری…</span> : (
                <span className="flex items-center gap-1.5">
                  <ChevronDown className="w-4 h-4" />
                  نمایش مواد بیشتر
                  {data.total !== undefined && (
                    <span className="text-[10px] text-muted-foreground">
                      ({toFaDigits(data.loadedCount || 0)} از {toFaDigits(data.total)})
                    </span>
                  )}
                </span>
              )}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
