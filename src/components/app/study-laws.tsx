'use client';

import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { toast } from 'sonner';
import { getSubjectIcon, toFaDigits } from '@/lib/icons';
import { getChapterIcon, getTopicIcon } from './chapter-art';

type Subject = { id: string; slug: string; title: string; icon: string };
type Topic = { id: string; title: string; description?: string; chapter?: string | null; chapterOrder?: number | null };
type Group = { name: string; order: number; topics: Topic[] };
type Article = { id: string; lawTitle: string; articleNumber: string; title?: string | null; content: string };
type Screen = 'subjects' | 'chapters' | 'topics' | 'articles';

export function StudyLaws({ subjects, loadingSubjects, onLegacy }: { subjects: Subject[]; loadingSubjects: boolean; onLegacy: () => void }) {
  const [screen, setScreen] = useState<Screen>('subjects');
  const [topics, setTopics] = useState<Topic[]>([]);
  const [chapter, setChapter] = useState<Group | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [mapped, setMapped] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const request = useRef(0);
  const groups = useMemo(() => {
    const result: Group[] = [];
    for (const t of topics) {
      const name = t.chapter || 'سایر مباحث';
      let g = result.find(x => x.name === name);
      if (!g) { g = { name, order: t.chapterOrder ?? 999, topics: [] }; result.push(g); }
      g.topics.push(t);
    }
    return result.sort((a, b) => a.order - b.order);
  }, [topics]);
  const openCivil = async () => {
    const seq = ++request.current; setScreen('chapters'); setLoading(true); setError(''); setTopics([]);
    try {
      const r = await fetch('/api/subjects/civil-law?studyStructure=1', { cache: 'no-store' });
      if (!r.ok) throw Error(); const d = await r.json();
      if (request.current === seq) setTopics(d.subject?.topics || []);
    } catch { if (request.current === seq) setError('بارگذاری فصل‌ها ممکن نشد؛ دوباره تلاش کنید.'); }
    finally { if (request.current === seq) setLoading(false); }
  };
  const load = async (t: Topic, offset = 0) => {
    const seq = ++request.current; setTopic(t); setScreen('articles'); setLoading(true); setError('');
    if (!offset) { setArticles([]); setTotal(0); setMore(false); }
    try {
      const r = await fetch(`/api/subjects/laws?studyTopic=${encodeURIComponent(t.id)}&offset=${offset}`, { cache: 'no-store' });
      if (!r.ok) throw Error(); const d = await r.json();
      if (request.current === seq) { setArticles(prev => offset ? [...prev, ...(d.articles || [])] : d.articles || []); setTotal(d.total || 0); setMore(!!d.hasMore); setMapped(!!d.mapped); }
    } catch { if (request.current === seq) setError('بارگذاری مواد ممکن نشد؛ دوباره تلاش کنید.'); }
    finally { if (request.current === seq) setLoading(false); }
  };
  const back = () => {
    ++request.current; setLoading(false); setError('');
    if (screen === 'articles') { setTopic(null); setScreen('topics'); }
    else if (screen === 'topics') { setChapter(null); setScreen('chapters'); }
    else setScreen('subjects');
  };
  const share = async (a: Article) => {
    // The current app has no /share/law route; share the actual text rather than a broken link.
    const text = `ماده ${a.articleNumber} — ${a.lawTitle}\n${a.content}`;
    try { if (navigator.share) await navigator.share({ title: `ماده ${a.articleNumber}`, text }); else if (navigator.clipboard) { await navigator.clipboard.writeText(text); toast.success('متن ماده کپی شد'); } else throw Error(); }
    catch { toast.error('اشتراک‌گذاری ممکن نشد'); }
  };
  const bookmark = async (a: Article) => {
    try { const r = await fetch('/api/legal-library/article', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ articleId: a.id }) }); if (!r.ok) throw Error(); const d = await r.json(); toast.success(d.bookmarked ? 'ماده نشان شد' : 'نشان ماده حذف شد'); }
    catch { toast.error('ثبت نشان ممکن نشد'); }
  };
  return <div className="study-laws space-y-3">
    {screen !== 'subjects' && <button type="button" className="vk-push flex items-center gap-1 text-sm text-muted-foreground" onClick={back}><ChevronRight size={16}/>{screen === 'articles' ? 'بازگشت به سرفصل‌ها' : screen === 'topics' ? 'بازگشت به فصل‌ها' : 'بازگشت به دروس'}</button>}
    {error && <div role="alert" className="text-sm text-rose-500">{error} <button type="button" className="vk-push underline" onClick={() => screen === 'articles' && topic ? load(topic) : openCivil()}>تلاش دوباره</button></div>}
    {loading && <p className="text-sm text-muted-foreground" role="status">در حال بارگذاری…</p>}
    {screen === 'subjects' && <div className="space-y-2">
      <h2 className="font-bold text-sm px-1">قوانین به تفکیک دروس</h2>
      {loadingSubjects && <p className="text-sm text-muted-foreground">در حال بارگذاری…</p>}
      {subjects.map(s => { const Icon = getSubjectIcon(s.icon, s.slug); const civil = s.slug === 'civil-law'; return <button key={s.id} type="button" disabled={!civil} onClick={openCivil} className="vk-push vk-law-row glass-card disabled:opacity-55"><span className="vk-law-icon"><Icon className="w-6 h-6"/></span><span className="flex-1 text-right"><strong className="block">{s.title}</strong><small className="text-muted-foreground">{civil ? 'فصل‌ها و سرفصل‌های مطابق مباحث درسی' : 'در حال ساخت'}</small></span>{civil && <ChevronLeft size={18}/>}</button>; })}
      <button type="button" onClick={onLegacy} className="vk-push text-xs underline text-muted-foreground">مرور قوانین دیگر به روش قبلی</button>
    </div>}
    {screen === 'chapters' && <div className="vk-law-box"><h2 className="font-bold">فصل‌های حقوق مدنی</h2><p className="text-xs text-muted-foreground">فصل‌ها از ساختار مباحث درسی خوانده می‌شوند.</p>{groups.map(g => { const Icon = getChapterIcon(g.name); return <button type="button" key={g.name} className="vk-push vk-law-row" onClick={() => { setChapter(g); setScreen('topics'); }}><span className="vk-law-icon"><Icon size={20}/></span><span className="flex-1 text-right font-bold">{g.name}<small className="block text-muted-foreground font-normal">{toFaDigits(g.topics.length)} سرفصل</small></span><ChevronLeft size={18}/></button>; })}</div>}
    {screen === 'topics' && <div className="vk-law-box"><h2 className="font-bold">{chapter?.name}</h2><p className="text-xs text-muted-foreground">یک سرفصل را برای مشاهده مواد مرتبط انتخاب کنید.</p>{chapter?.topics.map(t => { const Icon = getTopicIcon(t.title); return <button type="button" key={t.id} className="vk-push vk-law-row" onClick={() => load(t)}><span className="vk-law-icon"><Icon size={20}/></span><span className="flex-1 text-right font-bold">{t.title}{t.description && <small className="block text-muted-foreground font-normal">{t.description}</small>}</span><ChevronLeft size={18}/></button>; })}</div>}
    {screen === 'articles' && <div className="vk-law-box"><h2 className="font-bold">{topic?.title}</h2>{!loading && !error && <p className="text-xs text-muted-foreground">{mapped ? `مواد مرتبط از قانون مدنی — ${toFaDigits(total)} ماده. این دسته‌بندی مطالعاتی است و جایگزین ساختار رسمی قانون نیست.` : 'برای این سرفصل هنوز تطبیق مطمئن با مواد موجود ثبت نشده است؛ ممکن است قانون مربوط در کتابخانه موجود نباشد.'}</p>}{articles.map(a => <article key={a.id} className="vk-law-article"><strong>ماده {toFaDigits(a.articleNumber)} — {a.lawTitle}</strong>{a.title && <p className="text-sm">{a.title}</p>}<p className="text-sm leading-8 whitespace-pre-line">{a.content}</p><div className="flex gap-2 mt-2"><button type="button" className="vk-push vk-law-action" onClick={() => share(a)}>اشتراک ماده</button><button type="button" className="vk-push vk-law-action" onClick={() => bookmark(a)}>نشان‌گذاری</button></div></article>)}{more && <button type="button" disabled={loading} className="vk-push vk-law-action" onClick={() => topic && load(topic, articles.length)}>نمایش مواد بیشتر</button>}</div>}
  </div>;
}
