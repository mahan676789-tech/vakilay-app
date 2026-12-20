/**
 * rich-lesson-engine — موتور تعاملی درسنامه‌های HTML
 * بازنویسی TypeScript از اسکریپت اصلی فایل‌های درسنامه کاربر، با پشتیبانی cleanup.
 * تمام قابلیت‌ها: reveal-on-scroll، progress bar، ناوبری flash،
 * آکاردئون، فلش‌کارت، ظرف دارایی، نوارهای آماری+شمارنده، تایم‌لاین،
 * مایندمپ زوم، لغتنامه تولتیپ، آزمون (چهارگزینه‌ای/صحیح‌غلط/جای‌خالی/پاسخ‌کوتاه).
 * v5: هوک‌های اتصال به سیستم‌های وکیلای — ارجاع ماده قانونی، آزمون سایت، فلش‌کارت سایت.
 * v9: حذف دکمه «بازگشت به بالا»، نشان‌کردن (bookmark) فلش‌کارت/سوال با فیلتر،
 *      ترمیم مایندمپ (اندازه‌ی نود به اندازه‌ی متن + مسیریابی مجدد فلش‌های متقاطع)،
 *      پاک‌سازی متن راهنما از ارجاع قرمز/سبز.
 */
export interface FlashcardPair {
  front: string;
  back: string;
}

export interface RichLessonHooks {
  /** کلیک روی ارجاع ماده قانونی (شماره ماده + نام قانون اگر مشخص باشد) */
  onLawRef?: (articleNumber: string, lawHint: string, isMakarar: boolean) => void;
  /** کلیک روی CTA آزمون چهارگزینه‌ای وکیلای */
  onQuizCta?: () => void;
  /** کلیک روی CTA افزودن فلش‌کارت‌ها به مرور وکیلای */
  onFlashcardsCta?: (cards: FlashcardPair[]) => void;
  /** همه‌ی سوالات نمره‌دار آزمون درسنامه پاسخ داده شدند (درست، کل) — فقط یک‌بار */
  onQuizScored?: (correct: number, total: number) => void;
  /** اولین نشان‌زدن در این جلسه‌ی مطالعه (برای toast راهنما) */
  onBookmarkFirst?: () => void;
}

export function mountRichLesson(root: HTMLElement, hooks: RichLessonHooks = {}): () => void {
  /* نشان مونت — بعد از ریست innerHTML پاک می‌شود و view می‌تواند موتور مرده را تشخیص دهد */
  const mountMark = root.querySelector('.wrap') || root.firstElementChild || root;
  (mountMark as HTMLElement).dataset.rlV5 = '1';

  const faD = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  const toFa = (n: number | string) => String(n).replace(/[0-9]/g, (d) => faD[+d]);
  const $ = (s: string, c?: ParentNode): Element | null => (c || root).querySelector(s);
  const $$ = (s: string, c?: ParentNode): Element[] => Array.prototype.slice.call((c || root).querySelectorAll(s));

  const disposers: Array<() => void> = [];
  const ac = new AbortController();
  const { signal } = ac;
  const on = (t: EventTarget, ev: string, fn: EventListener, opts?: AddEventListenerOptions) => {
    t.addEventListener(ev, fn, { ...(opts || {}), signal });
    disposers.push(() => t.removeEventListener(ev, fn, opts));
  };

  /* ---------- reveal on scroll ---------- */
  // v8 اصلاح: آستانه‌ی 0.08 برای کارت‌های خیلی بلند (کارت آزمون چند هزار پیکسلی)
  // هیچ‌وقت فعال نمی‌شد و محتوا نامرئی می‌ماند. حالا آستانه‌ی 0 + تورِ امنتی
  // اسکرول: هر .rv که بالای لبه‌ی پایین ویوپورت رد شده باشد حتماً نمایان می‌شود.
  const rvEls = $$('.rv');
  rvEls.forEach((el) => {
    const sibs = el.parentElement ? $$('.rv', el.parentElement) : [];
    const idx = sibs.indexOf(el);
    const parent = el.parentElement;
    if (idx > 0 && idx < 6 && parent && parent.classList.contains('fc-row') === false) {
      (el as HTMLElement).style.transitionDelay = (idx * 70) + 'ms';
    }
  });
  const forceReveal = (el: Element) => {
    el.classList.add('in');
    (el as HTMLElement).style.transitionDelay = '';
  };
  if (rvEls.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { forceReveal(e.target); io.unobserve(e.target); } });
    }, { threshold: 0, rootMargin: '0px 0px -24px 0px' });
    rvEls.forEach((el) => io.observe(el));
    // تور امنتی: با هر اسکرول، هر عنصر reveal-نشده‌ای که باید دیده شده باشد → نمایان
    let rafPending = false;
    const sweep = () => {
      rafPending = false;
      const limit = window.innerHeight + 60;
      rvEls.forEach((el) => {
        if (el.classList.contains('in')) return;
        const r = el.getBoundingClientRect();
        if (r.top < limit || r.bottom < 0) forceReveal(el);
      });
    };
    const onScrollSweep = () => {
      if (!rafPending) { rafPending = true; requestAnimationFrame(sweep); }
    };
    window.addEventListener('scroll', onScrollSweep, { passive: true, signal });
    window.addEventListener('resize', onScrollSweep, { passive: true, signal });
    sweep();
    disposers.push(() => io.disconnect());
  } else {
    rvEls.forEach(forceReveal);
  }

  /* ---------- progress bar (دکمه‌ی شناور «بازگشت به بالا» حذف شد — v9) ---------- */
  const pbar = $('#pbar') as HTMLElement | null;
  $('#toTop')?.remove(); // خواسته‌ی کاربر: دکمه‌ی فلش بالا-برنده صفحه حذف شود
  const onScroll = () => {
    const h = document.documentElement.scrollHeight - window.innerHeight;
    if (pbar) pbar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
  };
  if (pbar) {
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true, signal });
  }

  /* ---------- v9: پاک‌سازی ارجاع قرمز/سبز از متن‌های راهنما ---------- */
  $$('.sec-sub, .lg-item span, .fig-cap').forEach((p) => {
    const t = p.textContent || '';
    if (!t.includes('قرمز') && !t.includes('سبز')) return;
    p.textContent = t
      .replace(/پاسخ اشتباه قرمز می‌شود/g, 'پاسخ نادرست خاکستری می‌شود')
      .replace(/پاسخ اشتباه قرمز/g, 'پاسخ نادرست خاکستری')
      .replace(/پاسخ درست سبز/g, 'پاسخ درست طلایی');
  });

  /* ---------- v10.2: حذف پاراگراف راهنمای بازی دسته‌بندی (#clGame) — متای خالص ---------- */
  $$('#clGame > p').forEach((p) => {
    const t = p.textContent || '';
    if (t.includes('کلیک کنید تا انتخاب شود') || t.includes('دسته‌اش را بزنید')) p.remove();
  });

  /* ---------- یکپارچه‌سازی وکیلای: ارجاع ماده قانونی + CTAها ---------- */
  on(root, 'click', (e) => {
    const ref = (e.target as Element).closest?.('.lawref');
    if (ref && root.contains(ref)) {
      e.preventDefault();
      e.stopPropagation();
      hooks.onLawRef?.(
        ref.getAttribute('data-art') || '',
        ref.getAttribute('data-law') || '',
        (ref.getAttribute('data-mkr') || '') !== '',
      );
      return;
    }
    const cta = (e.target as Element).closest?.('.rl-cta');
    if (cta && root.contains(cta)) {
      e.preventDefault();
      if (cta.id === 'siteQuizCta') hooks.onQuizCta?.();
      else if (cta.id === 'siteFcCta') {
        const cards: FlashcardPair[] = [];
        $$('.fcard').forEach((c) => {
          const front = ($('.fq', c)?.textContent || '').replace(/\s+/g, ' ').trim();
          const back = ($('.fback', c)?.textContent || '').replace(/\s+/g, ' ').trim();
          if (front.length > 1 && back.length > 1) cards.push({ front, back });
        });
        hooks.onFlashcardsCta?.(cards);
      }
    }
  });
  on(root, 'keydown', (e) => {
    const ke = e as KeyboardEvent;
    if (ke.key !== 'Enter' && ke.key !== ' ') return;
    const el = e.target as Element;
    const cta = el.closest?.('.rl-cta');
    if (cta && root.contains(cta)) {
      e.preventDefault();
      cta.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });

  /* ---------- TOC drawer (فهرست فصل) — باز/بسته ---------- */
  const drawerEl = $('#drawer') as HTMLElement | null;
  const setDrawer = (open: boolean) => {
    if (!drawerEl) return;
    drawerEl.classList.toggle('open', open);
    drawerEl.setAttribute('aria-hidden', open ? 'false' : 'true');
    const pill = $('#rlTocBtn') || $('#menuBtn');
    if (pill) pill.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  const tocPill = $('#rlTocBtn') || $('#menuBtn');
  if (tocPill) on(tocPill, 'click', () => setDrawer(!drawerEl?.classList.contains('open')));
  const closeDrawerBtn = $('#closeDrawer');
  if (closeDrawerBtn) on(closeDrawerBtn, 'click', () => setDrawer(false));
  $$('.dlink').forEach((a) => on(a, 'click', () => setTimeout(() => setDrawer(false), 150)));
  on(document, 'keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape') setDrawer(false); });

  /* ---------- smooth nav with flash ---------- */
  const goFlash = (sel: string) => {
    const t = $(sel) as HTMLElement | null; if (!t) return;
    t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const card = (t.classList.contains('card') ? t : $('.card', t) || t) as HTMLElement;
    setTimeout(() => { card.classList.remove('flash'); void card.offsetWidth; card.classList.add('flash'); }, 450);
  };
  $$('[data-go]').forEach((b) => {
    on(b, 'click', (e) => { e.preventDefault(); goFlash(b.getAttribute('data-go')!); });
  });
  $$('.st-card,.dlink').forEach((a) => {
    on(a, 'click', () => {
      const href = a.getAttribute('href'); if (!href || href.charAt(0) !== '#') return;
      const t = $(href) as HTMLElement; if (!t) return;
      setTimeout(() => { t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }, 500);
    });
  });

  /* ---------- accordions ---------- */
  $$('.acc[data-open="open"]').forEach((a) => {
    a.classList.add('open');
    const h = $('.acc-h', a); if (h) h.setAttribute('aria-expanded', 'true');
  });
  on(document, 'click', (e) => {
    const h = (e.target as Element).closest?.('.acc-h'); if (!h) return;
    const box = h.closest('.acc') || h.closest('.extra'); if (!box || !root.contains(box)) return;
    const open = box.classList.toggle('open');
    h.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  on(document, 'keydown', (e) => {
    const ke = e as KeyboardEvent;
    if (ke.key !== 'Enter' && ke.key !== ' ') return;
    const h = (e.target as Element).closest?.('.extra .acc-h[role="button"]'); if (!h) return;
    e.preventDefault(); h.closest('.extra')?.classList.toggle('open');
  });

  /* ---------- flashcards (۳بعدی — شامل فلش‌کارت‌های لغتنامه) ---------- */
  // فلش‌کارت‌های لغتنامه بعداً ساخته می‌شوند؛ wireFlashcard هم آنجا صدا زده می‌شود
  const wireFlashcard = (c: Element) => {
    if ((c as HTMLElement).dataset.rlWired === '1') return;
    (c as HTMLElement).dataset.rlWired = '1';
    on(c, 'click', () => c.classList.toggle('flip'));
    on(c, 'keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (ke.key !== 'Enter' && ke.key !== ' ') return;
      e.preventDefault();
      c.classList.toggle('flip');
    });
  };
  $$('.fcard').forEach(wireFlashcard);

  /* ---------- jar ---------- */
  const jarBtns = $('#jarBtns');
  if (jarBtns) {
    on(jarBtns, 'click', (e) => {
      const b = (e.target as Element).closest?.('.jar-btn'); if (!b) return;
      $$('.jar-btn', jarBtns).forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      const wrap = $('.jar'); if (!wrap) return;
      wrap.classList.remove('st-full', 'st-debt', 'st-empty');
      wrap.classList.add('st-' + b.getAttribute('data-st'));
    });
  }

  /* ---------- bars + counters ---------- */
  const statsCard = $('#statsCard');
  if (statsCard && 'IntersectionObserver' in window) {
    const sio = new IntersectionObserver((es) => {
      es.forEach((e) => {
        if (!e.isIntersecting) return; sio.unobserve(e.target);
        $$('.bfill', statsCard).forEach((f, i) => {
          setTimeout(() => { (f as HTMLElement).style.width = f.getAttribute('data-w') + '%'; }, i * 160);
        });
        $$('.bpct', statsCard).forEach((c) => {
          const st = { t0: 0 };
          const n = +c.getAttribute('data-n')!;
          const step = (ts: number) => {
            if (!st.t0) st.t0 = ts;
            const p = Math.min((ts - st.t0) / 1300, 1);
            c.textContent = toFa(Math.round(n * (p < 0.5 ? 2 * p * p : -1 + (4 - 2 * p) * p))) + '٪';
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      });
    }, { threshold: 0.35 });
    sio.observe(statsCard);
    disposers.push(() => sio.disconnect());
  }

  /* ---------- timeline ---------- */
  // v8: آستانه‌ی 0.25 برای تایم‌لاین بلند شکست می‌خورد → آستانه‌ی 0 + تور امنتی
  const tl = $('#timeline');
  if (tl) {
    const lightUp = () => {
      if (tl.classList.contains('go')) return;
      tl.classList.add('go');
      const sts = $$('.tl-st', tl);
      sts.forEach((s, i) => setTimeout(() => s.classList.add('lit'), 400 + i * 700));
    };
    if ('IntersectionObserver' in window) {
      const tio = new IntersectionObserver((es) => {
        es.forEach((e) => {
          if (!e.isIntersecting) return; tio.unobserve(e.target);
          lightUp();
        });
      }, { threshold: 0 });
      tio.observe(tl);
      disposers.push(() => tio.disconnect());
    }
    const tlSweep = () => {
      if (tl.classList.contains('go')) return;
      const r = tl.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.75) lightUp();
    };
    window.addEventListener('scroll', tlSweep, { passive: true, signal });
    tlSweep();
  }

  /* ---------- mindmap ترمیم (v9): اندازه‌ی نود به متن + مسیر فلش‌های متقاطع ---------- */
  const fixMindmap = () => {
    const svg = $('#mmSvg');
    if (!svg || (svg as HTMLElement).dataset.mmFixed === '1') return;
    (svg as HTMLElement).dataset.mmFixed = '1';
    /* ۱) ارتفاع نودها به اندازه‌ی متن‌ها — متن بیرون‌زده از کادر ممنوع */
    $$('.mm-branch', svg).forEach((b) => {
      const rect = $('rect.mm-node', b) as SVGRectElement | null;
      if (!rect) return;
      let maxB = -Infinity;
      $$('text', b).forEach((t) => {
        try {
          const bb = (t as SVGTextElement).getBBox();
          maxB = Math.max(maxB, bb.y + bb.height);
        } catch { /* bbox در دسترس نیست */ }
      });
      if (maxB === -Infinity) return;
      const ry = +rect.getAttribute('y')!;
      const rh = +rect.getAttribute('height')!;
      const need = Math.ceil(maxB + 16 - ry);
      if (need > rh) {
        rect.setAttribute('height', String(need));
        const cy = ry + need / 2;
        const circ = $('circle', b) as SVGCircleElement | null;
        if (circ) circ.setAttribute('cy', String(cy));
        const g = $('g[transform*="translate"]', b) as SVGGElement | null;
        if (g) {
          const m = g.getAttribute('transform') || '';
          g.setAttribute('transform', m.replace(/translate\(\s*([-\d.]+)\s*,\s*[-\d.]+\s*\)/, (_mm, xx) => 'translate(' + xx + ',' + cy + ')'));
        }
      }
    });
    /* ۲) فلش‌هایی که از روی/کنار نودهای میانی رد می‌شوند یا عمیق و مایل‌اند → دالان مرکزی */
    const nodes = $$('.mm-branch', svg)
      .map((b) => $('rect.mm-node', b))
      .filter(Boolean)
      .map((r) => {
        const rr = r as SVGRectElement;
        return { x: +rr.getAttribute('x')!, y: +rr.getAttribute('y')!, w: +rr.getAttribute('width')!, h: +rr.getAttribute('height')! };
      });
    // نمونه‌گیر مسیر (M/L/C) — برای تست تقاطع با نودها
    const samplePath = (d: string): Array<{ x: number; y: number }> => {
      const pts: Array<{ x: number; y: number }> = [];
      const cmds = d.match(/[MLC][^MLC]*/g) || [];
      let cx = 0, cy = 0;
      for (const c of cmds) {
        const n = (c.match(/-?[\d.]+/g) || []).map(Number);
        const type = c[0];
        if (type === 'M') { cx = n[0]; cy = n[1]; pts.push({ x: cx, y: cy }); }
        else if (type === 'L') {
          const nx = n[0], ny = n[1];
          for (let i = 1; i <= 10; i++) { const t = i / 10; pts.push({ x: cx + (nx - cx) * t, y: cy + (ny - cy) * t }); }
          cx = nx; cy = ny;
        } else if (type === 'C') {
          const c1x = n[0], c1y = n[1], c2x = n[2], c2y = n[3], ex = n[4], ey = n[5];
          for (let i = 1; i <= 20; i++) {
            const t = i / 20;
            pts.push({ x: Math.pow(1 - t, 3) * cx + 3 * Math.pow(1 - t, 2) * t * c1x + 3 * (1 - t) * t * t * c2x + t * t * t * ex, y: Math.pow(1 - t, 3) * cy + 3 * Math.pow(1 - t, 2) * t * c1y + 3 * (1 - t) * t * t * c2y + t * t * t * ey });
          }
          cx = ex; cy = ey;
        }
      }
      return pts;
    };
    const pathCrosses = (d: string, tx: number, ty: number) => {
      const pts = samplePath(d);
      return nodes.some((nd) => {
        if (tx >= nd.x - 2 && tx <= nd.x + nd.w + 2 && ty >= nd.y - 16 && ty <= nd.y + nd.h + 16) return false; // نود مقصد
        return pts.some((p) => p.x > nd.x - 6 && p.x < nd.x + nd.w + 6 && p.y > nd.y - 6 && p.y < nd.y + nd.h + 6);
      });
    };
    const rerouteCount: Record<string, number> = { r: 0, l: 0 };
    $$('.mm-arrow', svg).forEach((a) => {
      const d = a.getAttribute('d') || '';
      a.setAttribute('data-orig-d', d); // مسیر اصلی قبل از هر تغییری
      const n = (d.match(/-?[\d.]+/g) || []).map(Number);
      if (n.length < 8) return;
      const sx = n[0], sy = n[1], tx = n[n.length - 2], ty = n[n.length - 1];
      const deep = (ty - sy) > 300 && Math.abs(tx - sx) > 60; // فلش عمیقِ مایل → از دالان مرکزی رد شود تا با فلش‌های ردیف‌های بالاتر تقاطع نخورد
      if (!pathCrosses(d, tx, ty) && !deep) return;
      const side = tx >= sx ? 1 : -1;
      const lane = side > 0 ? ++rerouteCount.r : ++rerouteCount.l;
      const off = side * (10 + 8 * (lane - 1)); // دالان‌های موازی باریک وسط (بین دو ستون نودها)
      const dy = ty - sy;
      // مسیر دومخطی: خطِ تقریباً عمودی در دالان + خمش نهایی به مقصد
      const nd2 = 'M ' + sx + ' ' + sy + ' L ' + (sx + off) + ' ' + (sy + dy * 0.6) + ' C ' + (sx + off) + ' ' + (sy + dy * 0.78) + ', ' + (sx + off + (tx - sx - off) * 0.3) + ' ' + (ty - 40) + ', ' + tx + ' ' + ty;
      a.setAttribute('d', nd2);
    });
    /* ۳) بعد از مسیریابی، اگر هنوز متقاطع ماند → بازگشت به مسیر اصلی */
    $$('.mm-arrow', svg).forEach((a) => {
      const d = a.getAttribute('d') || '';
      const n = (d.match(/-?[\d.]+/g) || []).map(Number);
      if (n.length < 8) return;
      if (pathCrosses(d, n[n.length - 2], n[n.length - 1])) {
        const orig = a.getAttribute('data-orig-d');
        if (orig) a.setAttribute('d', orig);
      }
    });
  };
  fixMindmap();

  /* ---------- v10.2: عناصر تعاملی فصل ۸ — پلیر مراحل (fx-player)، کلیدهای حالت (fx-btns)،
       بازی دسته‌بندی (clGame)، انیمیشن خودکار گام‌ها (fx-steps) ---------- */
  {
    const capsEl = $('#fxCapsData');
    let CAPS: Record<string, string[]> = {};
    try { CAPS = capsEl ? JSON.parse(capsEl.textContent || '{}') : {}; } catch { /* no caps */ }

    // ۱) پلیر مراحل: دکمه‌های fx-sbtn + نقاط fx-dots2 + کپشن fx-cap + data-state روی svg شکل
    $$('.fx-player').forEach((p) => {
      const kind = p.getAttribute('data-kind') || '';
      const steps = +(p.getAttribute('data-steps') || 0);
      const fig = p.closest('.fig');
      const figSel = p.getAttribute('data-fig');
      const svg = (fig ? fig.querySelector('svg') : null) || (figSel ? root.querySelector(figSel) : null) as SVGSVGElement | null;
      const dots = $$('.fx-dots2 i', p);
      const cap = $('.fx-cap', p);
      let i = 0;
      const paint = () => {
        const arr = CAPS[kind];
        if (cap && arr && arr[i]) cap.innerHTML = arr[i];
        if (svg) svg.setAttribute('data-state', String(i));
      };
      const go = (n: number) => {
        i = Math.max(0, Math.min(n, steps - 1));
        dots.forEach((d, j) => d.classList.toggle('on', j <= i));
        $$('.fx-sbtn', p).forEach((b) => b.classList.toggle('on', +(b.getAttribute('data-i') || -1) === i));
        paint();
      };
      $$('.fx-sbtn', p).forEach((b) => on(b, 'click', () => go(+(b.getAttribute('data-i') || 0))));
      go(0);
    });

    // ۲) کلیدهای حالت شکل: fx-mode[data-v] → data-mode روی svg
    $$('.fx-btns').forEach((wrap) => {
      const fig = wrap.closest('figure');
      const sel = wrap.getAttribute('data-fig');
      const svg = (fig ? fig.querySelector('svg') : null) || (sel ? root.querySelector(sel) : null);
      if (!svg) return;
      const btns = $$('.fx-mode', wrap);
      btns.forEach((b) => on(b, 'click', () => {
        svg.setAttribute('data-mode', b.getAttribute('data-v') || '');
        btns.forEach((x) => x.classList.toggle('on', x === b));
      }));
      const cur = svg.getAttribute('data-mode');
      if (cur) btns.forEach((x) => { if (x.getAttribute('data-v') === cur) x.classList.add('on'); });
    });

    // ۳) بازی دسته‌بندی: انتخاب کارت (cl-card) → کلیک دسته (cl-pick) → ok/no + امتیاز + شروع دوباره
    $$('.cl-score').forEach((scoreRow) => {
      const box = scoreRow.closest('.card'); if (!box) return;
      const cards = $$('.cl-card', box);
      const msg = scoreRow.querySelector('span');
      const reset = $('.cl-reset', box);
      if (!cards.length || !msg) return;
      let sel: Element | null = null, done = 0, right = 0;
      const resetAll = () => {
        cards.forEach((c) => c.classList.remove('ok', 'no', 'dis', 'sel'));
        sel = null; done = 0; right = 0;
        msg.textContent = 'یک کارت را انتخاب کنید…';
      };
      cards.forEach((c) => on(c, 'click', () => {
        if (c.classList.contains('dis')) return;
        cards.forEach((x) => x.classList.remove('sel'));
        c.classList.add('sel'); sel = c;
        msg.textContent = 'حالا دسته‌اش را انتخاب کن…';
      }));
      $$('.cl-pick', box).forEach((pb) => on(pb, 'click', () => {
        if (!sel) return;
        const rightPick = sel.getAttribute('data-ans') === pb.getAttribute('data-v');
        sel.classList.remove('sel');
        sel.classList.add('dis', rightPick ? 'ok' : 'no');
        done++; if (rightPick) right++;
        msg.textContent = (rightPick ? 'آفرین! درست بود.' : 'اشتباه شد — رنگِ کارت جواب را می‌گوید.') + ' ' + toFa(done) + ' از ' + toFa(cards.length) + ' انجام شد.';
        sel = null;
        if (done === cards.length) {
          msg.textContent = '';
          const b = document.createElement('b');
          b.style.color = 'var(--gold2)';
          b.textContent = toFa(right) + ' از ' + toFa(cards.length);
          msg.appendChild(document.createTextNode('تمام شد! '));
          msg.appendChild(b);
          msg.appendChild(document.createTextNode(' درست — برای مرور، شکل‌های همان مبحث را دوباره ببین.'));
        }
      }));
      if (reset) on(reset, 'click', resetAll);
    });

    // ۴) انیمیشن خودکار گام‌ها: ورود .fx-steps به دید → روشن شدن پی‌درپی .stp
    if ($$('.fx-steps').length) {
      const stepsIO = new IntersectionObserver((es) => {
        es.forEach((e) => {
          if (!e.isIntersecting) return;
          stepsIO.unobserve(e.target);
          $$('.stp', e.target as Element).forEach((s, i2) => setTimeout(() => (s as Element).classList.add('on'), 250 + i2 * 420));
        });
      }, { threshold: 0.3 });
      $$('.fx-steps').forEach((w) => stepsIO.observe(w));
      disposers.push(() => stepsIO.disconnect());
    }
  }

  /* ---------- مواد قانونی (v10.1): در کل درسنامه — جمع‌شده به‌صورت پیش‌فرض، باز شدن با کلیک ----------
     v10 فقط داخل #articles را می‌پوشاند؛ اما در اشخاص لاباکس/آکاردئون خارج از #articles هم هست (#m2 و ...) */
  {
    // گروه‌های آکاردئونی مواد (اشخاص) — هیچ گروهی باز نباشد
    $$('.acc').forEach((a) => {
      a.removeAttribute('data-open');
      a.classList.remove('open');
      const h = $('.acc-h', a); if (h) h.setAttribute('aria-expanded', 'false');
    });
    // لاباکس‌های تک‌ماده (حجر/قیمومت/اموال/ثبت املاک/اشخاص) — جمع‌شونده با کلیک روی سربرگ
    $$('.lawbox').forEach((box) => {
      const head = $('.lb-h', box) as HTMLElement | null; if (!head) return;
      box.classList.add('lb-collapsible'); // v10.2: فقط lawbox دارای سربرگ جمع می‌شود؛ ماده‌های داخل آکاردئون (بدون lb-h) آزادند
      box.classList.remove('open');
      head.setAttribute('role', 'button');
      head.setAttribute('tabindex', '0');
      head.setAttribute('aria-expanded', 'false');
      if (!$('.lb-chev', head)) {
        const ns = 'http://www.w3.org/2000/svg';
        const chev = document.createElementNS(ns, 'svg');
        chev.setAttribute('class', 'ic lb-chev');
        chev.setAttribute('viewBox', '0 0 24 24');
        chev.setAttribute('aria-hidden', 'true');
        chev.innerHTML = '<polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
        head.appendChild(chev);
      }
      if (head.dataset.rlLawWired === '1') return;
      head.dataset.rlLawWired = '1';
      const toggle = () => head.setAttribute('aria-expanded', box.classList.toggle('open') ? 'true' : 'false');
      on(head, 'click', (e) => {
        const t = e.target as Element;
        if (t.closest?.('button, a')) return; // دکمه‌های داخل سربرگ (مثل ارجاع ماده) کار خودشان را بکنند
        toggle();
      });
      on(head, 'keydown', (e) => {
        const ke = e as KeyboardEvent;
        if (ke.key !== 'Enter' && ke.key !== ' ') return;
        if ((e.target as Element).closest?.('button, a')) return;
        e.preventDefault(); toggle();
      });
    });
  }

  /* ---------- mindmap zoom ---------- */
  const mm = $('#mmSvg') as SVGSVGElement | null;
  if (mm) {
    const VB0 = { x: 0, y: 0, w: 1080, h: 660 };
    // React-compiler safe: mutable state in a holder object (no outer-variable reassign)
    const mmState = {
      cur: { ...VB0 },
      anim: 0 as number | null,
      active: null as string | null,
    };
    const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const tween = (to: { x: number; y: number; w: number; h: number }) => {
      if (mmState.anim) cancelAnimationFrame(mmState.anim);
      const from = { ...mmState.cur };
      const st = { t0: 0 };
      const step = (ts: number) => {
        if (!st.t0) st.t0 = ts;
        const p = Math.min((ts - st.t0) / 650, 1); const k = ease(p);
        mmState.cur = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, w: from.w + (to.w - from.w) * k, h: from.h + (to.h - from.h) * k };
        mm.setAttribute('viewBox', mmState.cur.x + ' ' + mmState.cur.y + ' ' + mmState.cur.w + ' ' + mmState.cur.h);
        if (p < 1) mmState.anim = requestAnimationFrame(step);
      };
      mmState.anim = requestAnimationFrame(step);
    };
    disposers.push(() => { if (mmState.anim) cancelAnimationFrame(mmState.anim); });
    const reset = $('#mmReset'), go = $('#mmGo'), cap = $('#mmCaption');
    // v10: کپشن مایندمپ تا انتخابِ اولین شاخه پنهان است (بدون متنِ راهنمای اضافی)
    if (cap) cap.classList.remove('show');
    const resetMap = () => {
      tween(VB0);
      mm.classList.remove('zoomed');
      reset?.classList.remove('show'); go?.classList.remove('show');
      $$('.mm-branch', mm).forEach((b) => b.classList.remove('dim', 'active'));
      mmState.active = null;
      if (cap) { cap.classList.remove('show'); cap.innerHTML = ''; }
    };
    if (reset) on(reset, 'click', resetMap);
    $$('.mm-branch', mm).forEach((b) => {
      on(b, 'click', (e) => {
        e.stopPropagation();
        const node = $('.mm-node', b) as SVGGraphicsElement | null; if (!node) return;
        const r = node.getBBox();
        const padX = Math.max(r.width * 0.35, 60); const padY = Math.max(r.height * 0.55, 46);
        tween({ x: r.x - padX, y: r.y - padY, w: r.width + padX * 2, h: r.height + padY * 2 });
        mm.classList.add('zoomed');
        reset?.classList.add('show'); go?.classList.add('show');
        $$('.mm-branch', mm).forEach((o) => { o.classList.toggle('dim', o !== b); o.classList.toggle('active', o === b); });
        mmState.active = b.getAttribute('data-target');
        const title = b.getAttribute('data-title') || ''; const c = b.getAttribute('data-cap') || '';
        if (cap) { cap.classList.add('show'); cap.innerHTML = '<svg class="ic" style="color:var(--gold2)"><use href="#i-target"/></svg><span><span class="cap-t">' + title + ':</span> ' + c + '</span>'; }
      });
    });
    if (go) on(go, 'click', () => { if (mmState.active) goFlash(mmState.active); });
  }

  /* ---------- lexicon + tooltip ---------- */
  const lexData = $('#lexData') as HTMLScriptElement | null;
  let LEX: Record<string, { t: string; d: string }> = {};
  let lexOrder: string[] = [];
  if (lexData) {
    try {
      const payload = JSON.parse(lexData.textContent || '{}');
      LEX = payload.lex || {};
      lexOrder = payload.order || Object.keys(LEX);
    } catch { /* malformed lexicon payload — tooltips disabled */ }
  }
  const lexGrid = $('#lexGrid');
  if (lexGrid && lexOrder.length) {
    // v8: قواعد CSS لغتنامه با .lex-grid نوشته شده‌اند ولی ظرف در فایل‌ها فقط
    // id="lexGrid" دارد — کلاس را همین‌جا اضافه می‌کنیم تا گرید/فلش‌کارت‌ها استایل بگیرند
    lexGrid.classList.add('lex-grid');
    // اصطلاحات کلیدی فصل → فلش‌کارت سه‌بعدی (موتور فلش‌کارت خود درسنامه)
    const svgBook = '<svg class="ic" style="width:22px;height:22px;color:var(--gold)"><use href="#i-book"/></svg>';
    const svgBrain = '<svg class="ic" style="width:14px;height:14px;color:var(--gold2)"><use href="#i-brain"/></svg>';
    let lexIndex = 0;
    lexOrder.forEach((k) => {
      const it = LEX[k]; if (!it) return;
      const wrap = document.createElement('div');
      // توجه: بدون کلاس rv — ناظر reveal قبلاً اجرا شده؛ ورود با انیمیشن CSS
      wrap.className = 'fcwrap lex-fc';
      wrap.style.animationDelay = Math.min(lexIndex * 45, 450) + 'ms';
      lexIndex++;
      wrap.innerHTML = '<div class="fcard" role="button" tabindex="0" aria-label="' + it.t.replace(/"/g, '&quot;') + '">'
        + '<div class="fface ffront">' + svgBook + '<span class="fq">' + it.t + '</span>'
        + '</div>'
        + '<div class="fface fback"><span style="display:flex;align-items:center;gap:6px;font-size:.72rem;font-weight:800;color:var(--gold2)">' + svgBrain + 'تعریف حقوقی</span>'
        + '<span>' + it.d + '</span></div>'
        + '</div>';
      lexGrid.appendChild(wrap);
      wireFlashcard(wrap.firstElementChild as Element);
    });
    // راهنمای سکشن هم به‌روزرسانی شود (v10: بدون توضیحِ «چطور کار می‌کند»)
    const lexSec = lexGrid.closest('section');
    const lexSub = lexSec ? $('.sec-sub', lexSec) : null;
    if (lexSub) lexSub.textContent = 'مرورِ فلش‌کارتِ اصطلاح‌های کلیدی فصل.';
  }
  const tip = $('#tip') as HTMLElement | null;
  const showTip = (target: Element, key: string) => {
    const it = LEX[key]; if (!it || !tip) return;
    tip.innerHTML = '<div class="tt"><svg class="ic"><use href="#i-book"/></svg>' + it.t + '</div>' + it.d;
    tip.classList.add('show');
    const r = target.getBoundingClientRect(); const tw = Math.min(330, window.innerWidth - 32);
    tip.style.maxWidth = tw + 'px';
    const th = tip.offsetHeight || 120;
    let top = r.top - th - 12; let left = r.left + r.width / 2 - tw / 2;
    if (top < 70) top = r.bottom + 12;
    left = Math.max(10, Math.min(left, window.innerWidth - tw - 10));
    tip.style.top = top + 'px'; tip.style.left = left + 'px';
  };
  const hideTip = () => { if (tip) tip.classList.remove('show'); };
  on(document, 'click', (e) => {
    const t = (e.target as Element).closest?.('.term,.lex-t'); if (!t || !root.contains(t)) return;
    e.preventDefault();
    const key = t.getAttribute('data-term') || t.getAttribute('data-t'); if (!key) return;
    showTip(t, key);
  });
  on(document, 'click', (e) => {
    if (!tip || !tip.classList.contains('show')) return;
    const t = e.target as Element;
    if (t.closest?.('.term,.lex-t') || t.closest?.('#tip')) return;
    hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true, signal });
  window.addEventListener('resize', hideTip, { passive: true, signal });
  on(document, 'keydown', (e) => { if ((e as KeyboardEvent).key === 'Escape') hideTip(); });

  /* ---------- quiz ---------- */
  let answered = 0; let correct = 0; let scoredDispatched = false;
  const chip = $('#scoreChip') as HTMLElement | null;
  const quizQs = $$('.q');
  const total = quizQs.filter((q) => q.getAttribute('data-answer') !== null && q.getAttribute('data-answer') !== '').length;
  const updChip = () => {
    if (chip) chip.innerHTML = '<svg class="ic"><use href="#i-target"/></svg> ' + toFa(answered) + ' از ' + toFa(total) + ' · ' + toFa(correct) + ' درست';
    // پایان آزمون درسنامه → امتیاز XP مثل بقیه‌ی سوالات وکیلای (فقط یک‌بار)
    if (total > 0 && answered >= total && !scoredDispatched) {
      scoredDispatched = true;
      hooks.onQuizScored?.(correct, total);
    }
  };
  quizQs.forEach((q) => {
    const ans = q.getAttribute('data-answer');
    if (ans !== null && ans !== '' && !q.classList.contains('tfq')) {
      /* MCQ */
      $$('.opt', q).forEach((o, i) => {
        on(o, 'click', () => {
          if (q.classList.contains('locked')) return;
          q.classList.add('done', 'locked');
          const pick = String(i + 1);
          $$('.opt', q).forEach((oo, j) => {
            (oo as HTMLButtonElement).disabled = true;
            if (String(j + 1) === ans) oo.classList.add('ok');
          });
          if (pick === ans) { o.classList.add('ok'); correct++; } else { o.classList.add('no'); }
          answered++; updChip();
        });
      });
    } else if (q.classList.contains('tfq')) {
      const vok = $('.verdict.v-ok', q); const vno = $('.verdict.v-no', q);
      $$('.tf-btn', q).forEach((b) => {
        on(b, 'click', () => {
          if (q.classList.contains('locked')) return;
          q.classList.add('done', 'locked');
          $$('.tf-btn', q).forEach((bb) => { (bb as HTMLButtonElement).disabled = true; });
          const pick = b.getAttribute('data-v');
          if (pick === ans) { b.classList.add('ok'); vok?.classList.add('show'); correct++; }
          else {
            b.classList.add('no'); vno?.classList.add('show');
            $$('.tf-btn', q).forEach((bb) => { if (bb.getAttribute('data-v') === ans) bb.classList.add('ok'); });
          }
          answered++; updChip();
        });
      });
    }
  });
  $$('.blank').forEach((b) => on(b, 'click', () => b.classList.add('open')));
  $$('.show-blanks').forEach((btn) => {
    on(btn, 'click', () => {
      const q = btn.closest('.q');
      $$('.blank', q || root).forEach((b) => b.classList.add('open'));
      (btn as HTMLElement).style.display = 'none';
    });
  });
  $$('.show-short').forEach((btn) => {
    on(btn, 'click', () => {
      const q = btn.closest('.short');
      q?.classList.toggle('open');
      const open = q?.classList.contains('open');
      btn.innerHTML = open ? '<svg class="ic"><use href="#i-up"/></svg> پنهان کردن پاسخ' : '<svg class="ic"><use href="#i-eye"/></svg> دیدن پاسخ کوتاه';
    });
  });
  updChip();

  /* ---------- نشان کردن (bookmark) فلش‌کارت‌ها و سوالات — v9 ---------- */
  // ذخیره‌سازی: localStorage بر اساس topicId؛ شناسه‌ی پایدار از هش متن کارت/سوال
  const BM_KEY = 'vakilo:rl-bm:v1';
  const topicKey = root.getAttribute('data-topic') || 'rl-generic';
  const bmHash = (s: string) => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'h' + (h >>> 0).toString(36);
  };
  let bmStore: { fc: Record<string, 1>; q: Record<string, 1> } = { fc: {}, q: {} };
  try {
    const all = JSON.parse(localStorage.getItem(BM_KEY) || '{}');
    if (all && typeof all === 'object' && all[topicKey]) bmStore = all[topicKey];
  } catch { /* localStorage در دسترس نیست */ }
  const saveBm = () => {
    try {
      const all = JSON.parse(localStorage.getItem(BM_KEY) || '{}');
      all[topicKey] = bmStore;
      localStorage.setItem(BM_KEY, JSON.stringify(all));
    } catch { /* ignore */ }
  };
  const BM_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>';
  let bmFirstFired = false;
  const syncBmBtn = (btn: HTMLElement, kind: 'fc' | 'q', id: string) => {
    const onMarked = !!bmStore[kind][id];
    btn.classList.toggle('on', onMarked);
    btn.setAttribute('aria-pressed', onMarked ? 'true' : 'false');
    const host = btn.parentElement;
    if (host) host.classList.toggle('bm-on', onMarked);
  };
  // شمارنده‌ی فیلترها — بعد از ساخت فیلترها تعریف می‌شود (bmFilterRegistry)
  const makeBmBtn = (kind: 'fc' | 'q', id: string) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rl-bm';
    btn.setAttribute('aria-label', 'نشان کردن برای مرور بعدی');
    btn.innerHTML = BM_SVG;
    on(btn, 'click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (bmStore[kind][id]) delete bmStore[kind][id];
      else {
        bmStore[kind][id] = 1;
        if (!bmFirstFired) { bmFirstFired = true; hooks.onBookmarkFirst?.(); }
      }
      saveBm();
      syncBmBtn(btn, kind, id);
      refreshBmFilters();
    });
    return btn;
  };
  // فلش‌کارت‌ها (دروسنامه + لغتنامه) — دکمه روی fcwrap می‌نشیند تا با چرخش ۳بعدی نچرخد
  $$('.fcard').forEach((c) => {
    const card = c as HTMLElement;
    if (card.dataset.rlBm === '1') return;
    card.dataset.rlBm = '1';
    const host = c.parentElement as HTMLElement | null;
    if (!host) return;
    const front = ($('.fq', c)?.textContent || '') + '|' + ($('.fback', c)?.textContent || '');
    const id = bmHash(front.replace(/\s+/g, ' ').trim().slice(0, 200));
    card.dataset.bmId = id;
    card.dataset.bmKind = 'fc';
    const btn = makeBmBtn('fc', id);
    host.appendChild(btn);
    syncBmBtn(btn, 'fc', id);
  });
  // سوالات آزمون (چهارگزینه‌ای/صحیح‌غلط/جای‌خالی/کوتاه)
  $$('.q').forEach((qq) => {
    const q = qq as HTMLElement;
    if (q.dataset.rlBm === '1') return;
    q.dataset.rlBm = '1';
    const stem = $('.qq', q)?.textContent || $('.tf-st', q)?.textContent || q.textContent || '';
    const id = bmHash(stem.replace(/\s+/g, ' ').trim().slice(0, 220));
    q.dataset.bmId = id;
    q.dataset.bmKind = 'q';
    const btn = makeBmBtn('q', id);
    q.appendChild(btn);
    syncBmBtn(btn, 'q', id);
  });
  // فیلتر «فقط نشان‌شده‌ها» — در بخش آزمون و بخش لغتنامه؛ شمارش فقط نشان‌شده‌های همان بخش
  const bmFilterRegistry: Array<{ btn: HTMLElement; kind: 'fc' | 'q'; scope: HTMLElement }> = [];
  const bmScopeCount = (kind: 'fc' | 'q', scope: Element) => {
    let n = 0;
    $$('[data-bm-kind="' + kind + '"]', scope).forEach((el) => {
      if (bmStore[kind][(el as HTMLElement).dataset.bmId || '']) n++;
    });
    return n;
  };
  const refreshBmFilters = () => {
    bmFilterRegistry.forEach(({ btn, kind, scope }) => {
      const n = bmScopeCount(kind, scope);
      const nEl = btn.querySelector('.n');
      if (nEl) nEl.textContent = toFa(n);
      if (n === 0) { // فیلترِ خالی خودش خاموش می‌شود
        btn.classList.remove('on');
        btn.setAttribute('aria-pressed', 'false');
        (scope.closest('section') || scope).classList.remove('bm-only');
      }
    });
  };
  // فیلتر «فقط نشان‌شده‌ها» — در بخش آزمون و بخش لغتنامه
  const mkBmFilter = (kind: 'fc' | 'q', anchor: Element | null, scope: Element | null, insertAfter: boolean) => {
    if (!anchor || !scope) return;
    const scopeEl = scope as HTMLElement;
    if (scopeEl.dataset.rlBmFilter === '1') return;
    scopeEl.dataset.rlBmFilter = '1';
    const count = bmScopeCount(kind, scopeEl);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rl-bm-filter';
    btn.dataset.kind = kind;
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = BM_SVG + '<span>نشان‌شده‌ها</span><span class="n">' + toFa(count) + '</span>';
    let onFilter = false;
    let hint: HTMLElement | null = null;
    bmFilterRegistry.push({ btn, kind, scope: scopeEl });
    on(btn, 'click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const n = bmScopeCount(kind, scopeEl);
      if (!onFilter && n === 0) {
        // چیزی نشان نشده — راهنمای گذرا
        if (!hint || !hint.isConnected) {
          hint = document.createElement('span');
          hint.className = 'rl-bm-hint';
          hint.textContent = 'هنوز چیزی در این بخش نشان نکرده‌ای — روی آیکون نشانِ هر کارت/سوال بزن';
          btn.insertAdjacentElement('afterend', hint);
          setTimeout(() => { hint?.remove(); }, 3200);
        }
        return;
      }
      onFilter = !onFilter;
      btn.classList.toggle('on', onFilter);
      btn.setAttribute('aria-pressed', onFilter ? 'true' : 'false');
      (scopeEl.closest('section') || scopeEl).classList.toggle('bm-only', onFilter);
    });
    if (insertAfter) anchor.insertAdjacentElement('afterend', btn);
    else {
      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex;margin-bottom:10px';
      bar.appendChild(btn);
      anchor.insertBefore(bar, anchor.firstChild);
    }
  };
  const quizChip = $('#scoreChip');
  if (quizChip) mkBmFilter('q', quizChip, quizChip.closest('.card') || quizChip.parentElement, true);
  if (lexGrid) mkBmFilter('fc', lexGrid.closest('.card'), lexGrid.parentElement || lexGrid, false);

  /* ---------- cleanup ---------- */
  return () => { ac.abort(); disposers.forEach((d) => d()); };
}
