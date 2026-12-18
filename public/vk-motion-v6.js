/* ==========================================================================
   VAKILAY — motion runtime v6
   --------------------------------------------------------------------------
   Three jobs, deliberately small. ~5 KB, no framework, no build step.

     1  mark the <html> so the v6 stylesheet switches on
        (no marker = the stylesheet is completely inert = zero risk)
     2  stamp the active header tab so CSS can paint the orange pill
     3  ripple a group of cards in, 38ms apart, when a tab changes

   It never moves, clones, or removes app elements. It only sets
   attributes and a CSS variable, both named `data-vk-m6*`.

   The reading bar (#vk-reading) is pure CSS — see section 9 of the
   stylesheet. Not one line of JavaScript draws it.
   ========================================================================== */
(function () {
  'use strict';

  var STEP = 38;          // ms between cards — the reference's number
  var MAX  = 12;          // stop rippling after a dozen, it just looks buggy

  var CARD = [
    '.glass-card',
    '.card-lift',
    '[data-slot="card"]',
    '.bg-card',
    '[style*="--spotlight-card-surface"]',
    '[style*="var(--card)"]'
  ].join(',');

  /* ── 1 · switch the stylesheet on ─────────────────────────────────── */
  var root = document.documentElement;
  root.setAttribute('data-vk-m6', '1');

  /* ── 1b · the reading bar ─────────────────────────────────────────
     CSS draws and animates it; something still has to put the element
     in the document. One node, appended to <body>, never touched again. */
  (function readingBar() {
    if (document.getElementById('vk-reading')) return;
    var bar = document.createElement('div');
    bar.id = 'vk-reading';
    bar.setAttribute('aria-hidden', 'true');
    bar.appendChild(document.createElement('i'));
    document.body.appendChild(bar);
  })();

  /* ── 2 · the nav pill ─────────────────────────────────────────────
     The header writes its own active state as a utility class
     (`text-[var(--navy)]`). We look for that exact marker rather than
     relying on aria-current, which the header never emits.
     Re-checked on every mutation, but throttled to one frame.          */
  var NAV = 'header.sticky nav';
  /* shell.tsx writes its active state as one of these */
  var ACTIVE_HINTS = ['text-[var(--navy)]', 'nav-active'];

  function stampNav() {
    var nav = document.querySelector(NAV);
    if (!nav) return;
    var btns = nav.querySelectorAll('button, a');
    for (var i = 0; i < btns.length; i++) {
      var el = btns[i];
      var cn = el.className || '';
      var on = ACTIVE_HINTS.some(function (h) { return cn.indexOf(h) !== -1; });
      if (on && el.getAttribute('data-vk-active') !== '1') {
        el.setAttribute('data-vk-active', '1');
      } else if (!on && el.hasAttribute('data-vk-active')) {
        el.removeAttribute('data-vk-active');
      }
    }
  }

  /* ── 3 · the ripple ───────────────────────────────────────────────
     Runs on: first paint after hydration, and whenever the page's own
     cross-fade wrapper swaps (i.e. the user changed tab).
     Only elements already inside the viewport are rippled — animating
     something the user cannot see is pure cost.                        */
  var reduce = window.matchMedia &&
               window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ripple() {
    if (reduce) return;

    var main = document.querySelector('main');
    if (!main) return;

    /* never fight a modal, a drawer, or a lesson reader */
    if (main.querySelector('.fixed.inset-0')) return;

    var all = main.querySelectorAll(CARD);
    var vh = window.innerHeight || 900;
    var n = 0;

    for (var i = 0; i < all.length && n < MAX; i++) {
      var el = all[i];

      /* skip the hero, it holds a photograph */
      if (el.classList.contains('subject-hero') || el.querySelector('.subject-hero')) continue;

      /* skip anything animating in its own wrapper already */
      if (el.closest('.reveal')) continue;

      /* skip hidden / offscreen */
      if (el.offsetWidth < 40 || el.offsetHeight < 30) continue;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (cs.position === 'fixed') continue;

      var r = el.getBoundingClientRect();
      if (r.top > vh + 60 || r.bottom < -60) continue;

      el.style.setProperty('--vk-m6-d', (n * STEP) + 'ms');
      el.setAttribute('data-vk-m6-run', '');
      n++;
    }

    /* clean the marker once the last card has landed, so a later
       ripple can start from scratch */
    if (n) {
      window.setTimeout(function () {
        var done = main.querySelectorAll('[data-vk-m6-run]');
        for (var k = 0; k < done.length; k++) {
          done[k].removeAttribute('data-vk-m6-run');
          done[k].style.removeProperty('--vk-m6-d');
        }
      }, n * STEP + 700);
    }
  }

  /* ── wire it up ─────────────────────────────────────────────────── */
  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      stampNav();
      ripple();
    });
  }

  function start() {
    stampNav();

    /* the first ripple: once now, once after <load> (fonts + images can
       still be swapping the tree when DOMContentLoaded fires), and once
       more on the first paint after that. Idempotent by design. */
    ripple();
    window.setTimeout(ripple, 120);
    window.addEventListener('load', function () { window.setTimeout(ripple, 40); }, { once: true });

    /* the page cross-fade swaps the wrapper's key, so watch the <main>
       children rather than listening for route events the app may not
       emit */
    /* watch <body>, not <main>: framer-motion REPLACES the <main> child
       on every tab switch, and an observer bound to the old node would
       die with it. body is stable for the whole session.

       React re-renders constantly, so we only act when a mutation really
       swapped a node *inside* <main> — not on every text or attribute
       change. Anything else is ignored, which keeps this off the hot
       path. */
    if (window.MutationObserver) {
      new MutationObserver(function (records) {
        for (var i = 0; i < records.length; i++) {
          var r = records[i];
          if (!r.addedNodes.length && !r.removedNodes.length) continue;
          var t = r.target;
          if (!t || t.nodeType !== 1) continue;
          if (t === document.querySelector('main') || t.closest('main')) {
            schedule();
            return;
          }
        }
      }).observe(document.body, { childList: true, subtree: true });
    }
    var nav = document.querySelector(NAV);
    if (nav && window.MutationObserver) {
      new MutationObserver(schedule).observe(nav, {
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
