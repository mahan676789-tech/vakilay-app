'use client';

/**
 * RichLessonView — رندر درسنامه تعاملی (HTML + CSS اسکوپ‌شده از دیتابیس)
 * v5 — کاملاً یکپارچه با وکیلو:
 *  - پالت برند (سرمه‌ای/طلایی) با پشتیبانی کامل لایت/دارک از طریق متغیرهای تم
 *  - ترازوی خود وکیلو (ScaleMascot) در hero — جای ترازوی قدیمی فایل
 *  - ارجاع ماده‌های قانونی کلیک‌پذیر → مودال متن ماده از کتابخانه حقوقی وکیلو
 *  - CTA آزمون چهارگزینه‌ای وکیلو + CTA افزودن فلش‌کارت‌ها به سیستم مرور SM-2
 * استایل: پالت خود فایل (سرمه‌ای #09090B + طلایی #B7A6F6) = پالت وکیلو.
 */
import { memo, useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { motion, AnimatePresence } from 'framer-motion';
import { BookText, X, ExternalLink, GraduationCap } from 'lucide-react';
import LatticeLoader from '@/components/react-bits/LatticeLoader';
import { VakiloScaleIcon } from './vakilo-scale-icon';
import { toast } from 'sonner';
import { useNav, useQuizStore } from '@/store/nav';
import { toFaDigits } from '@/lib/icons';
import { mountRichLesson, type RichLessonHooks } from './rich-lesson-engine';
import { RL_FIX_CSS } from './rich-lesson-fixes';
import { CheckpointBlock, type CpCheckpoint } from './checkpoint-block';

export interface RichLessonViewProps {
  html: string;
  css: string;
  topicId?: string;
  subjectId?: string | null;
  topicTitle?: string;
  questionCount?: number;
}

interface LawModalState {
  num: string;
  lawHint: string;
  isMakarar: boolean;
}

interface LawArticle {
  id: string;
  lawSlug: string;
  lawTitle: string;
  articleNumber: string;
  title: string | null;
  content: string;
}

const LAW_HINT_SLUGS: Array<[RegExp, string]> = [
  [/مدنی/, 'civil-code'],
  [/تجارت/, 'commercial-code'],
  [/آیین دادرسی مدنی|دادرسی مدنی/, 'civil-procedure'],
  [/مجازات/, 'penal-code'],
  [/اساسی/, 'constitution'],
  [/دادرسی کیفری/, 'criminal-procedure'],
];

function hintToSlug(hint: string): string {
  if (!hint) return '';
  for (const [re, slug] of LAW_HINT_SLUGS) if (re.test(hint)) return slug;
  return '';
}

/* ═══ v13 فیکس ریشه‌ای: React 19 با هر commit والد، innerHTML عناصر dangerouslySetInnerHTML
   را حتی با محتوای یکسان بازنویسی می‌کند → اسلات‌های نقطهٔ کنترلی و state پاسخ‌ها پاک می‌شد.
   محتوای درسنامه در کامپوننت memo با پراپ‌های اولیه ایزوله شد تا هیچ رندر والدی
   (مثل آپدیت متا با اسکرول) به آن نرسد — rerender فقط وقتی html/css واقعاً عوض شود. */
const LessonContent = memo(function LessonContent({
  html, css, topicId, rootRef, supportsScrollTL,
}: {
  html: string; css: string; topicId?: string;
  rootRef: React.RefObject<HTMLDivElement | null>; supportsScrollTL: boolean;
}) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {/* لایه‌ی ترمیم v9 — بعد از CSS درسنامه تا قواعد اصلاحی همیشه برنده باشند */}
      <style dangerouslySetInnerHTML={{ __html: RL_FIX_CSS }} />
      <style dangerouslySetInnerHTML={{ __html: CHECKPOINT_CSS }} />
      {/* v11: نوار پیشرفت مطالعه — CSS خالص با scroll-timeline (بدون JS) */}
      {supportsScrollTL && (
        <div className="vk-reading-bar" aria-hidden="true"><div className="vk-reading-bar-fill" /></div>
      )}
      <div className="rl-root" data-topic={topicId || ''} ref={rootRef} dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
});

function RichLessonViewInner({ html, css, topicId, subjectId, topicTitle, questionCount = 0 }: RichLessonViewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [lawModal, setLawModal] = useState<LawModalState | null>(null);
  const setView = useNav((s) => s.setView);
  const startQuiz = useQuizStore((s) => s.startQuiz);
  const busyRef = useRef(false);

  /* ───── نقطه‌های کنترلی: داده + ریشه‌های مستقل خودترمیم در slotها ───── */
  const [cpList, setCpList] = useState<CpCheckpoint[]>([]);
  const cpRootsRef = useRef<Array<{ id: string; root: ReturnType<typeof createRoot>; el: HTMLElement }>>([]);
  const cpListRef = useRef<CpCheckpoint[]>([]);
  cpListRef.current = cpList;

  const handleCpCompleted = useCallback((checkpointId: string, result: { score: number; total: number; passed: boolean }) => {
    setCpList((prev) => prev.map((c) => (c.id === checkpointId ? { ...c, myResult: result } : c)));
  }, []);

  /* اتصال نقطه‌ها به slotهای تازه — خودترمیم: هر بار فقط slotهای بدون data-cp-ready
     v15 — فیکس باگ race «بعضی نقطه‌ها رندر نمی‌شوند»: قبلاً اسلات «قبل از» یافتن
     چک‌پوینت علامت data-cp-ready می‌خورد؛ اگر fetch /api/checkpoints دیرتر از اولین
     پاس attach می‌رسید (شبیه‌سازی: شبکهٔ کند موبایل/پیش‌نمایش)، همهٔ اسلات‌ها با
     لیستِ خالی علامت می‌خوردند و دیگر هیچ‌وقت رندر نمی‌شدند. حالا: با لیست خالی
     اصلاً دست نمی‌زنیم و علامت فقط بعد از رندرِ موفق خورده می‌شود. */
  const attachCps = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    if (!cpListRef.current.length) return; // داده هنوز نرسیده — اسلات‌ها را دست‌نخورده بگذار تا پاس بعدی وصلشان کند
    const slots = el.querySelectorAll<HTMLElement>('.rl-cp-slot:not([data-cp-ready])');
    if (!slots.length) return;
    slots.forEach((s) => {
      const id = s.dataset.cp || '';
      const cp = cpListRef.current.find((c) => c.id === id);
      if (!cp) return; // چک‌پوینت یافت نشد — علامت نمی‌خورد تا اگر داده بعداً رسید، وصل شود
      (s as HTMLElement).dataset.cpReady = '1';
      try {
        const root = createRoot(s);
        root.render(<CheckpointBlock checkpoint={cp} onCompleted={handleCpCompleted} />);
        cpRootsRef.current.push({ id, root, el: s });
      } catch { /* slot نامعتبر — نادیده */ }
    });
  }, [handleCpCompleted]);

  const applyLocks = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll('.cp-locked').forEach((el) => el.classList.remove('cp-locked'));
    if (!cpListRef.current.length) return;
    const doneMap = new Map(cpListRef.current.map((c) => [c.id, !!c.myResult]));
    let locking = false;
    // بخش‌ها و slotها در ترتیب سند — مستقل از نست (بعضی درس‌ها wrap دارند بعضی نه)
    const flowItems = Array.from(root.querySelectorAll<HTMLElement>('section, .rl-cp-slot'));
    for (const el of flowItems) {
      if (el.classList.contains('rl-cp-slot')) {
        const id = el.dataset.cp || '';
        locking = doneMap.has(id) ? !doneMap.get(id) : false;
        continue;
      }
      // فقط بخش‌های محتوایی اصلی قفل شوند (نه hero/roadmap بالای اولین slot)
      if (locking && el.tagName === 'SECTION') {
        el.classList.add('cp-locked');
      }
    }
    const total = cpListRef.current.length;
    const done = cpListRef.current.filter((c) => c.myResult).length;
    window.dispatchEvent(new CustomEvent('vakilo:cp-state', { detail: { topicId, total, done } }));
  }, [topicId]);

  /* fetch نقطه‌های کنترلی — بعد از رسیدن، attach و قفل */
  useEffect(() => {
    let cancelled = false;
    /* v14: unmount ریشه‌های قبلی به‌تعخیر می‌افتد — unmount همزمان در فاز رندرِ
       والد باعث خطای «Attempted to synchronously unmount a root while React
       was already rendering» می‌شد (هنگام تعویض بین دو درسنامه) */
    const staleRoots = cpRootsRef.current;
    cpRootsRef.current = [];
    if (staleRoots.length) {
      setTimeout(() => {
        staleRoots.forEach((r) => { try { r.root.unmount(); } catch { /* قبلاً unmount شده */ } });
      }, 0);
    }
    if (!topicId) return;
    (async () => {
      try {
        const r = await fetch(`/api/checkpoints?topicId=${encodeURIComponent(topicId)}`);
        if (!r.ok) return;
        const d = await r.json();
        if (!cancelled) setCpList(Array.isArray(d.checkpoints) ? d.checkpoints : []);
      } catch { /* بی‌صدا — نقطهٔ کنترلی اختیاری است */ }
    })();
    return () => { cancelled = true; };
  }, [html, topicId]);

  /* بعد از هر تغییر داده: اتصال دوباره + قفل‌ها */
  useEffect(() => {
    attachCps();
    applyLocks();
  }, [attachCps, applyLocks, cpList]);

  /* ───── v12: نوار پیشرفت مطالعه (فهرست چیپی بخش‌ها حذف شد) ───── */
  const [supportsScrollTL, setSupportsScrollTL] = useState(false);

  useEffect(() => {
    setSupportsScrollTL(typeof CSS !== 'undefined' && !!CSS.supports?.('animation-timeline: scroll()'));
  }, []);

  /* ───── v13: خط متادیتا «بخش X از Y» — گرادیان هدف (lawsofux)؛ جانشین سبک فهرست چیپی ─────
     نه چسبان، نه مزاحم: یک خط ظریف بالای درسنامه که با اسکرول بی‌صدا به‌روز می‌شود.
     نکته: هر بار از DOM زنده کوئری می‌گیریم چون موتور درسنامه ممکن است محتوای .rl-root را
     جایگزین کند و نودهای ضبط‌شده در بسته‌شدن effect از DOM جدا شوند (IntersectionObserver می‌مُرد). */
  const [secMeta, setSecMeta] = useState<{ cur: number; total: number } | null>(null);

  useEffect(() => {
    if (!html) { setSecMeta(null); return; }
    let raf = 0;
    let last = -1;
    const compute = () => {
      raf = 0;
      const el = rootRef.current;
      if (!el) return;
      const secs = el.querySelectorAll('section');
      const total = secs.length;
      if (!total) { setSecMeta(null); return; }
      const line = window.innerHeight * 0.35;
      let cur = 1;
      secs.forEach((s, i) => {
        if (s.getBoundingClientRect().top <= line) cur = i + 1;
      });
      if (cur === last) return;
      last = cur;
      setSecMeta({ cur, total });
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(compute); };
    /* کمی صبر: موتور درسنامه ممکن است در همان تیک DOM را بازسازی کند */
    const t = setTimeout(compute, 350);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [html]);

  /* ───── موتور درسنامه ───── */

  /* ---------- mount engine ---------- */
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const hooks: RichLessonHooks = {
      onLawRef: (num, lawHint, isMakarar) => {
        if (num) setLawModal({ num, lawHint, isMakarar });
      },
      onQuizCta: () => {
        if (busyRef.current || !topicId) return;
        if (!questionCount) {
          toast.info('فعلاً سوال ثبت‌شده‌ای برای این مبحث در سیستم آزمون نیست');
          return;
        }
        busyRef.current = true;
        const cta = el.querySelector('#siteQuizCta');
        cta?.classList.add('rl-cta-busy');
        (async () => {
          try {
            const r = await fetch('/api/quiz/start', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ topicId, mode: 'topic', questionCount: Math.min(questionCount, 20) }),
            });
            const result = await r.json();
            if (!r.ok) throw new Error(result.error || 'خطا در شروع آزمون');
            startQuiz({
              attemptId: result.attemptId,
              questions: result.questions,
              mode: 'topic',
              title: topicTitle ? `آزمون: ${topicTitle}` : 'آزمون مبحث درسنامه',
            });
            // QuizView خودش با activeQuiz در page.tsx رندر می‌شود؛ پس‌زمینه به داشبورد برود
            setView({ name: 'dashboard' });
          } catch (e: unknown) {
            toast.error((e as Error).message || 'خطا در شروع آزمون');
          } finally {
            busyRef.current = false;
            cta?.classList.remove('rl-cta-busy');
          }
        })();
      },
      onFlashcardsCta: (cards) => {
        if (busyRef.current) return;
        if (!cards.length) {
          toast.info('فلش‌کارت قابل افزودنی پیدا نشد');
          return;
        }
        busyRef.current = true;
        const cta = el.querySelector('#siteFcCta');
        cta?.classList.add('rl-cta-busy');
        (async () => {
          let ok = 0;
          try {
            for (const c of cards) {
              const r = await fetch('/api/flashcards/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ front: c.front, back: c.back, subjectId: subjectId || undefined }),
              });
              if (r.ok) ok++;
            }
            if (ok > 0) toast.success(`${ok} فلش‌کارت به سیستم مرور وکیلو اضافه شد — از «فلش‌کارت‌ها» مرورش کن`);
            else toast.error('افزودن فلش‌کارت‌ها ناموفق بود');
          } catch {
            toast.error('خطا در افزودن فلش‌کارت‌ها');
          } finally {
            busyRef.current = false;
            cta?.classList.remove('rl-cta-busy');
          }
        })();
      },
      onQuizScored: (correct, total) => {
        // پایان آزمون درسنامه → امتیاز XP مثل بقیه‌ی سوالات وکیلو (یک‌بار برای هر درس)
        if (!topicId) return;
        (async () => {
          try {
            const r = await fetch('/api/lesson-quiz/award', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ topicId, correct, total }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error || 'خطا در ثبت امتیاز');
            if (d.alreadyAwarded) {
              toast.info('امتیاز این درسنامه قبلاً ثبت شده است');
              return;
            }
            if (d.xpEarned > 0) {
              toast.success(`آفرین! ${toFaDigits(correct)} پاسخ درست از ${toFaDigits(total)} — +${toFaDigits(d.xpEarned)} امتیاز XP${d.perfect ? ' و پاداش کامل بودن 🏆' : ''}`);
              window.dispatchEvent(new CustomEvent('vakilo:gamification', { detail: { type: 'xp_gained', data: { xpEarned: d.xpEarned } } }));
            }
          } catch {
            /* بی‌صدا — امتیاز جزئیات درسی است، نباید مطالعه را مختل کند */
          }
        })();
      },
      onBookmarkFirst: () => {
        toast.success('نشان شد!', {
          description: 'برای مرور فقط نشان‌شده‌ها، دکمه‌ی «نشان‌شده‌ها» را در همان بخش بزن',
        });
      },
    };

    let cleanup = mountRichLesson(el, hooks);

    // خودترمیمی: اگر محتوای .rl-root جایگزین شود (fast refresh / re-render عمیق)
    // لیسنرهای موتور با DOM قدیمی می‌مانند — ریست را می‌فهمیم و دوباره سوار می‌کنیم.
    // والد رصد می‌شود تا تعویض کامل نود .rl-root هم پوشش داده شود.
    let healTimer: ReturnType<typeof setTimeout> | null = null;
    const heal = () => {
      const cur = rootRef.current;
      const probe = cur?.querySelector('.wrap, .sec, .hero');
      if (cur && probe && !(probe as HTMLElement).dataset?.rlV5) {
        cleanup?.();
        cleanup = mountRichLesson(cur, hooks);
      }
      // اتصال مجدد نقطه‌های کنترلی اگر DOM جایگزین شده باشد (slotهای تازه بدون data-cp-ready)
      attachCps();
      applyLocks();
    };
    const mo = new MutationObserver(() => {
      if (healTimer) clearTimeout(healTimer);
      healTimer = setTimeout(heal, 140);
    });
    if (el.parentElement) mo.observe(el.parentElement, { childList: true });
    mo.observe(el, { childList: true });

    // ترازوی خود وکیلو از قبل به‌صورت SVG استاتیک داخل HTML درسنامه جاسازی شده
    // (scripts/lesson-v5/patch-mascot.mjs) — نیازی به مونت React در زمان اجرا نیست.

    // اگر سوال ثبت‌شده‌ای نیست، CTA آزمون مخفی شود
    if (!questionCount) {
      const qc = el.querySelector('#siteQuizCta') as HTMLElement | null;
      if (qc) qc.style.display = 'none';
    }

    return () => {
      if (healTimer) clearTimeout(healTimer);
      mo.disconnect();
      cleanup?.();
    };
  }, [html, topicId, subjectId, topicTitle, questionCount, startQuiz, setView]);

  /* ---------- law modal data ---------- */
  const [lawArticle, setLawArticle] = useState<LawArticle | null>(null);
  const [lawLoading, setLawLoading] = useState(false);
  const [lawMiss, setLawMiss] = useState(false);

  useEffect(() => {
    if (!lawModal) { setLawArticle(null); setLawMiss(false); return; }
    let cancelled = false;
    setLawLoading(true); setLawMiss(false); setLawArticle(null);
    (async () => {
      try {
        const q = 'ماده ' + lawModal.num + (lawModal.isMakarar ? ' مکرر' : '');
        const r = await fetch(`/api/legal-library/search?q=${encodeURIComponent(q)}`);
        const d = await r.json();
        if (cancelled) return;
        const articles: LawArticle[] = d.articles || [];
        const hintSlug = hintToSlug(lawModal.lawHint);
        let pick: LawArticle | undefined;
        if (hintSlug) pick = articles.find((a) => a.lawSlug === hintSlug);
        if (!pick && !hintSlug) pick = articles.find((a) => a.lawSlug === 'civil-code');
        if (!pick) pick = articles[0];
        if (pick && (lawModal.lawHint ? true : true)) {
          // اگر قانونِ مشخص‌شده در کتابخانه نیست، اشتباه نشان نده
          if (hintSlug && pick.lawSlug !== hintSlug) { setLawMiss(true); }
          else setLawArticle(pick);
        } else setLawMiss(true);
      } catch {
        if (!cancelled) setLawMiss(true);
      } finally {
        if (!cancelled) setLawLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [lawModal]);

  const goLibrary = useCallback(() => {
    setLawModal(null);
    setView({ name: 'legal-library' });
  }, [setView]);

  return (
    <div
      dir="rtl"
      /* موبایل: تقریباً تمام‌عرض (بدون حاشیه اضافه) — دسکتاپ: کارت گرد با حاشیه طلایی */
      className="relative rl-bleed sm:rounded-3xl sm:border sm:border-[var(--gold)]/25 sm:shadow-lg"
    >
      {/* v13: محتوای درسنامه + استایل‌ها ایزوله در memo — ضد ریست innerHTML و ضد پاک‌شدن نقطه‌های کنترلی */}
      <LessonContent
        html={html}
        css={css}
        topicId={topicId}
        rootRef={rootRef}
        supportsScrollTL={supportsScrollTL}
 />
      {/* v12: فهرست چیپی بخش‌ها حذف شد — فقط نوار پیشرفت مطالعه باقی است */}
      {/* v13: خط «بخش X از Y» — نه چسبان، نه مزاحم؛ با اسکرول بی‌صدا به‌روز می‌شود */}
      {secMeta && (
        <p className="vk-lesson-meta" aria-live="off">
          <span>بخش {toFaDigits(secMeta.cur)} از {toFaDigits(secMeta.total)}</span>
          {cpList.length > 0 && (
            <span>· {toFaDigits(cpList.filter((c) => c.myResult).length)} از {toFaDigits(cpList.length)} نقطهٔ کنترلی</span>
          )}
        </p>
      )}

      {/* نقطه‌های کنترلی — ریشه‌های مستقل داخل slotها (در effect بالا رندر می‌شوند) */}

      <AnimatePresence>
        {lawModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            data-lenis-prevent
            onClick={() => setLawModal(null)}
          >
            <motion.div
              initial={{ scale: 0.93, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="bg-card border border-border rounded-2xl p-5 max-w-lg w-full shadow-2xl max-h-[80vh] overflow-y-auto"
              data-lenis-prevent
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <BookText className="w-5 h-5 text-[var(--gold)]" />
                  <span className="text-sm font-bold">
                    {lawArticle ? `ماده ${lawArticle.articleNumber}` : `ماده ${lawModal.num}${lawModal.isMakarar ? ' مکرر' : ''}`}
                  </span>
                  {lawArticle && <span className="text-xs text-muted-foreground">{lawArticle.lawTitle}</span>}
                </div>
                <button onClick={() => setLawModal(null)} className="p-1 rounded-lg hover:bg-muted" aria-label="بستن">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {lawLoading && (
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  {/* v27: لودر شبکه‌ای LatticeLoader ری‌اکت‌بیتس */}
                  <LatticeLoader
                    label="در حال یافتن ماده از کتابخانه حقوقی…"
                    showTimer={false}
                    pattern="sweep"
                    grid={4}
                    color="#B7A6F6"
                    cellSize={6}
                    fontSize={13}
                  />
                </div>
              )}

              {!lawLoading && lawArticle && (
                <>
                  {lawArticle.title && <p className="text-sm font-semibold mb-2">{lawArticle.title}</p>}
                  <p className="serif-legal text-sm leading-8 mb-4 whitespace-pre-line">{lawArticle.content}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={goLibrary}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-[var(--gold)] text-[var(--navy)] rounded-full px-3.5 py-2 hover:opacity-90 transition-opacity"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      مشاهده در کتابخانه حقوقی
                    </button>
                    <span className="text-[10px] text-muted-foreground">متن رسمی و به‌روز — کلیک روی هر «ماده» در متن هم همین را باز می‌کند</span>
                  </div>
                </>
              )}

              {!lawLoading && lawMiss && (
                <div className="py-6 text-center space-y-3">
                  <VakiloScaleIcon className="w-8 h-8 mx-auto text-muted-foreground/50" />
                  <p className="text-sm text-muted-foreground leading-7">
                    «{lawModal.lawHint || 'این قانون'}» فعلاً در کتابخانه حقوقی وکیلو موجود نیست؛
                    ولی می‌توانی عنوانش را در کتابخانه جستجو کنی.
                  </p>
                  <button
                    onClick={goLibrary}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-[var(--gold)] text-[var(--navy)] rounded-full px-3.5 py-2 hover:opacity-90 transition-opacity"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    رفتن به کتابخانه حقوقی
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const RichLessonView = memo(RichLessonViewInner);

/* ═══════════ CSS نقطهٔ کنترلی — پالت برند وکیلو ═══════════ */
const CHECKPOINT_CSS = `
/* ─── قفل بخش‌های بعد از نقطهٔ کنترلی پاسخ‌نشده ─── */
.rl-root .cp-locked{filter:blur(6px) saturate(.55);opacity:.5;pointer-events:none;user-select:none;transition:filter .4s,opacity .4s}

/* ─── بلوک نقطهٔ کنترلی ─── */
.cp-block{
  position:relative;margin:26px 4px;padding:18px 16px;border-radius:20px;
  background:linear-gradient(180deg,rgba(183,166,246,.075),rgba(183,166,246,.02) 40%,transparent);
  border:1.5px solid var(--goldline,rgba(183,166,246,.38));
  box-shadow:0 10px 34px -14px rgba(183,166,246,.28);
}
.cp-block::before{
  content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:linear-gradient(135deg,rgba(247,225,147,.10),transparent 55%);
}
.cp-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;position:relative}
.cp-badge{
  display:inline-flex;align-items:center;gap:6px;font-size:.72rem;font-weight:800;
  color:var(--navy,#09090B);background:var(--grad-gold,linear-gradient(135deg,#DACEFC,#B7A6F6,#6C56C9));
  padding:5px 12px;border-radius:999px;white-space:nowrap;
  box-shadow:0 3px 12px -3px rgba(183,166,246,.5),inset 0 1px 0 rgba(255,255,255,.35);
}
.cp-title{font-size:.9rem;font-weight:800;color:var(--ink,#F4F4F5)}
:where(html.light) .cp-title{color:#232327}
.cp-counter{
  font-size:.72rem;font-weight:800;color:var(--gold2,#DACEFC);
  background:rgba(183,166,246,.10);border:1px solid var(--goldline,rgba(183,166,246,.3));
  border-radius:999px;padding:3px 10px;font-variant-numeric:tabular-nums;white-space:nowrap;
}
.cp-counter.cp-pass{color:#2ECC71;border-color:rgba(46,204,113,.4);background:rgba(46,204,113,.08)}
.cp-counter.cp-fail{color:#E74C3C;border-color:rgba(231,76,60,.4);background:rgba(231,76,60,.08)}
.cp-progress{height:5px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden;margin-bottom:14px}
:where(html.light) .cp-progress{background:rgba(9, 9, 11,.08)}
/* v13: پیشرفت با transform به‌جای width — بدون چیدمان‌ریزی (INP)؛ در RTL از راست پر می‌شود */
.cp-progress-fill{height:100%;width:100%;border-radius:99px;background:var(--grad-gold-bar,linear-gradient(90deg,#6C56C9,#DACEFC,#6C56C9));box-shadow:0 0 10px rgba(183,166,246,.45);transform:scaleX(0);transform-origin:right center;transition:transform .45s cubic-bezier(.22,1,.36,1)}

.cp-stem{font-size:.98rem;font-weight:700;line-height:1.9;color:var(--ink,#F4F4F5)}
:where(html.light) .cp-stem{color:#232327}
.cp-src{display:inline-block;font-size:.68rem;font-weight:700;color:var(--gold2,#DACEFC);background:rgba(183,166,246,.10);border:1px solid var(--goldline,rgba(183,166,246,.3));border-radius:999px;padding:2px 9px;margin-top:4px}

/* گزینه‌ها */
.cp-opt{
  display:flex;align-items:center;gap:10px;width:100%;text-align:right;
  padding:11px 13px;border-radius:14px;font-size:.88rem;font-weight:600;line-height:1.8;
  background:rgba(255,255,255,.035);border:1.5px solid rgba(255, 255, 255,.10);color:var(--ink,#F4F4F5);
  transition:all .18s;cursor:pointer;
}
:where(html.light) .cp-opt{background:rgba(9, 9, 11,.03);border-color:rgba(9, 9, 11,.12);color:#232327}
.cp-opt:hover:not(:disabled){border-color:var(--goldline,rgba(183,166,246,.4));transform:translateY(-1px)}
.cp-opt:disabled{cursor:default}
.cp-opt-num{
  flex:0 0 auto;width:26px;height:26px;border-radius:999px;display:grid;place-items:center;
  font-size:.75rem;font-weight:800;background:rgba(183,166,246,.13);color:var(--gold2,#DACEFC);
  border:1px solid var(--goldline,rgba(183,166,246,.35));
}
.cp-opt-ok{border-color:rgba(46,204,113,.55)!important;background:rgba(46,204,113,.10)!important}
.cp-opt-ok .cp-opt-num{background:#2ECC71;border-color:#2ECC71;color:#09090B}
.cp-opt-no{border-color:rgba(231,76,60,.55)!important;background:rgba(231,76,60,.10)!important}
.cp-opt-no .cp-opt-num{background:#E74C3C;border-color:#E74C3C;color:#fff}
.cp-opt-dim{opacity:.45}

/* صحیح/غلط */
.cp-tf{
  display:flex;align-items:center;justify-content:center;gap:8px;padding:13px 10px;border-radius:14px;
  font-size:.95rem;font-weight:800;cursor:pointer;transition:all .18s;
  background:rgba(255,255,255,.035);border:1.5px solid rgba(255, 255, 255,.12);color:var(--ink,#F4F4F5);
}
:where(html.light) .cp-tf{background:rgba(9, 9, 11,.03);border-color:rgba(9, 9, 11,.12);color:#232327}
.cp-tf:hover:not(:disabled){border-color:var(--goldline,rgba(183,166,246,.4))}
.cp-tf-ok{border-color:rgba(46,204,113,.55)!important;background:rgba(46,204,113,.12)!important}
.cp-tf-no{border-color:rgba(231,76,60,.55)!important;background:rgba(231,76,60,.12)!important}
.cp-tf-dim{opacity:.45}

/* جملهٔ جای خالی */
.cp-sentence{
  font-size:.95rem;line-height:2.2;text-align:center;padding:14px 12px;border-radius:14px;
  background:rgba(255,255,255,.03);border:1px dashed var(--goldline,rgba(183,166,246,.35));
}
:where(html.light) .cp-sentence{background:rgba(9, 9, 11,.03)}
.cp-slot{
  display:inline-block;min-width:110px;padding:1px 14px;margin:0 4px;border-radius:10px;text-align:center;
  font-weight:800;background:rgba(183,166,246,.10);border:1.5px dashed var(--goldline,rgba(183,166,246,.4));
  color:var(--gold2,#DACEFC);vertical-align:middle;
}
.cp-slot-ok{border-style:solid;border-color:rgba(46,204,113,.6);color:#2ECC71}
.cp-slot-no{border-style:solid;border-color:rgba(231,76,60,.6);color:#E74C3C}

/* بانک کلمه */
.cp-word{
  padding:8px 16px;border-radius:999px;font-size:.85rem;font-weight:700;cursor:pointer;transition:all .18s;
  background:rgba(183,166,246,.08);border:1.5px solid var(--goldline,rgba(183,166,246,.35));color:var(--ink,#F4F4F5);
}
:where(html.light) .cp-word{color:#232327}
.cp-word:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 5px 14px -6px rgba(183,166,246,.5)}
.cp-word-ok{border-color:rgba(46,204,113,.6)!important;background:rgba(46,204,113,.12)!important;color:#2ECC71!important}
.cp-word-no{border-color:rgba(231,76,60,.6)!important;background:rgba(231,76,60,.12)!important;color:#E74C3C!important}
.cp-word-dim{opacity:.4}
.cp-word-picked{background:var(--gold,#B7A6F6)!important;color:var(--navy,#09090B)!important;border-color:var(--gold,#B7A6F6)!important}

/* دسته‌بندی */
.cp-pool{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;padding:12px;border-radius:14px;background:rgba(255,255,255,.03);border:1px dashed rgba(255, 255, 255,.14)}
:where(html.light) .cp-pool{background:rgba(9, 9, 11,.03)}
.cp-bucket{
  border-radius:14px;padding:10px;text-align:right;cursor:pointer;transition:all .18s;
  background:rgba(183,166,246,.05);border:1.5px dashed var(--goldline,rgba(183,166,246,.35));
}
.cp-bucket:hover:not(:disabled){border-style:solid}
.cp-bucket-active{border-style:solid;border-color:var(--gold,#B7A6F6);box-shadow:0 0 0 3px rgba(183,166,246,.15)}
.cp-bucket-h{font-size:.8rem;font-weight:800;color:var(--gold2,#DACEFC);margin-bottom:8px;text-align:center}
.cp-assigned{
  display:flex;align-items:center;gap:6px;font-size:.8rem;font-weight:600;padding:7px 10px;border-radius:10px;
  background:rgba(255,255,255,.05);border:1px solid rgba(255, 255, 255,.10);
}
:where(html.light) .cp-assigned{background:rgba(9, 9, 11,.04);border-color:rgba(9, 9, 11,.10)}
.cp-assigned-ok{border-color:rgba(46,204,113,.5);background:rgba(46,204,113,.10)}
.cp-assigned-no{border-color:rgba(231,76,60,.5);background:rgba(231,76,60,.10)}

/* تطبیق */
.cp-match{
  width:100%;text-align:right;padding:10px 12px;border-radius:12px;font-size:.82rem;font-weight:600;line-height:1.7;
  cursor:pointer;transition:all .18s;min-height:44px;
  background:rgba(255,255,255,.035);border:1.5px solid rgba(255, 255, 255,.10);color:var(--ink,#F4F4F5);
}
:where(html.light) .cp-match{background:rgba(9, 9, 11,.03);border-color:rgba(9, 9, 11,.12);color:#232327}
.cp-match:hover:not(:disabled){border-color:var(--goldline,rgba(183,166,246,.4))}
.cp-match-sel{border-color:var(--gold,#B7A6F6)!important;background:rgba(183,166,246,.14)!important}
.cp-match-done{opacity:.85;border-color:var(--goldline,rgba(183,166,246,.4))}
.cp-match-ok{border-color:rgba(46,204,113,.55)!important;background:rgba(46,204,113,.10)!important}
.cp-match-no{border-color:rgba(231,76,60,.55)!important;background:rgba(231,76,60,.10)!important}

/* تحلیل */
.cp-analysis{
  border-radius:14px;padding:12px 14px;line-height:1.9;
  background:rgba(183,166,246,.07);border:1px solid var(--goldline,rgba(183,166,246,.3));
}
:where(html.light) .cp-analysis{background:rgba(183,166,246,.08)}
.cp-analysis p{color:var(--ink2,#C9C9D1)}
:where(html.light) .cp-analysis p{color:#3F3F46}

/* فلش‌کارت سه‌بعدی */
.cp-fc{display:block;width:100%;perspective:1100px;background:none;border:none;cursor:pointer;padding:0}
/* v13: فلیپ با اسپرینگ framer-motion کنترل می‌شود (stiffness 260/damping 20) — CSS فقط fallback است */
.cp-fc-inner{position:relative;width:100%;min-height:170px;transform-style:preserve-3d}
.cp-fc-flipped .cp-fc-inner{transform:rotateY(180deg)}
.cp-fc-face{
  position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;
  padding:18px;border-radius:18px;backface-visibility:hidden;-webkit-backface-visibility:hidden;text-align:center;
}
.cp-fc-front{
  background:linear-gradient(160deg,rgba(183,166,246,.10),rgba(16, 16, 19,.6));border:1.5px solid var(--goldline,rgba(183,166,246,.38));
  box-shadow:0 12px 34px -16px rgba(0,0,0,.5);
}
:where(html.light) .cp-fc-front{background:linear-gradient(160deg,rgba(183,166,246,.14),rgba(255,255,255,.9))}
.cp-fc-back{
  transform:rotateY(180deg);
  background:linear-gradient(160deg,rgba(183,166,246,.16),rgba(16, 16, 19,.75));border:1.5px solid var(--gold,#B7A6F6);
}
:where(html.light) .cp-fc-back{background:linear-gradient(160deg,rgba(183,166,246,.2),rgba(255,255,255,.95))}
.cp-fc-q{font-size:1rem;font-weight:800;line-height:2;color:var(--ink,#F4F4F5)}
.cp-fc-a{font-size:.9rem;font-weight:600;line-height:2;color:var(--ink,#F4F4F5)}
:where(html.light) .cp-fc-q,:where(html.light) .cp-fc-a{color:#232327}
.cp-fc-hint{font-size:.7rem;color:var(--ink3,#8B8B93)}

/* سطح سختی */
.cp-rate{
  display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 6px;border-radius:12px;
  font-size:.82rem;font-weight:800;cursor:pointer;transition:all .18s;
}
.cp-rate-ez{background:rgba(46,204,113,.10);border:1.5px solid rgba(46,204,113,.4);color:#2ECC71}
.cp-rate-ez:hover{background:rgba(46,204,113,.2)}
.cp-rate-md{background:rgba(183,166,246,.10);border:1.5px solid var(--goldline,rgba(183,166,246,.4));color:var(--gold2,#DACEFC)}
.cp-rate-md:hover{background:rgba(183,166,246,.2)}
.cp-rate-hd{background:rgba(231,76,60,.10);border:1.5px solid rgba(231,76,60,.4);color:#E74C3C}
.cp-rate-hd:hover{background:rgba(231,76,60,.2)}

/* دکمهٔ پیشروی */
.cp-next{
  display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border-radius:14px;
  font-size:.9rem;font-weight:800;cursor:pointer;transition:all .18s;
  background:var(--grad-gold,linear-gradient(135deg,#DACEFC,#B7A6F6,#6C56C9));color:var(--navy,#09090B);
  box-shadow:0 6px 18px -6px rgba(183,166,246,.5),inset 0 1px 0 rgba(255,255,255,.3);
}
.cp-next:hover:not(:disabled){transform:translateY(-1px);filter:brightness(1.06)}
.cp-next:disabled{opacity:.6;cursor:default}
/* دکمهٔ «سؤال قبلی» — v2.24 (گام ۱.۱۳) · v2.29 نور تم روشن (cubic review #3) */
.cp-prev{
  display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px;border-radius:14px;
  font-size:.9rem;font-weight:800;cursor:pointer;transition:all .18s;
  /* v2.29: --fg2 everywhere else in this file is written as --fg2 → BUT no such token
     exists in globals.css, so the fallback was doing all the work. Same values kept,
     but now paired with an explicit light-theme rule (the pattern every other .cp-* uses). */
  background:transparent;color:#C9C9D1;
  border:2px solid rgba(255,255,255,.10);
}
:where(html.light) .cp-prev{color:#52525B;border-color:rgba(9,9,11,.14)}
.cp-prev:hover:not(:disabled){border-color:rgba(183,166,246,.4);color:#DACEFC;transform:translateY(-1px)}
:where(html.light) .cp-prev:hover:not(:disabled){color:#45348F;border-color:rgba(156,139,240,.55)}
.cp-prev:disabled{opacity:.4;cursor:default;transform:none}

/* نتیجه */
.cp-result{display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 0 2px}
.cp-result-badge{
  display:inline-flex;align-items:center;gap:7px;padding:7px 16px;border-radius:999px;font-size:.85rem;font-weight:800;
}
.cp-result-badge.cp-pass{background:rgba(46,204,113,.12);border:1.5px solid rgba(46,204,113,.45);color:#2ECC71}
.cp-result-badge.cp-fail{background:rgba(231,76,60,.12);border:1.5px solid rgba(231,76,60,.45);color:#E74C3C}
.cp-result-line{font-size:.88rem;font-weight:700;color:var(--ink2,#C9C9D1)}
:where(html.light) .cp-result-line{color:#3F3F46}
.cp-weak-note{
  font-size:.78rem;line-height:1.9;text-align:center;color:var(--gold2,#DACEFC);
  background:rgba(183,166,246,.07);border:1px solid var(--goldline,rgba(183,166,246,.3));
  border-radius:12px;padding:9px 13px;max-width:420px;
}
.cp-retry{
  display:inline-flex;align-items:center;gap:6px;padding:8px 18px;border-radius:999px;font-size:.8rem;font-weight:700;
  cursor:pointer;background:rgba(255,255,255,.05);border:1.5px solid rgba(255, 255, 255,.14);color:var(--ink2,#C9C9D1);
  transition:all .18s;
}
:where(html.light) .cp-retry{color:#3F3F46;border-color:rgba(9, 9, 11,.14)}
.cp-retry:hover{border-color:var(--goldline,rgba(183,166,246,.4));color:var(--gold2,#DACEFC)}

/* ─── چیپ رفرنس قانون (جایگزین متن خام ماده) ─── */
.rl-root .rl-law-refline{
  display:flex;align-items:center;gap:10px;flex-wrap:nowrap;margin:10px 0;padding:0;
  /* v13 Reel: چیپ‌های زیاد در یک ردیف اسکرول‌افقی نرم — به‌جای شکستن چندردیفی که درسنامه را می‌پراند */
  overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;scroll-snap-type:x proximity;
}
.rl-root .rl-law-refline::-webkit-scrollbar{display:none}
.rl-root .rl-law-refline > *{flex:0 0 auto}
.rl-root .rl-ref-cap{font-size:.72rem;color:var(--ink3,#8B8B93);font-weight:600}
.rl-root .rl-law-chip{
  display:inline-flex;align-items:center;gap:7px;padding:7px 15px;border-radius:999px;
  font-size:.8rem;font-weight:800;cursor:pointer;transition:all .18s;
  background:rgba(183,166,246,.10);border:1.5px solid var(--goldline,rgba(183,166,246,.38));color:var(--gold2,#DACEFC);
}
:where(html.light) .rl-root .rl-law-chip{color:#45348F}
.rl-root .rl-law-chip:hover{transform:translateY(-1px);box-shadow:0 5px 14px -6px rgba(183,166,246,.5);background:rgba(183,166,246,.16)}

/* ─── کاهش کادرها: متن ساده‌تر، فضای بیشتر ─── */
.rl-root .card{box-shadow:none;border-width:1px;border-color:rgba(183,166,246,.13)}
.rl-root .card{padding:14px}
.rl-root .callout{box-shadow:none;padding:11px 14px}
.rl-root .sec{padding-top:30px}
.rl-root .sec-head{margin-bottom:14px}

/* ─── فونت مدام در درسنامه (فقط کلمهٔ برند «وکیلو» دوران است) ─── */
.rl-root, .rl-root *:not(svg):not(svg *):not(code):not(pre){font-family:var(--font-modam),"Doran",Tahoma,sans-serif!important}


/* ═══════════ v11 — میکرواینترکشن پاسخ درست/غلط (زیر ۳۰۰ms) ═══════════ */
@keyframes cp-pop-ok{0%{transform:scale(1)}45%{transform:scale(1.045)}100%{transform:scale(1)}}
@keyframes cp-shake-no{0%{transform:translateX(0)}25%{transform:translateX(-5px)}55%{transform:translateX(4px)}80%{transform:translateX(-2px)}100%{transform:translateX(0)}}
.cp-opt-ok,.cp-tf-ok,.cp-word-ok,.cp-match-ok{animation:cp-pop-ok .28s cubic-bezier(.34,1.56,.64,1)}
.cp-opt-no,.cp-tf-no,.cp-word-no,.cp-match-no{animation:cp-shake-no .28s ease}
@media (prefers-reduced-motion: reduce){
  .cp-opt-ok,.cp-tf-ok,.cp-word-ok,.cp-match-ok,
  .cp-opt-no,.cp-tf-no,.cp-word-no,.cp-match-no{animation:none}
}

/* ═══════════ v13 — میکروبهبودهای نقطهٔ کنترلی (سند مراجع v2) ═══════════ */
/* سوییچ سؤال: اکشن تکراری است — ترنزیشن کوتاه‌تر تا ردیف جواب‌زدن روان بماند
   (خود مدت در JSX از ۰٫۲۲ به ۰٫۱۳ ثانیه کاسته شد؛ این فقط هماهنگی CSS خروج) */
@media (prefers-reduced-motion: reduce){
  .cp-fc-inner{transition:none!important}
}
`;
