(function () {
  if (window.__VAKILO_ENGINE_WIDGET_LOADED__) return;
  ((window.__VAKILO_ENGINE_WIDGET_LOADED__ = !0),
    (window.__VAKILO_OPEN =
      window.__VAKILO_OPEN ||
      async function (e) {
        try {
          e = e || {};
          var i = window.__vakiloSetView;
          if (!i) return;
          var o = {
            dashboard: "dashboard",
            lessons: "subjects",
            flashcards: "flashcards",
            practice: "practice",
            exams: "exam-config",
            review: "review",
            "study-plan": "study-plan",
            laws: "legal-library",
          };
          if (e.topicId && e.mode === "lesson") {
            i({ name: "lesson", topicId: e.topicId });
            return;
          }
          if (e.topicId && e.mode === "quiz") {
            var t = await fetch("/api/quiz/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  topicId: e.topicId,
                  mode: "topic",
                  questionCount: e.questionCount || 10,
                }),
              }),
              p = await t.json();
            if (!t.ok) throw new Error(p.error || "خطا");
            var d =
              window.__vakiloQuizStore && window.__vakiloQuizStore.getState();
            (d && typeof d.startQuiz == "function"
              ? d.startQuiz({
                  attemptId: p.attemptId,
                  questions: p.questions || [],
                  mode: "topic",
                  title: e.title || p.title || "آزمون مبحث",
                })
              : window.__vakiloStartExam &&
                window.__vakiloStartExam({
                  attemptId: p.attemptId,
                  questions: p.questions || [],
                  mode: "topic",
                  title: p.title || "آزمون مبحث",
                }),
              i({ name: "dashboard" }));
            return;
          }
          if (e.subjectObj && e.section === "flashcards") {
            (window.__vakiloSetFlashcardSubject &&
              window.__vakiloSetFlashcardSubject(e.subjectObj),
              i({ name: "flashcards" }));
            return;
          }
          e.section && i({ name: o[e.section] || e.section });
        } catch (n) {
          console.warn("__VAKILO_OPEN error", n);
        }
      }));
  const J = document.createElement("style");
  ((J.textContent = `

/* Keep the exam menu label static instead of the moving text band. */
[data-vk-menu-id="exam-config"] > div[aria-hidden="true"]{display:none!important;}
[data-vk-menu-id="exam-config"]:hover > button{background:rgba(255,131,75,0.1);}
/* Full-screen sessions sit above navigation; their own exit controls remain usable. */
body:has(.cp-fc) header.header-3d,body:has(.vk-pr-row) header.header-3d{z-index:0;}
body:has(.cp-fc) [class*="lg:hidden"][class*="fixed"][class*="bottom-0"],body:has(.vk-pr-row) [class*="lg:hidden"][class*="fixed"][class*="bottom-0"]{display:none!important;}
/* UX: the review component must have its card styles on every route. */
.cp-fc{display:block;width:100%;height:100%;perspective:1100px;background:none;border:0;padding:0;cursor:pointer;}
.cp-fc-inner{position:relative;width:100%;height:100%;transform-style:preserve-3d;}
.cp-fc-face{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;border-radius:24px;backface-visibility:hidden;-webkit-backface-visibility:hidden;text-align:center;overflow:auto;line-height:2;box-shadow:0 15px 35px rgba(20,20,22,0.22);}
.cp-fc-front{background:linear-gradient(145deg,#212026,#141416);border:1px solid rgba(255,131,75,0.45);}
.cp-fc-back{transform:rotateY(180deg);background:linear-gradient(145deg,#212026,#1a1a1d);border:1px solid #ff834b;}
.cp-fc-q,.cp-fc-a{color:var(--foreground,#ececec);font-weight:700;line-height:2;}.cp-fc-hint{font-size:.8rem;color:#9a9a9a;}
html.light .cp-fc-front{background:linear-gradient(145deg,#ececec,#ececec);}html.light .cp-fc-back{background:linear-gradient(145deg,#ececec,#ececec);}html.light .cp-fc-q,html.light .cp-fc-a{color:#212026;}
.cp-fc:focus-visible{outline:3px solid #ff834b;outline-offset:5px;border-radius:24px;}
#vk-section-study-suggestion{background:var(--card,#1a1a1d);border:1px solid var(--border,#9a9a9a);box-shadow:none;padding:14px 16px;border-radius:16px;color:var(--foreground,#ececec);}
.vk-suggestion-content{display:flex;align-items:center;gap:12px;}.vk-suggestion-icon{display:grid;place-items:center;flex:none;width:42px;height:42px;border-radius:13px;color:#ff834b;background:rgba(232,103,71,0.12);}.vk-suggestion-icon svg,.vk-study-suggestion-cta svg{width:20px;height:20px;}.vk-suggestion-copy{flex:1;min-width:0;}.vk-suggestion-copy strong{font-size:13px;}.vk-suggestion-copy p{margin:3px 0 0;font-size:12px;color:var(--muted-foreground,#9a9a9a);}
#vk-section-study-suggestion .vk-study-suggestion-cta{width:auto;min-width:145px;box-shadow:none;background:#e86747;color:#141416;border:0;padding:9px 13px;font-size:12px;white-space:nowrap;}
@media(max-width:600px){.vk-suggestion-content{flex-wrap:wrap;}#vk-section-study-suggestion .vk-study-suggestion-cta{width:100%;}.cp-fc-face{padding:18px;}}
@media(min-width:1024px){.fixed.inset-0:has(.vk-pr-row)> .max-w-3xl{max-width:1320px;padding-top:22px;}.vk-pr-row{grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);gap:24px;align-items:start;}.vk-pr-side{align-self:start;}.vk-pr-main>div:first-child{margin-bottom:12px;}.vk-pr-row button{min-height:0;}}

    #vk-eng-fab {
      position: fixed;
      left: 16px;
      bottom: 84px;
      z-index: 9998;
      background: linear-gradient(135deg, #141416 0%, #1a1a1d 100%);
      color: #ececec;
      border: 1px solid rgba(232,103,71,0.45);
      border-radius: 999px;
      padding: 8px 14px;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 7px;
      box-shadow: 0 10px 25px rgba(20,20,22,0.45);
      direction: rtl;
      transition: transform 0.15s ease, border-color 0.15s ease;
    }
    #vk-eng-fab:hover {
      transform: translateY(-2px);
      border-color: #e86747;
    }
    #vk-eng-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #cc5a3f;
      box-shadow: 0 0 8px #cc5a3f;
    }
    #vk-eng-drawer {
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: min(455px, 95vw);
      z-index: 9999;
      background: rgba(20,20,22,0.97);
      backdrop-filter: blur(14px);
      color: #ececec;
      border-right: 1px solid rgba(204,90,63,0.22);
      box-shadow: 12px 0 40px rgba(20,20,22,0.65);
      direction: rtl;
      font-family: inherit;
      display: none;
      flex-direction: column;
      overflow: hidden;
    }
    #vk-eng-drawer.open { display: flex; }
    .vk-eng-hdr {
      padding: 14px 16px;
      border-bottom: 1px solid rgba(204,90,63,0.16);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(26,26,29,0.7);
    }
    .vk-eng-body {
      padding: 14px 16px;
      overflow-y: auto;
      flex: 1;
      font-size: 12.5px;
      line-height: 1.7;
    }
    .vk-eng-card {
      background: rgba(26,26,29,0.65);
      border: 1px solid rgba(204,90,63,0.16);
      border-radius: 12px;
      padding: 11px 13px;
      margin-bottom: 11px;
    }
    .vk-eng-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      background: rgba(232,103,71,0.15);
      color: #ff834b;
      margin-left: 6px;
    }
    .vk-eng-badge-gold {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 10.5px;
      background: rgba(232,103,71,0.15);
      color: #e86747;
      border: 1px solid rgba(232,103,71,0.28);
      margin-bottom: 4px;
    }
    .vk-eng-chip-law {
      display: inline-block;
      padding: 1px 7px;
      border-radius: 6px;
      font-size: 10.5px;
      background: rgba(204,90,63,0.14);
      color: #ff834b;
      border: 1px solid rgba(204,90,63,0.3);
      cursor: pointer;
      margin: 3px 0 0 5px;
    }
    .vk-eng-chip-law:hover { background: rgba(204,90,63,0.25); }
    .vk-eng-btn-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .vk-eng-btn {
      background: rgba(33,32,38,0.85);
      color: #ececec;
      border: 1px solid rgba(204,90,63,0.28);
      border-radius: 8px;
      padding: 5px 10px;
      font-family: inherit;
      font-size: 11.5px;
      cursor: pointer;
    }
    .vk-eng-btn:hover { background: rgba(33,32,38,0.95); }
    .vk-eng-btn.primary {
      background: rgba(232,103,71,0.22);
      border-color: rgba(232,103,71,0.5);
      color: #ff834b;
    }
    .vk-eng-btn.gold {
      background: rgba(255,131,75,0.2);
      border-color: rgba(232,103,71,0.5);
      color: #ff834b;
    }
    .vk-eng-q-item {
      margin-bottom: 6px;
      padding-bottom: 6px;
      border-bottom: 1px dashed rgba(204,90,63,0.14);
    }
    .vk-eng-q-item:last-child { border-bottom: none; margin-bottom: 0; padding-bottom: 0; }
    .vk-eng-q-lbl { color: #e86747; font-weight: 600; }
    .vk-eng-cap-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
      margin-top: 8px;
    }
    .vk-eng-cap-box {
      background: rgba(20,20,22,0.55);
      border: 1px solid rgba(204,90,63,0.18);
      border-radius: 8px;
      padding: 6px 8px;
      font-size: 11px;
    }

    /* نوار چک‌این ۳ثانیه‌ای انرژی و کالیبراسیون ۵سؤالی بالای کارت هیرو خانه */
    #vk-home-smart-bar {
      direction: rtl;
      background: linear-gradient(135deg, rgba(20,20,22,0.92) 0%, rgba(26,26,29,0.88) 100%);
      border: 1px solid rgba(232,103,71,0.32);
      border-radius: 16px;
      padding: 10px 13px;
      margin-bottom: 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      box-shadow: 0 6px 20px rgba(20,20,22,0.22);
    }
    .vk-energy-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 5px;
    }
    .vk-energy-chip {
      background: rgba(26,26,29,0.9);
      color: #ececec;
      border: 1px solid rgba(204,90,63,0.28);
      border-radius: 999px;
      padding: 4px 10px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .vk-energy-chip:hover {
      border-color: rgba(232,103,71,0.6);
      color: #ececec;
    }
    .vk-energy-chip.active {
      background: linear-gradient(135deg, #ff834b 0%, #e86747 100%);
      color: #141416;
      border-color: #e86747;
      font-weight: 800;
    }
    .vk-calib-trigger {
      background: rgba(232,103,71,0.16);
      color: #ff834b;
      border: 1px solid rgba(232,103,71,0.45);
      border-radius: 999px;
      padding: 5px 12px;
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .vk-calib-trigger:hover { background: rgba(232,103,71,0.28); }
    #vk-guided-assistant-home,
    #vk-section-study-suggestion {
      direction: rtl;
      background: linear-gradient(135deg, rgba(20,20,22,0.96) 0%, rgba(33,32,38,0.9) 100%);
      border: 1px solid rgba(232,103,71,0.44);
      border-radius: 18px;
      padding: 14px 16px;
      margin: 12px 0;
      color: #ececec;
      box-shadow: 0 10px 28px rgba(20,20,22,0.3);
    }
    .vk-guided-step-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin: 10px 0;
    }
    .vk-guided-step-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-radius: 11px;
      font-size: 11.5px;
      border: 1px solid rgba(204,90,63,0.2);
      background: rgba(20,20,22,0.62);
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .vk-guided-step-row:hover {
      border-color: rgba(232,103,71,0.55);
    }
    .vk-guided-step-row.is-current {
      background: rgba(232,103,71,0.14);
      border-color: rgba(232,103,71,0.65);
    }
    .vk-guided-step-row.is-done {
      background: rgba(204,90,63,0.11);
      border-color: rgba(204,90,63,0.36);
      opacity: 0.92;
    }
    .vk-study-suggestion-cta {
      width: 100%;
      background: linear-gradient(135deg, #ff834b 0%, #e86747 100%);
      color: #141416;
      border: 1px solid #ff834b;
      border-radius: 12px;
      padding: 10px 14px;
      font-family: inherit;
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: transform 0.12s ease, filter 0.15s ease;
      box-shadow: 0 6px 16px rgba(255,131,75,0.28);
    }
    .vk-study-suggestion-cta:hover {
      filter: brightness(1.05);
      transform: translateY(-1px);
    }
    .vk-study-suggestion-cta:disabled {
      opacity: 0.65;
      cursor: wait;
      transform: none;
    }
    #vk-q-telemetry-bar {
      direction: rtl;
      background: rgba(20,20,22,0.85);
      border: 1px solid rgba(232,103,71,0.28);
      border-radius: 12px;
      padding: 7px 10px;
      margin: 8px 0 10px 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 11.5px;
    }
    .vk-conf-chip {
      background: rgba(26,26,29,0.9);
      color: #ececec;
      border: 1px solid rgba(204,90,63,0.3);
      border-radius: 999px;
      padding: 4px 10px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .vk-conf-chip.active-certain {
      background: rgba(204,90,63,0.22);
      border-color: #cc5a3f;
      color: #ff834b;
      font-weight: 800;
    }
    .vk-conf-chip.active-doubt {
      background: rgba(255,131,75,0.24);
      border-color: #ff834b;
      color: #ff834b;
      font-weight: 800;
    }
    #vk-error-reason-box {
      direction: rtl;
      background: rgba(20,20,22,0.9);
      border: 1px solid rgba(232,103,71,0.36);
      border-radius: 12px;
      padding: 10px 12px;
      margin-top: 10px;
      font-size: 12px;
    }
    .vk-err-chip {
      background: rgba(26,26,29,0.95);
      color: #ececec;
      border: 1px solid rgba(204,90,63,0.34);
      border-radius: 999px;
      padding: 5px 10px;
      font-family: inherit;
      font-size: 11px;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .vk-err-chip:hover {
      border-color: #e86747;
      color: #ececec;
    }
    .vk-err-chip.selected {
      background: rgba(232,103,71,0.24);
      border-color: #e86747;
      color: #ff834b;
      font-weight: 800;
    }
    #vk-study-engagement-bar {
      direction: rtl;
      background: linear-gradient(135deg, rgba(20,20,22,0.9) 0%, rgba(26,26,29,0.88) 100%);
      border: 1px solid rgba(232,103,71,0.32);
      border-radius: 13px;
      padding: 8px 12px;
      margin: 8px 0 12px 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
    }
    .vk-ambig-btn {
      background: rgba(255,131,75,0.18);
      color: #ff834b;
      border: 1px solid rgba(232,103,71,0.45);
      border-radius: 999px;
      padding: 4px 11px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
    }
    .vk-ambig-btn:hover { background: rgba(255,131,75,0.3); }
    #vk-home-feedback {
      width: 100%;
      font-size: 11px;
      color: #ff834b;
      display: none;
      padding-top: 4px;
      border-top: 1px dashed rgba(232,103,71,0.22);
    }

    /* مودال ۵ سؤال طلایی شخصی‌سازی مطالعه */
    #vk-profile-backdrop {
      position: fixed;
      inset: 0;
      z-index: 10005;
      background: rgba(20,20,22,0.78);
      backdrop-filter: blur(6px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 14px;
      direction: rtl;
    }
    #vk-profile-backdrop.open { display: flex; }
    #vk-profile-modal {
      width: min(560px, 96vw);
      max-height: 90vh;
      overflow-y: auto;
      background: #141416;
      color: #ececec;
      border: 1px solid rgba(232,103,71,0.4);
      border-radius: 18px;
      padding: 18px;
      box-shadow: 0 24px 60px rgba(20,20,22,0.7);
      font-family: inherit;
    }
    .vk-pm-sec {
      background: rgba(26,26,29,0.6);
      border: 1px solid rgba(204,90,63,0.16);
      border-radius: 12px;
      padding: 11px 12px;
      margin-bottom: 10px;
    }
    .vk-pm-lbl {
      font-size: 12px;
      font-weight: 700;
      color: #e86747;
      margin-bottom: 6px;
      display: block;
    }
    .vk-pm-opt-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .vk-pm-pill {
      background: rgba(20,20,22,0.85);
      color: #ececec;
      border: 1px solid rgba(204,90,63,0.26);
      border-radius: 9px;
      padding: 5px 10px;
      font-family: inherit;
      font-size: 11.5px;
      cursor: pointer;
    }
    .vk-pm-pill.selected {
      background: rgba(255,131,75,0.22);
      color: #ff834b;
      border-color: #e86747;
      font-weight: 700;
    }
    .vk-pm-pill.selected-green {
      background: rgba(204,90,63,0.22);
      color: #ff834b;
      border-color: #cc5a3f;
      font-weight: 700;
    }
    .vk-pm-select, .vk-pm-input {
      background: #1a1a1d;
      color: #ececec;
      border: 1px solid rgba(204,90,63,0.35);
      border-radius: 8px;
      padding: 5px 8px;
      font-family: inherit;
      font-size: 12px;
    }
  `),
    document.head.appendChild(J));
  const M = document.createElement("button");
  ((M.id = "vk-eng-fab"),
    (M.type = "button"),
    (M.innerHTML =
      '<span id="vk-eng-dot"></span><span>موتور هوشمند وکیلای</span>'));
  const h = document.createElement("div");
  ((h.id = "vk-eng-drawer"),
    (h.innerHTML = `
    <div class="vk-eng-hdr">
      <div>
        <strong style="font-size:13.5px;"> موتور تصمیم‌گیری و زمان‌بندی وکیلای</strong>
        <div id="vk-eng-sub" style="font-size:11px;color:#cc5a3f;margin-top:2px;">در حال اتصال...</div>
      </div>
      <button type="button" class="vk-eng-btn" id="vk-eng-close">بستن ✕</button>
    </div>
    <div class="vk-eng-body" id="vk-eng-content">در حال بارگذاری وضعیت یادگیری...</div>
  `));
  const j = document.createElement("div");
  ((j.id = "vk-profile-backdrop"),
    (j.innerHTML = '<div id="vk-profile-modal"></div>'),
    document.body.appendChild(h),
    document.body.appendChild(j));
  const _ = h.querySelector("#vk-eng-content"),
    re = h.querySelector("#vk-eng-sub"),
    k = j.querySelector("#vk-profile-modal");
  let $ = {
    daily_energy_state: "normal",
    exam_target_mode: "both",
    weekday_minutes: 90,
    weekend_minutes: 180,
  };
  function Y(e) {
    return e === "kanoon"
      ? "کانون وکلا"
      : e === "markaz"
        ? "مرکز وکلا"
        : e === "both"
          ? "هر دو آزمون (کانون + مرکز)"
          : e || "کانون وکلا";
  }
  function N() {
    typeof window.__vakiloSetView == "function" &&
      (window.__vakiloSetView({ name: "study-plan" }),
      setTimeout(() => {
        window.__vakiloSetView({ name: "dashboard" });
      }, 35));
  }
  function y(e) {
    return typeof window.__vakiloSetView == "function"
      ? (window.__vakiloSetView(e), h.classList.remove("open"), !0)
      : !1;
  }
  async function X(e, i) {
    try {
      const o = await fetch("/api/vakilo-engine/daily-checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ energyState: e }),
        }),
        t = await o.json();
      if (!o.ok) throw new Error(t.error || "خطا در ثبت چک‌این");
      (($ = t.studyProfile || $),
        ($.daily_energy_state = e),
        i &&
          ((i.style.display = "block"), (i.textContent = `✓ ${t.messageFa}`)),
        L(),
        N(),
        h.classList.contains("open") && O());
    } catch (o) {
      i && ((i.style.display = "block"), (i.textContent = `خطا: ${o.message}`));
    }
  }
  async function Z() {
    (j.classList.add("open"),
      (k.innerHTML =
        '<div style="padding:18px;text-align:center;color:#cc5a3f;">در حال دریافت پروفایل مطالعه...</div>'));
    try {
      let r = function () {
        const c = p.filter(
          (l) =>
            !(
              n.examTargetMode === "markaz" &&
              (l.slug === "usul-fiqh" || l.slug === "ussul-al-fiqh")
            ),
        );
        ((k.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div>
              <strong style="font-size:15px;color:#ececec;"> کالیبراسیون ۵سؤالی موتور برنامه‌ریزی</strong>
              <div style="font-size:11px;color:#cc5a3f;">شخصی‌سازی دقیق اولویت اول (هیرو)، دوم و سوم و برنامهٔ هفتگی</div>
            </div>
            <button type="button" class="vk-eng-btn" id="vk-pm-close">بستن ✕</button>
          </div>

          <div class="vk-pm-sec">
            <span class="vk-pm-lbl">۱. کدام آزمون وکالت هدف اصلی توست؟</span>
            <div class="vk-pm-opt-row">
              ${[
                ["kanoon", " فقط کانون وکلا (اسکودا)"],
                ["markaz", " فقط مرکز وکلا قوه قضاییه"],
                ["both", " هر دو آزمون (هستهٔ مشترک هوشمند)"],
              ]
                .map(
                  ([l, g]) =>
                    `<button type="button" class="vk-pm-pill ${n.examTargetMode === l ? "selected" : ""}" data-q1="${l}">${g}</button>`,
                )
                .join("")}
            </div>
          </div>

          <div class="vk-pm-sec">
            <span class="vk-pm-lbl">۲. سابقه و وضعیت فعلی مطالعه‌ات چیست؟</span>
            <div class="vk-pm-opt-row">
              ${[
                ["beginner", " تازه از صفر شروع کرده‌ام"],
                ["one_pass", " یک دور خوانده‌ام ولی تست کم زده‌ام"],
                ["retaker", " داوطلب سال قبل (تمرکز روی تست و تثبیت)"],
                ["strong_base_busy", " پایهٔ قوی دارم اما زمانم محدود است"],
              ]
                .map(
                  ([l, g]) =>
                    `<button type="button" class="vk-pm-pill ${n.experienceLevel === l ? "selected" : ""}" data-q2="${l}">${g}</button>`,
                )
                .join("")}
            </div>
          </div>

          <div class="vk-pm-sec">
            <span class="vk-pm-lbl">۳. ظرفیت واقعی «شنبه تا چهارشنبه» در برابر «پنجشنبه و جمعه» + ساعت اوج تمرکز</span>
            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px;">
              <label style="font-size:11.5px;">شنبه تا چهارشنبه:
                <select class="vk-pm-select" id="vk-pm-weekday">
                  ${[30, 60, 90, 120, 150, 180, 240].map((l) => `<option value="${l}" ${Number(n.weekdayMinutes) === l ? "selected" : ""}>${l} دقیقه (${(l / 60).toFixed(l % 60 ? 1 : 0)} ساعت)</option>`).join("")}
                </select>
              </label>
              <label style="font-size:11.5px;">پنجشنبه و جمعه:
                <select class="vk-pm-select" id="vk-pm-weekend">
                  ${[60, 120, 180, 240, 300, 360].map((l) => `<option value="${l}" ${Number(n.weekendMinutes) === l ? "selected" : ""}>${l} دقیقه (${(l / 60).toFixed(l % 60 ? 1 : 0)} ساعت)</option>`).join("")}
                </select>
              </label>
            </div>
            <div class="vk-pm-opt-row">
              ${[
                ["morning", " صبح (ذهن باز)"],
                ["afternoon", " عصر"],
                ["evening", " شب (۱۸ تا ۲۲)"],
                ["late_night", " آخر شب"],
              ]
                .map(
                  ([l, g]) =>
                    `<button type="button" class="vk-pm-pill ${n.peakFocusWindow === l ? "selected" : ""}" data-peak="${l}">${g}</button>`,
                )
                .join("")}
            </div>
          </div>

          <div class="vk-pm-sec">
            <span class="vk-pm-lbl">۴. درس چالشی/فرار (شکستن به لقمهٔ ۱۵ دقیقه‌ای) و درس نقطهٔ قوت (پیش‌آزمون راستی‌آزمایی)</span>
            <div style="font-size:11px;color:#cc5a3f;margin-bottom:5px;">درس چالشی یا فرار برایت کدام است؟</div>
            <div class="vk-pm-opt-row" style="margin-bottom:8px;">
              ${c
                .map((l) => {
                  const g = l.slug.replace(/-/g, "_");
                  return `<button type="button" class="vk-pm-pill ${n.fearSubjects.has(g) || n.fearSubjects.has(l.slug) ? "selected" : ""}" data-fear="${g}">${l.title}</button>`;
                })
                .join("")}
            </div>
            <div style="font-size:11px;color:#cc5a3f;margin-bottom:5px;">کدام درس نقطهٔ قوت توست؟ (موتور بدون تست، تسلط کاذب نمی‌دهد؛ با پیش‌آزمون راستی‌آزمایی می‌کند)</div>
            <div class="vk-pm-opt-row">
              ${c
                .map((l) => {
                  const g = l.slug.replace(/-/g, "_");
                  return `<button type="button" class="vk-pm-pill ${n.strongSubjects.has(g) || n.strongSubjects.has(l.slug) ? "selected-green" : ""}" data-strong="${g}">${l.title}</button>`;
                })
                .join("")}
            </div>
          </div>

          <div class="vk-pm-sec">
            <span class="vk-pm-lbl">۵. آیا هم‌زمان با کلاس یا کتاب بیرونی پیش می‌روی؟</span>
            <div class="vk-pm-opt-row" style="margin-bottom:8px;">
              <button type="button" class="vk-pm-pill ${n.externalStudyMode === "vakilo_only" ? "selected" : ""}" data-ext="vakilo_only"> فقط با مسیر هوشمند وکیلای پیش می‌روم</button>
              <button type="button" class="vk-pm-pill ${n.externalStudyMode === "parallel_class_or_book" ? "selected" : ""}" data-ext="parallel_class_or_book"> هم‌زمان کلاس/منبع بیرونی دارم (هم‌فازی مبحث)</button>
            </div>
            ${
              n.externalStudyMode === "parallel_class_or_book"
                ? `<div>
                    <label style="font-size:11px;color:#ececec;display:block;margin-bottom:4px;">مبحث فعلی کلاس/منبع بیرونی‌ات تا اولویت ۱ با آن هم‌فاز شود:</label>
                    <select class="vk-pm-select" id="vk-pm-ext-topic" style="width:100%;">
                      <option value="">— انتخاب مبحث فعلی —</option>
                      ${d.map((l) => `<option value="${l.id}" ${n.currentExternalTopicId === l.id ? "selected" : ""}>${l.subject?.title || ""} · ${l.title}</option>`).join("")}
                    </select>
                  </div>`
                : ""
            }
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
            <button type="button" class="vk-eng-btn" id="vk-pm-cancel">انصراف</button>
            <button type="button" class="vk-eng-btn gold" id="vk-pm-save" style="font-weight:800;padding:7px 16px;"> ذخیره و چیدن برنامهٔ شخصی‌سازی‌شده</button>
          </div>
        `),
          (k.querySelector("#vk-pm-close").onclick = () =>
            j.classList.remove("open")),
          (k.querySelector("#vk-pm-cancel").onclick = () =>
            j.classList.remove("open")),
          k.querySelectorAll("[data-q1]").forEach((l) => {
            l.onclick = () => {
              ((n.examTargetMode = l.getAttribute("data-q1")), r());
            };
          }),
          k.querySelectorAll("[data-q2]").forEach((l) => {
            l.onclick = () => {
              ((n.experienceLevel = l.getAttribute("data-q2")), r());
            };
          }),
          k.querySelectorAll("[data-peak]").forEach((l) => {
            l.onclick = () => {
              ((n.peakFocusWindow = l.getAttribute("data-peak")), r());
            };
          }),
          k.querySelectorAll("[data-fear]").forEach((l) => {
            l.onclick = () => {
              const g = l.getAttribute("data-fear");
              (n.fearSubjects.has(g)
                ? n.fearSubjects.delete(g)
                : (n.fearSubjects.add(g), n.strongSubjects.delete(g)),
                r());
            };
          }),
          k.querySelectorAll("[data-strong]").forEach((l) => {
            l.onclick = () => {
              const g = l.getAttribute("data-strong");
              (n.strongSubjects.has(g)
                ? n.strongSubjects.delete(g)
                : (n.strongSubjects.add(g), n.fearSubjects.delete(g)),
                r());
            };
          }),
          k.querySelectorAll("[data-ext]").forEach((l) => {
            l.onclick = () => {
              ((n.externalStudyMode = l.getAttribute("data-ext")), r());
            };
          }));
        const a = k.querySelector("#vk-pm-weekday");
        a &&
          (a.onchange = () => {
            n.weekdayMinutes = Number(a.value);
          });
        const s = k.querySelector("#vk-pm-weekend");
        s &&
          (s.onchange = () => {
            n.weekendMinutes = Number(s.value);
          });
        const f = k.querySelector("#vk-pm-ext-topic");
        (f &&
          (f.onchange = () => {
            n.currentExternalTopicId = f.value;
          }),
          (k.querySelector("#vk-pm-save").onclick = async (l) => {
            const g = l.currentTarget,
              S = k.querySelector("#vk-pm-ext-topic");
            (S && S.value && (n.currentExternalTopicId = S.value),
              (g.disabled = !0),
              (g.textContent = "در حال محاسبهٔ برنامهٔ تطبیقی..."));
            try {
              const w = await fetch("/api/vakilo-engine/study-profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    examTargetMode: n.examTargetMode,
                    experienceLevel: n.experienceLevel,
                    weekdayMinutes: n.weekdayMinutes,
                    weekendMinutes: n.weekendMinutes,
                    peakFocusWindow: n.peakFocusWindow,
                    fearSubjects: Array.from(n.fearSubjects),
                    strongSubjects: Array.from(n.strongSubjects),
                    externalStudyMode: n.externalStudyMode,
                    currentExternalTopicId: n.currentExternalTopicId || null,
                    regeneratePlan: !0,
                  }),
                }),
                E = await w.json();
              if (!w.ok) throw new Error(E.error || "خطا در ذخیرهٔ پروفایل");
              (($ = E.studyProfile || $),
                j.classList.remove("open"),
                L(),
                N(),
                h.classList.contains("open") && O());
            } catch (w) {
              ((g.disabled = !1),
                (g.textContent = `خطا: ${w.message} — تلاش مجدد`));
            }
          }));
      };
      var e = r;
      const i = await fetch("/api/vakilo-engine/study-profile", {
          cache: "no-store",
        }),
        o = await i.json();
      if (!i.ok) throw new Error(o.error || "خطا در دریافت پروفایل");
      const t = o.studyProfile || {},
        p = o.subjects || [],
        d = o.assessableTopics || [],
        n = {
          examTargetMode: t.exam_target_mode || "both",
          experienceLevel: t.experience_level || "beginner",
          weekdayMinutes: t.weekday_minutes || 90,
          weekendMinutes: t.weekend_minutes || 180,
          peakFocusWindow: t.peak_focus_window || "evening",
          fearSubjects: new Set(t.fear_subjects || []),
          strongSubjects: new Set(t.strong_subjects || []),
          externalStudyMode: t.external_study_mode || "vakilo_only",
          currentExternalTopicId: t.current_external_objective_id || "",
        };
      r();
    } catch (i) {
      k.innerHTML = `<div style="color:#ff834b;padding:14px;">خطا در بارگذاری پروفایل: ${i.message}</div>`;
    }
  }
  function L() {
    const e = document.getElementById("vk-home-smart-bar");
    if (!e) return;
    const i = $.daily_energy_state || "normal";
    e.querySelectorAll("[data-vk-energy]").forEach((t) => {
      t.classList.toggle("active", t.getAttribute("data-vk-energy") === i);
    });
    const o = e.querySelector("#vk-home-prof-meta");
    o &&
      (o.textContent = `${Y($.exam_target_mode)} · کاری ${$.weekday_minutes || 90}د / آخر هفته ${$.weekend_minutes || 180}د`);
  }
  (fetch("/api/vakilo-engine/study-profile", { cache: "no-store" })
    .then((e) => (e.ok ? e.json() : null))
    .then((e) => {
      e && e.studyProfile && (($ = e.studyProfile), L());
    })
    .catch(() => {}),
    new MutationObserver(() => {
      typeof T == "function" && T();
    }).observe(document.body, { childList: !0, subtree: !0 }),
    setTimeout(() => {
      typeof T == "function" && T();
    }, 400));
  async function D(e) {
    const i = await fetch("/api/vakilo-engine/start-smart-exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: e, questionCount: 10 }),
      }),
      o = await i.json();
    if (!i.ok) throw new Error(o.error || "خطا در آماده‌سازی آزمون");
    typeof window.__vakiloStartExam == "function" &&
    typeof window.__vakiloSetView == "function"
      ? (window.__vakiloStartExam(o),
        window.__vakiloSetView({ name: "dashboard" }),
        h.classList.remove("open"))
      : y({ name: e === "past_exam" ? "past-exams" : "exam-config" });
  }
  async function O() {
    _.innerHTML =
      '<div style="color:#cc5a3f;">در حال دریافت تحلیل زنده از موتور...</div>';
    try {
      const e = await fetch("/api/vakilo-engine/widget-state", {
          cache: "no-store",
        }),
        i = await e.json();
      if (!e.ok) throw new Error(i.error || "خطا در ارتباط با موتور");
      (i.study_profile && (($ = i.study_profile), L()),
        (re.textContent = `نسخهٔ قواعد: ${i.rule_version} | مسیر: ${Y(i.exam_type)}`));
      const o = i.five_questions || {},
        t = i.next_step || {},
        p = t.site_modality || {},
        d = i.siteCapabilitiesSummary || {},
        n = i.study_profile || {},
        r = i.negative_mark_analytics || {},
        c = r.error_reasons_breakdown || {},
        a = r.distractor_traps_breakdown || {},
        s = i.study_engagement_analytics || {},
        f = i.curriculum_intelligence || {},
        l = f.coverage_summary || {},
        g = f.prerequisite_graph || {},
        S = f.fiqh_tracks || {},
        w = new Map();
      for (const b of d.subjects || [])
        (w.set(b.slug, b), w.set(b.slug.replace(/-/g, "_"), b));
      const E = (i.today_plan && i.today_plan.activities) || [],
        P = E.find(
          (b) => b.status === "planned" && b.activity_type !== "break",
        );
      let ue = `
        <div class="vk-eng-card" style="border-color:rgba(232,103,71,0.35);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;">
            <strong style="color:#ff834b;"> چک‌این انرژی امروز و پروفایل مطالعه</strong>
            <button type="button" class="vk-eng-btn gold" id="vk-drawer-open-calib"> ۵ سؤال طلایی</button>
          </div>
          <div style="font-size:11px;color:#ececec;margin-bottom:6px;">
            ظرفیت روز کاری: <strong>${n.weekday_minutes || 90} دقیقه</strong> · آخر هفته: <strong>${n.weekend_minutes || 180} دقیقه</strong>
          </div>
          <div class="vk-eng-btn-row">
            <button type="button" class="vk-energy-chip ${n.daily_energy_state === "full" ? "active" : ""}" data-drawer-energy="full"> پرانرژی</button>
            <button type="button" class="vk-energy-chip ${(n.daily_energy_state || "normal") === "normal" ? "active" : ""}" data-drawer-energy="normal"> معمولی</button>
            <button type="button" class="vk-energy-chip ${n.daily_energy_state === "low" ? "active" : ""}" data-drawer-energy="low"> خسته / ۱۵ دقیقه</button>
          </div>
        </div>

        <div class="vk-eng-card" style="border-color:rgba(232,103,71,0.35);">
          <div style="font-weight:800;color:#ff834b;margin-bottom:5px;"> رادار ریسک نمرهٔ منفی (۱ به ۳) و تله‌متری تست‌زنی</div>
          <div class="vk-eng-cap-grid" style="margin-bottom:6px;">
            <div class="vk-eng-cap-box"> <strong>توهم تسلط:</strong> ${r.overconfident_traps_count || 0} مورد</div>
            <div class="vk-eng-cap-box"> <strong>درستِ شکننده:</strong> ${r.fragile_corrects_count || 0} مورد</div>
            <div class="vk-eng-cap-box"> <strong>شکِ دوگزینه‌ای:</strong> ${r.honest_doubts_count || 0} مورد</div>
            <div class="vk-eng-cap-box"> <strong>میانگین مکث:</strong> ${r.avg_dwell_sec || 0} ثانیه</div>
          </div>
          <div style="font-size:11px;color:#ececec;margin-bottom:4px;">
            علل خطای ثبت‌شده:  فراموشی ماده (${c.forgot_statute || 0}) ·  شک ۲ گزینه (${c.doubt_between_two || 0}) ·  بی‌دقتی صورت (${c.misread_stem || 0}) ·  نخوانده (${c.unseen_topic || 0})
          </div>
          <div style="font-size:11px;color:#ff834b;margin-bottom:4px;">
             دام گزینه‌های غلط: تبصره/استثنا (${a.exception_tabserah || 0}) · مواعید/اعداد (${a.statutory_deadline_number || 0}) · صلاحیت (${a.jurisdiction_authority || 0}) · ضمانت اجرا (${a.legal_effect_sanction || 0}) · تشابه نهاد (${a.similar_institution || 0})
          </div>
          ${r.dominant_trap_warning_fa ? `<div style="font-size:11px;color:#ff834b;margin-bottom:4px;">${r.dominant_trap_warning_fa}</div>` : ""}
          <div style="font-size:11.5px;color:#ff834b;">${r.coaching_advice_fa || ""}</div>
        </div>

        <div class="vk-eng-card" style="border-color:rgba(232,103,71,0.32);">
          <div style="font-weight:800;color:#ff834b;margin-bottom:5px;"> تله‌متری مطالعهٔ فعال درسنامه و مواد قانونی</div>
          <div class="vk-eng-cap-grid" style="margin-bottom:5px;">
            <div class="vk-eng-cap-box"> <strong>مطالعهٔ عمیق:</strong> ${s.engaged_sessions || 0} نوبت</div>
            <div class="vk-eng-cap-box"> <strong>اسکرول سریع:</strong> ${s.skim_warnings || 0} هشدار</div>
            <div class="vk-eng-cap-box"> <strong>علامت ابهام:</strong> ${s.ambiguity_flags || 0} مورد</div>
            <div class="vk-eng-cap-box"> <strong>زمان فعال:</strong> ${s.total_active_reading_min || 0} دقیقه</div>
          </div>
          <div style="font-size:11.5px;color:#ff834b;">${s.coaching_fa || ""}</div>
        </div>

        <div class="vk-eng-card">
          <div style="margin-bottom:5px;">
            <span class="vk-eng-badge">اولویت اول امروز (کارت هیرو)</span>
            ${p.tool_badge_fa ? `<span class="vk-eng-badge-gold">${p.tool_badge_fa}</span>` : ""}
            <div style="margin-top:4px;"><strong>${t.title || t.objective_title || "—"}</strong></div>
          </div>
          <div style="color:#ececec;font-size:12px;">${p.action_hint_fa || t.explanation || ""}</div>
          ${(p.law_articles || []).length ? `<div style="margin-top:5px;">${p.law_articles.map((b) => `<button type="button" class="vk-eng-chip-law" data-open-law="${b.article_id}"> ${b.label}</button>`).join("")}</div>` : ""}
          <div class="vk-eng-btn-row">
            <button type="button" class="vk-eng-btn gold" data-launch-step="1" data-obj="${t.objective_id || ""}" data-subj="${t.subject || ""}" data-stype="${p.site_activity_type || "lesson"}" data-pmode="${p.practice_mode || "mcq"}" data-esub="${p.exam_subtype || ""}"> اجرای مستقیم همین گام در سایت</button>
          </div>
        </div>

        <div class="vk-eng-card">
          <div style="font-weight:700;margin-bottom:4px;color:#ececec;">۵ ابزار بومی سایت متصل به موتور برنامه‌ریزی</div>
          <div class="vk-eng-cap-grid">
            <div class="vk-eng-cap-box"> <strong>فلش‌کارت‌ها:</strong> ${d.flashcardsTotal || 993} کارت (تقویت Recall)</div>
            <div class="vk-eng-cap-box"> <strong>نصّ قانون:</strong> ${d.legalArticlesTotal || 1357} ماده کامل</div>
            <div class="vk-eng-cap-box"> <strong>ایستگاه بین‌درسی:</strong> ${d.checkpointsPassed || 0}/${d.checkpointsTotal || 39} تکمیل</div>
            <div class="vk-eng-cap-box"> <strong>آزمون سال‌های اخیر:</strong> ${(d.pastExams || []).length || 3} دوره رسمی</div>
          </div>
          <div class="vk-eng-btn-row">
            <button type="button" class="vk-eng-btn gold" id="vk-btn-smart-custom"> آزمون انتخابی هوشمند موتور</button>
            <button type="button" class="vk-eng-btn primary" id="vk-btn-past-exam"> آزمون رسمی سال‌های اخیر</button>
            <button type="button" class="vk-eng-btn" data-nav="flashcards"> فلش‌کارت‌ها</button>
            <button type="button" class="vk-eng-btn" data-nav="legal-library"> متن قانون</button>
            <button type="button" class="vk-eng-btn" data-nav="past-exam-trend"> روند آزمون‌ها</button>
          </div>
        </div>

        <div class="vk-eng-card">
          <div style="font-weight:700;margin-bottom:8px;color:#ececec;">پاسخ شفاف به ۵ پرسش کلیدی شما</div>
          <div class="vk-eng-q-item"><span class="vk-eng-q-lbl">۱. الان چه کار کنم؟</span> ${o.what_to_do || t.title || "—"}</div>
          <div class="vk-eng-q-item"><span class="vk-eng-q-lbl">۲. چرا این کار؟</span> ${o.why_this || t.explanation || "—"}</div>
          <div class="vk-eng-q-item"><span class="vk-eng-q-lbl">۳. چقدر زمان می‌برد؟</span> ${o.how_long || (t.estimated_minutes ? t.estimated_minutes + " دقیقه" : "—")}</div>
          <div class="vk-eng-q-item"><span class="vk-eng-q-lbl">۴. چگونه سنجیده می‌شود؟</span> ${o.how_assessed || "پاسخ مستقل بدون راهنما در فواصل زمانی جداگانه"}</div>
          <div class="vk-eng-q-item"><span class="vk-eng-q-lbl">۵. اگر موفق نشدم چه؟</span> ${o.if_not_successful || "تشخیص نوع خطا و بازگشت به تمرین هدایت‌شده بدون جریمه"}</div>
        </div>

        <div class="vk-eng-card">
          <div style="font-weight:700;margin-bottom:6px;">کنترل‌های تعاملی برنامهٔ امروز</div>
          <div style="font-size:11.5px;color:#cc5a3f;">رد کردن، کوتاه کردن یا بازچینی پس از غیبت بدون تلنبار شدن تکالیف:</div>
          <div class="vk-eng-btn-row">
            ${
              P
                ? `<button type="button" class="vk-eng-btn" data-act="skip" data-id="${P.id}"> رد کردن فعالیت فعلی</button>
                   <button type="button" class="vk-eng-btn" data-act="shorten" data-id="${P.id}"> کوتاه کردن به ۱۰ دقیقه</button>`
                : ""
            }
            <button type="button" class="vk-eng-btn primary" data-act="absence_replan"> بازچینی پس از غیبت (بدون تلنبار)</button>
          </div>
        </div>

        <div class="vk-eng-card">
          <div style="font-weight:700;margin-bottom:6px;">برنامهٔ ساعتی امروز در موتور (${E.length} بلاک)</div>
          ${
            E.length
              ? E.slice(0, 7)
                  .map((b) => {
                    const x = b.site_modality || {},
                      C = (x.law_articles || [])
                        .map(
                          (I) =>
                            `<button type="button" class="vk-eng-chip-law" data-open-law="${I.article_id}"> ${I.label}</button>`,
                        )
                        .join("");
                    return `<div style="font-size:11.5px;padding:6px 0;border-bottom:1px solid rgba(204,90,63,0.12);">
                      <div>
                        <span style="color:#e86747;">${b.time_range_label || ""}</span> — <strong>${b.title}</strong>
                        <span style="color:#cc5a3f;">(${b.status})</span>
                      </div>
                      ${x.tool_badge_fa ? `<div style="margin-top:2px;"><span class="vk-eng-badge-gold">${x.tool_badge_fa}</span></div>` : ""}
                      ${C ? `<div>${C}</div>` : ""}
                      ${b.activity_type !== "break" && b.activity_type !== "floating" ? `<div style="margin-top:4px;"><button type="button" class="vk-eng-btn" style="padding:2px 8px;font-size:10.5px;" data-launch-step="1" data-obj="${b.objective_id || ""}" data-subj="${b.subject || ""}" data-stype="${x.site_activity_type || "lesson"}" data-pmode="${x.practice_mode || "mcq"}" data-esub="${x.exam_subtype || ""}">ورود به ابزار در سایت </button></div>` : ""}
                    </div>`;
                  })
                  .join("")
              : '<div style="color:#cc5a3f;">برنامه‌ای برای امروز ثبت نشده است.</div>'
          }
        </div>

        <div class="vk-eng-card" style="border-color:rgba(204,90,63,0.35);">
          <div style="font-weight:700;color:#ff834b;margin-bottom:5px;"> نقشهٔ پوشش مباحث، گراف پیش‌نیاز علّی و متون فقه (مرحلهٔ ۴)</div>
          <div style="font-size:11px;color:#ececec;line-height:1.7;">
            <div> پوشش سرفصل در مسیر شما: <strong>${l.total_in_scope_objectives || 0} مبحث فعال</strong> (${l.direct_question_objectives || 0} دارای سؤال مستقیم · ${l.chapter_pool_linked_objectives || 0} متصل به استخر سنجش فصلی · ${l.rerouted_subtopic_questions || 0} سؤال بازتوزیع‌شده از بانک وارداتی)</div>
            <div> گراف پیش‌نیاز علّی (DAG): <strong>${g.total_edges || 0} رابطهٔ پیش‌نیاز</strong> (${g.intra_subject_edges || 0} درون‌درسی · ${g.cross_subject_edges || 0} میان‌درسی)</div>
            ${(g.sample_edges_fa || []).length ? `<div style="font-size:10.5px;color:#cc5a3f;margin-top:3px;">نمونه زنجیره: ${(g.sample_edges_fa || []).slice(0, 2).join(" | ")}</div>` : ""}
            <div style="margin-top:5px;padding-top:5px;border-top:1px solid rgba(204,90,63,0.14);color:#ff834b;">
               ${S.separation_rule_fa || "تفکیک مسیر متون فقه کانون و مرکز فعال است."}
            </div>
            <div style="font-size:10px;color:#cc5a3f;margin-top:2px;">
               ${S.experimental_disclaimer_fa || ""}
            </div>
          </div>
        </div>

        <div class="vk-eng-btn-row" style="margin-bottom:10px;">
          <a href="/engine-panel" target="_blank" rel="noopener" class="vk-eng-btn primary" style="text-decoration:none;"> باز کردن پنل کامل آزمایشی و حکمرانی قواعد</a>
          <button type="button" class="vk-eng-btn" id="vk-eng-refresh">بروزرسانی</button>
        </div>

        <div style="font-size:10.5px;color:#cc5a3f;border-top:1px solid rgba(204,90,63,0.14);padding-top:8px;">
          ${i.disclaimer || ""}
        </div>
      `;
      _.innerHTML = ue;
      const oe = _.querySelector("#vk-drawer-open-calib");
      (oe && oe.addEventListener("click", Z),
        _.querySelectorAll("[data-drawer-energy]").forEach((b) => {
          b.addEventListener("click", () => {
            X(b.getAttribute("data-drawer-energy"), null);
          });
        }),
        _.querySelectorAll("[data-open-law]").forEach((b) => {
          b.addEventListener("click", () => {
            const x = b.getAttribute("data-open-law");
            if (x)
              try {
                sessionStorage.setItem("vakilo:openArticleId", x);
              } catch {}
            y({ name: "legal-library" });
          });
        }),
        _.querySelectorAll("[data-nav]").forEach((b) => {
          b.addEventListener("click", () => {
            y({ name: b.getAttribute("data-nav") });
          });
        }),
        _.querySelectorAll("[data-launch-step]").forEach((b) => {
          b.addEventListener("click", async () => {
            const x = b.getAttribute("data-obj"),
              C = b.getAttribute("data-subj"),
              I = b.getAttribute("data-stype"),
              W = b.getAttribute("data-pmode"),
              ge = b.getAttribute("data-esub");
            if (I === "exam") {
              ((b.disabled = !0), (b.textContent = "در حال ساخت آزمون..."));
              try {
                await D(ge === "past_exam" ? "past_exam" : "custom");
              } catch {}
              return;
            }
            if (I === "flashcard") {
              const U = w.get(C);
              (U &&
                typeof window.__vakiloSetFlashcardSubject == "function" &&
                window.__vakiloSetFlashcardSubject({
                  id: U.id,
                  title: U.title,
                }),
                y({ name: "flashcards" }));
              return;
            }
            if (I === "review") {
              y({ name: "review" });
              return;
            }
            const se = x && !x.startsWith("fiqh-") && !x.startsWith("civ-");
            if (I === "lesson" && se) {
              y({ name: "lesson", topicId: x });
              return;
            }
            if (W === "blank" || W === "truefalse") {
              y({ name: "practice", mode: W });
              return;
            }
            y(se ? { name: "lesson", topicId: x } : { name: "practice" });
          });
        }));
      const z = _.querySelector("#vk-btn-smart-custom");
      z &&
        z.addEventListener("click", async () => {
          ((z.disabled = !0), (z.textContent = "در حال چیدن سؤالات..."));
          try {
            await D("custom");
          } catch {
            ((z.disabled = !1),
              (z.textContent = " آزمون انتخابی هوشمند موتور"));
          }
        });
      const Q = _.querySelector("#vk-btn-past-exam");
      (Q &&
        Q.addEventListener("click", async () => {
          ((Q.disabled = !0),
            (Q.textContent = "در حال بارگذاری آزمون رسمی..."));
          try {
            await D("past_exam");
          } catch {
            y({ name: "past-exams" });
          }
        }),
        _.querySelectorAll("[data-act]").forEach((b) => {
          b.addEventListener("click", async () => {
            const x = b.getAttribute("data-act"),
              C = b.getAttribute("data-id") || null;
            ((b.disabled = !0), (b.textContent = "در حال اعمال..."));
            try {
              (await fetch("/api/vakilo-engine/widget-action", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: x,
                  engine_activity_id: C,
                  new_duration_min: 10,
                }),
              }),
                await O(),
                N());
            } catch {}
          });
        }));
      const ae = _.querySelector("#vk-eng-refresh");
      ae && ae.addEventListener("click", O);
    } catch (e) {
      _.innerHTML = `<div style="color:#ff834b;">خطا در دریافت وضعیت موتور: ${e.message}</div>`;
    }
  }
  const u = {
    questionStartedAt: Date.now(),
    accumulatedHiddenMs: 0,
    hiddenSince: null,
    activeConfidenceTag: null,
    activeQuestionId: null,
    currentOptionSwitches: 0,
    currentHintUsed: !1,
    byQuestionId: new Map(),
    lastWrongAttempt: null,
    lastExamDiagnostic: null,
  };
  function A(e) {
    return e
      ? (u.byQuestionId.has(e) ||
          u.byQuestionId.set(e, {
            switches: 0,
            lastChoice: null,
            hintUsed: !1,
            confidenceTag: null,
            flagged: !1,
            dwellMs: 0,
          }),
        u.byQuestionId.get(e))
      : null;
  }
  function F() {
    const e = Date.now(),
      i = u.hiddenSince ? e - u.hiddenSince : 0,
      o = e - u.questionStartedAt - u.accumulatedHiddenMs - i;
    return Math.max(1e3, Math.min(6e5, o));
  }
  function K() {
    ((u.questionStartedAt = Date.now()),
      (u.accumulatedHiddenMs = 0),
      (u.hiddenSince = document.hidden ? Date.now() : null),
      (u.activeConfidenceTag = null),
      (u.currentOptionSwitches = 0),
      (u.currentHintUsed = !1),
      (u.lastWrongAttempt = null),
      H());
  }
  (document.addEventListener("visibilitychange", () => {
    document.hidden
      ? (u.hiddenSince = Date.now())
      : u.hiddenSince &&
        ((u.accumulatedHiddenMs += Date.now() - u.hiddenSince),
        (u.hiddenSince = null));
  }),
    (window.__vakiloResetQuestionTimer = function () {
      K();
    }),
    (window.__vakiloFlushExamQuestionTimer = function (e) {
      if (e) {
        const i = A(e);
        i &&
          ((i.dwellMs += F()),
          u.activeConfidenceTag && (i.confidenceTag = u.activeConfidenceTag));
      }
      K();
    }),
    (window.__vakiloTrackExamFlag = function (e, i) {
      u.activeQuestionId = e || u.activeQuestionId;
      const o = A(e);
      o &&
        ((o.flagged = !!i),
        i &&
          !o.confidenceTag &&
          ((o.confidenceTag = "doubt_two"),
          (u.activeConfidenceTag = "doubt_two"),
          H()));
    }),
    (window.__vakiloMarkHintUsed = function (e) {
      u.currentHintUsed = !0;
      const i = A(e);
      i && (i.hintUsed = !0);
    }),
    (window.__vakiloTrackOptionSelect = function (e, i) {
      u.activeQuestionId = e || u.activeQuestionId;
      const o = A(e);
      o &&
        (o.lastChoice !== null &&
          o.lastChoice !== i &&
          ((o.switches += 1), (u.currentOptionSwitches += 1)),
        (o.lastChoice = i),
        u.activeConfidenceTag && (o.confidenceTag = u.activeConfidenceTag),
        (o.dwellMs = Math.max(o.dwellMs, F())));
    }),
    document.addEventListener(
      "click",
      (e) => {
        const i =
          e.target && e.target.closest ? e.target.closest("button") : null;
        if (!i) return;
        const o = (i.textContent || "").trim();
        (o.includes("نمایش راهنمایی") || o.includes("راهنمایی")) &&
          (u.currentHintUsed = !0);
      },
      !0,
    ));
  const v = {
    startedAt: Date.now(),
    hiddenAccMs: 0,
    hiddenSince: null,
    maxScrollPct: 25,
    ambiguityCount: 0,
    activeTopicId: null,
    activeArticleId: null,
    activeKind: "lesson",
  };
  function V(e, i) {
    ((v.startedAt = Date.now()),
      (v.hiddenAccMs = 0),
      (v.hiddenSince = document.hidden ? Date.now() : null),
      (v.maxScrollPct = 25),
      (v.ambiguityCount = 0),
      (v.activeKind = e || "lesson"),
      e === "law_article"
        ? (v.activeArticleId = i || null)
        : i && (v.activeTopicId = i));
  }
  function B() {
    const e = Date.now(),
      i = v.hiddenSince ? e - v.hiddenSince : 0,
      o = Math.max(1e3, e - v.startedAt - v.hiddenAccMs - i);
    return Math.min(7200, Math.round(o / 1e3));
  }
  if (
    (document.addEventListener("visibilitychange", () => {
      document.hidden
        ? (v.hiddenSince = Date.now())
        : v.hiddenSince &&
          ((v.hiddenAccMs += Date.now() - v.hiddenSince),
          (v.hiddenSince = null));
    }),
    window.addEventListener(
      "scroll",
      () => {
        const e = document.documentElement,
          i = Math.max(1, e.scrollHeight - window.innerHeight),
          o = Math.min(
            100,
            Math.max(15, Math.round((window.scrollY / i) * 100) + 15),
          );
        o > v.maxScrollPct && (v.maxScrollPct = o);
      },
      { passive: !0 },
    ),
    !window.__vakiloStage2FetchWrapped)
  ) {
    window.__vakiloStage2FetchWrapped = !0;
    const e = window.fetch.bind(window);
    window.fetch = async function (i, o) {
      const t = typeof i == "string" ? i : (i && i.url) || "",
        p = ((o && o.method) || "GET").toUpperCase();
      if (p === "GET" && t.includes("/api/lessons") && t.includes("topicId="))
        try {
          const r = new URL(t, window.location.origin).searchParams.get(
            "topicId",
          );
          r && r !== v.activeTopicId && V("lesson", r);
        } catch {}
      else if (
        p === "GET" &&
        (t.includes("/api/legal") || t.includes("/api/legal-library"))
      )
        try {
          const n = new URL(t, window.location.origin),
            r =
              n.searchParams.get("id") ||
              n.searchParams.get("lawSlug") ||
              "legal-library";
          (v.activeKind !== "law_article" || r !== v.activeArticleId) &&
            V("law_article", r);
        } catch {}
      if (
        p === "POST" &&
        o &&
        typeof o.body == "string" &&
        (t.includes("/api/practice/attempt") ||
          t.includes("/api/quiz/submit") ||
          t.includes("/api/exam/submit") ||
          t.includes("/api/review/submit") ||
          t.includes("/api/lessons/mark-read") ||
          t.includes("/api/vakilo-bookmarks/legal"))
      )
        try {
          const n = JSON.parse(o.body),
            r = F();
          if (t.includes("/api/practice/attempt"))
            ((n.timeSpentMs = r),
              u.currentHintUsed && (n.usedHint = !0),
              typeof n.optionSwitchCount != "number" &&
                (n.optionSwitchCount = u.currentOptionSwitches),
              !n.confidenceTag &&
                u.activeConfidenceTag &&
                (n.confidenceTag = u.activeConfidenceTag));
          else if (t.includes("/api/quiz/submit") && Array.isArray(n.answers)) {
            if (u.activeQuestionId) {
              const c = A(u.activeQuestionId);
              c &&
                ((c.dwellMs = Math.max(c.dwellMs, r)),
                u.activeConfidenceTag &&
                  (c.confidenceTag = u.activeConfidenceTag));
            }
            n.answers = n.answers.map((c) => {
              const a = u.byQuestionId.get(c.questionId);
              return {
                ...c,
                usedHint: !!(c.usedHint || (a && a.hintUsed)),
                optionSwitchCount:
                  typeof c.optionSwitchCount == "number"
                    ? c.optionSwitchCount
                    : a
                      ? a.switches
                      : 0,
                confidenceTag:
                  c.confidenceTag || (a && a.confidenceTag) || null,
                dwellMs:
                  typeof c.dwellMs == "number" && c.dwellMs > 0
                    ? c.dwellMs
                    : a && a.dwellMs > 0
                      ? a.dwellMs
                      : (c.timeSpentSec || 18) * 1e3,
              };
            });
          } else if (
            t.includes("/api/exam/submit") &&
            Array.isArray(n.answers)
          ) {
            if (u.activeQuestionId) {
              const c = A(u.activeQuestionId);
              c &&
                ((c.dwellMs += r),
                u.activeConfidenceTag &&
                  (c.confidenceTag = u.activeConfidenceTag));
            }
            n.answers = n.answers.map((c) => {
              const a = u.byQuestionId.get(c.questionId),
                s =
                  typeof c.timeSpentMs == "number" && c.timeSpentMs > 0
                    ? c.timeSpentMs
                    : a && a.dwellMs > 0
                      ? a.dwellMs
                      : 22e3;
              return {
                ...c,
                timeSpentMs: s,
                dwellMs: s,
                optionSwitchCount:
                  typeof c.optionSwitchCount == "number"
                    ? c.optionSwitchCount
                    : a
                      ? a.switches
                      : 0,
                confidenceTag:
                  c.confidenceTag || (a && a.confidenceTag) || null,
                flagged: !!(c.flagged || (a && a.flagged)),
                usedHint: !!(c.usedHint || (a && a.hintUsed)),
              };
            });
          } else
            t.includes("/api/review/submit")
              ? (typeof n.timeSpentMs != "number" && (n.timeSpentMs = r),
                !n.confidenceTag &&
                  u.activeConfidenceTag &&
                  (n.confidenceTag = u.activeConfidenceTag))
              : (t.includes("/api/lessons/mark-read") ||
                  t.includes("/api/vakilo-bookmarks/legal")) &&
                (typeof n.activeDwellSec != "number" &&
                  (n.activeDwellSec = B()),
                typeof n.scrollDepthPct != "number" &&
                  (n.scrollDepthPct = v.maxScrollPct),
                typeof n.ambiguityCount != "number" &&
                  (n.ambiguityCount = v.ambiguityCount));
          o = { ...o, body: JSON.stringify(n) };
        } catch {}
      const d = await e(i, o);
      if (p === "POST" && t.includes("/api/practice/attempt"))
        try {
          const n = await d.clone().json(),
            r = n && n.engineEvaluation;
          if (n && n.isCorrect === !1) {
            let c = null;
            try {
              c = JSON.parse(o.body).questionId || null;
            } catch {}
            ((u.lastWrongAttempt = {
              attemptId: r ? r.attemptId : null,
              questionId: c,
              negativeMarkRisk: r ? r.negativeMarkRisk : null,
              telemetryFeedbackFa: r ? r.telemetryFeedbackFa : null,
              distractorTrap: r ? r.distractorTrap : null,
            }),
              setTimeout(ne, 60));
          } else u.lastWrongAttempt = null;
        } catch {}
      else if (
        p === "POST" &&
        (t.includes("/api/exam/submit") || t.includes("/api/quiz/submit"))
      )
        try {
          const n = await d.clone().json(),
            r =
              (n && n.engineExamDiagnostic) ||
              (n && n.engineQuizDiagnostic) ||
              null;
          r &&
            ((u.diagSeq = (u.diagSeq || 0) + 1),
            (u.lastExamDiagnostic = { ...r, __seq: u.diagSeq }),
            setTimeout(ie, 120));
        } catch {}
      return (
        p === "POST" &&
          (t.includes("/api/lesson/") ||
            t.includes("/api/lessons/mark-read") ||
            t.includes("/api/flashcards/review") ||
            t.includes("/api/quiz/submit") ||
            t.includes("/api/practice/attempt") ||
            t.includes("/api/exam/submit") ||
            t.includes("/api/review/submit") ||
            t.includes("/api/vakilo-engine/study-profile") ||
            t.includes("/api/vakilo-engine/daily-checkin") ||
            t.includes("/api/vakilo-engine/widget-action") ||
            t.includes("/api/study-planner/")) &&
          typeof window.__vakiloInvalidateGuidedAssistant == "function" &&
          setTimeout(() => window.__vakiloInvalidateGuidedAssistant(), 120),
        d
      );
    };
  }
  function H() {
    const e = document.getElementById("vk-q-telemetry-bar");
    if (!e) return;
    const i = e.querySelector('[data-vk-conf="certain"]'),
      o = e.querySelector('[data-vk-conf="doubt_two"]');
    (i &&
      i.classList.toggle("active-certain", u.activeConfidenceTag === "certain"),
      o &&
        o.classList.toggle(
          "active-doubt",
          u.activeConfidenceTag === "doubt_two",
        ));
  }
  let te = "";
  function de() {
    const e = document.getElementById("vk-q-telemetry-bar");
    if (document.getElementById("vk-study-engagement-bar")) {
      e && e.remove();
      return;
    }
    const i = Array.from(document.querySelectorAll("button"));
    if (
      Array.from(document.querySelectorAll("span, p, div")).some(
        (a) => (a.textContent || "").trim() === "کسر نمره منفی:",
      )
    ) {
      e && e.remove();
      return;
    }
    if (!(
      i.some((a) => {
        const s = (a.textContent || "").trim();
        return (
          s === "علامت‌گذاری" ||
          s === "علامت‌گذاری شده" ||
          s === "پاک کردن انتخاب" ||
          s.includes("نمایش راهنمایی") ||
          s.includes("ثبت آزمون") ||
          s.includes("پایان آزمون")
        );
      }) ||
      Array.from(document.querySelectorAll("span, div")).some((a) => {
        const s = (a.textContent || "").trim();
        return (
          /^سوال\s+[۰-۹0-9]+$/.test(s) ||
          /^[۰-۹0-9]+\s+از\s+[۰-۹0-9]+$/.test(s) ||
          s.startsWith("نقشه سوالات —")
        );
      })
    )) {
      e && e.remove();
      return;
    }
    const d = Array.from(
      document.querySelectorAll("p.leading-8, p.leading-9"),
    ).find((a) =>
      a.closest("#vk-eng-drawer") || a.closest("#vk-profile-backdrop")
        ? !1
        : (a.textContent || "").trim().length >= 16,
    );
    if (!d || !d.parentElement) {
      e && e.remove();
      return;
    }
    const n = (d.textContent || "").trim();
    if (n && n !== te) { te = n; K(); }
    if (e) e.remove();
  }

  function ne() {
    const i = Array.from(document.querySelectorAll("span, div, p")).find(
        (c) => (c.textContent || "").trim() === "پاسخ نادرست",
      ),
      o = document.getElementById("vk-error-reason-box");
    if (!i) {
      o && o.remove();
      return;
    }
    const t = u.lastWrongAttempt || {},
      p = String(t.attemptId || t.questionId || "latest");
    if (o) {
      if (o.getAttribute("data-attempt-key") === p) return;
      o.remove();
    }
    const d = i.closest("div.rounded-2xl") || i.parentElement?.parentElement;
    if (!d) return;
    const n = t.distractorTrap || null,
      r = document.createElement("div");
    ((r.id = "vk-error-reason-box"),
      r.setAttribute("data-attempt-key", p),
      (r.innerHTML = `
      ${
        n && n.label_fa
          ? `<div style="background:rgba(232,103,71,0.09);border:1px solid rgba(255,131,75,0.3);border-radius:12px;padding:10px 12px;margin-bottom:9px;font-size:12px;color:var(--foreground,#ececec);line-height:1.8;">
                <strong>تشخیص خودکار دام گزینهٔ انتخابی (${n.label_fa}):</strong> ${n.coaching_fa || ""}
             </div>`
          : ""
      }
      ${t.telemetryFeedbackFa ? `<div style="color:#ff834b;font-size:11.5px;margin-bottom:7px;font-weight:600;"> ${t.telemetryFeedbackFa}</div>` : ""}
      <div style="color:#ff834b;font-weight:800;margin-bottom:8px;"> علت خطا را انتخاب کنید:</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        <button type="button" class="vk-err-chip" data-vk-err="forgot_statute"> ماده/تبصره یادم رفت</button>
        <button type="button" class="vk-err-chip" data-vk-err="doubt_between_two"> بین ۲ گزینه شک کردم</button>
        <button type="button" class="vk-err-chip" data-vk-err="misread_stem"> صورت سؤال را بی‌دقت خواندم</button>
        <button type="button" class="vk-err-chip" data-vk-err="unseen_topic"> این درس را نخوانده بودم</button>
      </div>
      <div id="vk-err-feedback" style="margin-top:7px;font-size:11.5px;color:#ff834b;display:none;"></div>
    `),
      d.appendChild(r),
      r.querySelectorAll("[data-vk-err]").forEach((c) => {
        c.addEventListener("click", async () => {
          const a = c.getAttribute("data-vk-err");
          (r
            .querySelectorAll("[data-vk-err]")
            .forEach((f) => f.classList.remove("selected")),
            c.classList.add("selected"));
          const s = r.querySelector("#vk-err-feedback");
          s &&
            ((s.style.display = "block"),
            (s.textContent = "در حال ثبت تشخیص و بازتنظیم برنامه..."));
          try {
            const l = await (
              await fetch("/api/vakilo-engine/error-reason", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  attemptId: t.attemptId || null,
                  questionId: t.questionId || null,
                  errorReason: a,
                }),
              })
            ).json();
            s &&
              (s.textContent = ` ${l.remedialMessageFa || "اقدام ترمیمی متناظر در اولویت امروز ثبت شد."}`);
          } catch {
            s && (s.textContent = "خطا در ارتباط با موتور؛ دوباره تلاش کنید.");
          }
        });
      }));
  }
  function ie() {
    const e = u.lastExamDiagnostic,
      i = document.getElementById("vk-exam-diagnostic-card"),
      o = Array.from(document.querySelectorAll("span")).find(
        (s) => (s.textContent || "").trim() === "کسر نمره منفی:",
      ),
      t = Array.from(document.querySelectorAll("button")).find(
        (s) =>
          (s.textContent || "").trim() === "تحلیل" &&
          (s.parentElement?.className || "").includes("grid-cols-3"),
      ),
      p = !!t;
    if (!o && !p) {
      i && i.remove();
      return;
    }
    if (!e) return;
    if (i) {
      if (i.getAttribute("data-diag-seq") === String(e.__seq || 1)) return;
      i.remove();
    }
    let d = null;
    if (
      (o
        ? (d = o.closest("div.glass-card") || o.parentElement?.parentElement)
        : p && t && (d = t.parentElement),
      !d || !d.parentElement)
    )
      return;
    const n = e.negative_mark_summary || {},
      r = Array.isArray(e.distractor_traps_hit)
        ? e.distractor_traps_hit.slice(0, 4)
        : [],
      c = Array.isArray(e.updated_objectives)
        ? e.updated_objectives.slice(0, 5)
        : [],
      a = document.createElement("div");
    ((a.id = "vk-exam-diagnostic-card"),
      a.setAttribute("data-diag-seq", String(e.__seq || 1)),
      (a.style.cssText =
        "direction:rtl;background:linear-gradient(135deg,rgba(20,12,7,0.95),rgba(27,17,13,0.92));border:1px solid rgba(248,107,56,0.38);border-radius:16px;padding:13px 15px;margin:12px 0;color:#F0E6E2;font-size:12px;line-height:1.7;box-shadow:0 10px 28px rgba(0,0,0,0.35);"),
      (a.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <strong style="color:#e86747;font-size:13px;"> تحلیل صادقانهٔ موتور هوشمند و نمره منفی (۱ به ۳)</strong>
        <span style="font-size:10.5px;background:rgba(232,103,71,0.16);color:#ff834b;padding:2px 8px;border-radius:999px;">تسلط تک‌جلسه‌ای ممنوع</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:8px;text-align:center;">
        <div style="background:rgba(20,20,22,0.7);border:1px solid rgba(204,90,63,0.2);border-radius:10px;padding:6px;">
          <div style="color:#cc5a3f;font-size:10.5px;">درصد خام</div>
          <div style="color:#e86747;font-weight:800;font-size:13.5px;">${n.raw_score_pct ?? 0}٪</div>
        </div>
        <div style="background:rgba(20,20,22,0.7);border:1px solid rgba(204,90,63,0.2);border-radius:10px;padding:6px;">
          <div style="color:#cc5a3f;font-size:10.5px;">خالص با نمره منفی</div>
          <div style="color:#ff834b;font-weight:800;font-size:13.5px;">${n.net_score_with_negative_pct ?? 0}٪</div>
        </div>
        <div style="background:rgba(20,20,22,0.7);border:1px solid rgba(232,103,71,0.28);border-radius:10px;padding:6px;">
          <div style="color:#cc5a3f;font-size:10.5px;">افت ناشی از غلط</div>
          <div style="color:#ff834b;font-weight:800;font-size:13.5px;">-${n.percentage_points_lost ?? 0}٪</div>
        </div>
      </div>
      ${n.coaching_fa ? `<div style="color:#ff834b;font-size:11.5px;margin-bottom:8px;"> ${n.coaching_fa}</div>` : ""}
      ${
        r.length > 0
          ? `<div style="margin-bottom:8px;">
               <div style="color:#ff834b;font-weight:700;font-size:11.5px;margin-bottom:4px;"> دام‌های طراح در پاسخ‌های نادرست این نوبت:</div>
               ${r.map((s) => `<div style="background:rgba(232,103,71,0.12);border:1px solid rgba(232,103,71,0.28);border-radius:8px;padding:4px 8px;margin-bottom:4px;font-size:11px;color:#ff834b;">• <strong>${s.label_fa}:</strong> ${s.coaching_fa || ""}</div>`).join("")}
             </div>`
          : ""
      }
      ${
        c.length > 0
          ? `<div>
               <div style="color:#ff834b;font-weight:700;font-size:11.5px;margin-bottom:4px;"> وضعیت صادقانهٔ مباحث (تثبیت واقعی نیازمند مرور مستقل در روزهای بعد):</div>
               <div style="display:flex;flex-wrap:wrap;gap:5px;">
                 ${c.map((s) => `<span style="background:rgba(26,26,29,0.9);border:1px solid rgba(204,90,63,0.25);border-radius:999px;padding:2px 9px;font-size:10.5px;color:#ececec;">${(s.title || s.objective_id).slice(0, 26)}: <strong>${s.state_fa}</strong> (${s.honest_mastery_pct}٪)</span>`).join("")}
               </div>
             </div>`
          : ""
      }
    `),
      o
        ? d.insertAdjacentElement("afterend", a)
        : d.insertAdjacentElement("beforebegin", a));
  }
  function ce() {
    const e = Array.from(document.querySelectorAll("button")),
      i = e.find((s) => {
        const f = (s.textContent || "").trim();
        return (
          f === "حالت تمرکز" ||
          f === "ذخیرهٔ درس" ||
          f.includes("مطالعه شد") ||
          f.includes("تکمیل درس") ||
          f.includes("شروع تست این مبحث")
        );
      }),
      o =
        Array.from(document.querySelectorAll("h1, h2, h3, p, div")).find(
          (s) => {
            const f = (s.textContent || "").trim();
            return f === "مواد قانونی با جستجوی زنده" || f === "کتابخانه حقوقی";
          },
        ) ||
        e.find((s) =>
          (s.textContent || "").trim().startsWith("نمایش مواد بیشتر"),
        ),
      t = !!i,
      p = !t && !!o,
      d = document.getElementById("vk-study-engagement-bar");
    if (!t && !p) {
      d && d.remove();
      return;
    }
    if (
      (p && v.activeKind !== "law_article"
        ? V("law_article", v.activeArticleId || "legal-library")
        : t && v.activeKind !== "lesson" && (v.activeKind = "lesson"),
      d)
    )
      return;
    const n = document.querySelector("article, .prose, [data-lesson-content]");
    let r = null;
    if (
      (t && i
        ? (r = i.closest("div.flex")?.parentElement || i.parentElement)
        : p && o
          ? (r = o.parentElement)
          : (r = n),
      !r || !r.parentElement)
    )
      return;
    const c = document.createElement("div");
    ((c.id = "vk-study-engagement-bar"),
      (c.innerHTML = `
      <div style="color:#ff834b;font-weight:700;" id="vk-study-live-stat"> مطالعهٔ فعال: ۱ ثانیه · عمق پیمایش: ۲۵٪</div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
      </div>
    `),
      r.insertAdjacentElement("beforebegin", c));
  }
  const m = {
    version: 1,
    homeData: null,
    homeRenderedVer: 0,
    homeFetching: !1,
    ctxKey: "",
    ctxData: null,
    ctxFetchingKey: "",
    isAdvancing: !1,
  };
  window.__vakiloInvalidateGuidedAssistant = function () {
    ((m.version += 1),
      (m.homeData = null),
      (m.ctxData = null),
      (m.ctxKey = ""),
      setTimeout(() => {
        T();
      }, 60));
  };
  function le() {
    try {
      if (window.__vakiloQuizStore && window.__vakiloQuizStore.getState) {
        const e = window.__vakiloQuizStore.getState();
        e && typeof e.reset == "function" && e.reset();
      }
    } catch {}
    try {
      window.__vakiloPracticeStore &&
        typeof window.__vakiloPracticeStore.reset == "function" &&
        window.__vakiloPracticeStore.reset();
    } catch {}
    try {
      if (window.__vakiloExamStore && window.__vakiloExamStore.getState) {
        const e = window.__vakiloExamStore.getState();
        e && typeof e.reset == "function" && e.reset();
      }
    } catch {}
  }
  async function G(e, i, o) {
    if (!(!e || m.isAdvancing)) {
      m.isAdvancing = !0;
      try {
        if (o && o.section === "lesson" && o.topicId)
          try {
            await fetch(`/api/lesson/${encodeURIComponent(o.topicId)}`, {
              method: "POST",
            });
          } catch {}
        if (i) {
          const d =
            o && o.section === "lesson"
              ? "lesson"
              : o && o.section === "flashcards"
                ? "flashcard"
                : o && o.section === "legal-library"
                  ? "law_article"
                  : null;
          try {
            await fetch("/api/vakilo-engine/guided-assistant/advance", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                stepId: i,
                phaseCode: d,
                topicId:
                  (o && o.topicId) || e.siteTopicId || e.objective_id || null,
                subjectSlug:
                  (o && o.subjectSlug) ||
                  (e.siteSubject && e.siteSubject.slug) ||
                  e.subject ||
                  null,
                durationSec: Math.max(30, B()),
                currentSection: (o && o.section) || "dashboard",
              }),
            });
          } catch {}
        }
        le();
        const t = e.action || {},
          p = t.kind || "open_dashboard";
        if (p === "open_lesson" && t.topicId)
          (y({ name: "lesson", topicId: t.topicId }),
            window.scrollTo({ top: 0, behavior: "smooth" }));
        else if (p === "open_flashcards") {
          if (
            window.__vakiloFlashcardStore &&
            window.__vakiloFlashcardStore.getState
          ) {
            const d = window.__vakiloFlashcardStore.getState();
            (e.siteSubject && !e.siteSubject.isVirtual
              ? d.setSubjectFilter({
                  id: e.siteSubject.id,
                  title: e.siteSubject.title,
                  slug: e.siteSubject.slug,
                })
              : d.setSubjectFilter(null),
              typeof d.setInitialTab == "function" &&
                d.setInitialTab("review"));
          }
          (y({ name: "flashcards" }),
            window.scrollTo({ top: 0, behavior: "smooth" }));
        } else if (p === "start_topic_quiz") {
          let d = null;
          if (t.topicId)
            try {
              const n = await fetch("/api/quiz/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  topicId: t.topicId,
                  mode: "topic",
                  questionCount: 5,
                }),
              });
              n.ok && (d = await n.json());
            } catch {}
          if (!d && t.subjectId)
            try {
              const n = await fetch("/api/quiz/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  subjectId: t.subjectId,
                  mode: "subject",
                  questionCount: 5,
                }),
              });
              n.ok && (d = await n.json());
            } catch {}
          d &&
          Array.isArray(d.questions) &&
          d.questions.length > 0 &&
          window.__vakiloQuizStore &&
          window.__vakiloQuizStore.getState
            ? (window.__vakiloQuizStore
                .getState()
                .startQuiz({
                  attemptId: d.attemptId,
                  questions: d.questions,
                  mode: d.mode || "topic",
                  title: `آزمون مستقل: ${t.topicTitle || t.subjectTitle || "مبحث"}`,
                }),
              y({ name: "dashboard" }),
              window.scrollTo({ top: 0, behavior: "smooth" }))
            : t.subjectSlug
              ? y({ name: "subject", slug: t.subjectSlug })
              : y({ name: "practice", mode: "random" });
        } else if (p === "open_practice") {
          let d = !1;
          if (
            window.__vakiloPracticeStore &&
            typeof window.__vakiloPracticeStore.startSession == "function"
          )
            try {
              const n = await fetch("/api/practice/search?limit=10", {
                cache: "no-store",
              });
              if (n.ok) {
                const r = await n.json(),
                  c = Array.isArray(r.questions) ? r.questions.slice(0, 8) : [];
                c.length > 0 &&
                  (window.__vakiloPracticeStore.startSession(
                    c,
                    "subject",
                    `تمرین هدفمند: ${t.topicTitle || t.subjectTitle || "منتخب موتور"}`,
                  ),
                  y({ name: "dashboard" }),
                  (d = !0));
              }
            } catch {}
          d || y({ name: "practice", mode: "random" });
        } else
          p === "open_review"
            ? (y({ name: "review" }),
              window.scrollTo({ top: 0, behavior: "smooth" }))
            : p === "open_exam_config"
              ? await D("smart")
              : p === "open_subject" && t.subjectSlug
                ? (y({ name: "subject", slug: t.subjectSlug }),
                  window.scrollTo({ top: 0, behavior: "smooth" }))
                : (y({ name: "dashboard" }),
                  window.scrollTo({ top: 0, behavior: "smooth" }));
        window.__vakiloInvalidateGuidedAssistant();
      } finally {
        m.isAdvancing = !1;
      }
    }
  }
  function R(e) {
    return e === "lesson"
      ? ""
      : e === "flashcard"
        ? ""
        : e === "quiz"
          ? ""
          : e === "practice"
            ? ""
            : e === "review"
              ? ""
              : e === "exam"
                ? ""
                : "";
  }
  function pe() {
    const e =
        typeof window.__vakiloGetView == "function"
          ? window.__vakiloGetView()
          : { name: "dashboard" },
      i =
        window.__vakiloFlashcardStore && window.__vakiloFlashcardStore.getState
          ? window.__vakiloFlashcardStore.getState()
          : null,
      o =
        window.__vakiloQuizStore && window.__vakiloQuizStore.getState
          ? window.__vakiloQuizStore.getState()
          : null,
      t =
        window.__vakiloPracticeStore && window.__vakiloPracticeStore.getState
          ? window.__vakiloPracticeStore.getState()
          : null,
      p =
        window.__vakiloExamStore && window.__vakiloExamStore.getState
          ? window.__vakiloExamStore.getState()
          : null,
      d = Array.from(document.querySelectorAll("div.fixed.inset-0")),
      n = d.find((a) => a.querySelector(".lesson-content"));
    if (n) {
      const a =
        n.querySelector(".lesson-content")?.parentElement ||
        n.firstElementChild;
      if (a)
        return {
          section: "lesson",
          topicId: e.topicId || v.activeTopicId || "",
          subjectSlug: "",
          anchorEl: a,
          position: "beforeend",
        };
    }
    const r = Array.from(document.querySelectorAll("h1")).find(
      (a) => (a.textContent || "").trim() === "مرور تمام شد!",
    );
    if (r) {
      const a = Array.from(
          r.parentElement?.parentElement?.querySelectorAll("button") || [],
        ).find((f) => (f.textContent || "").includes("بازگشت به فلش‌کارت")),
        s = a || r.parentElement?.parentElement;
      if (s)
        return {
          section: "flashcards",
          topicId: "",
          subjectSlug: (i && i.subjectFilter && i.subjectFilter.slug) || "",
          anchorEl: s,
          position: a ? "beforebegin" : "beforeend",
        };
    }
    if (t && t.sessionResult && !t.isActive) {
      const a = Array.from(document.querySelectorAll("button")).find(
        (s) => (s.textContent || "").trim() === "تمرین دوباره",
      );
      if (a && a.parentElement)
        return {
          section: "practice-result",
          topicId: "",
          subjectSlug: "",
          anchorEl: a.parentElement,
          position: "beforebegin",
        };
    }
    if (p && p.result && !p.isActive) {
      const a = Array.from(document.querySelectorAll("button")).find(
        (s) => (s.textContent || "").trim() === "مرور سوال‌به‌سوال",
      );
      if (a && a.parentElement)
        return {
          section: "exam-result",
          topicId: "",
          subjectSlug: "",
          anchorEl: a.parentElement,
          position: "beforebegin",
        };
    }
    if (
      (o && o.attemptId) ||
      (t && t.isActive) ||
      (p && p.isActive) ||
      d.some((a) => (a.className || "").includes("z-[100]"))
    )
      return null;
    const c = document.querySelector("main");
    if (!c) return null;
    if (e.name === "lesson") {
      const a = c.querySelector(".lesson-content");
      if (!a) return null;
      const s =
        c.firstElementChild?.firstElementChild ||
        a.parentElement?.parentElement;
      return s
        ? {
            section: "lesson",
            topicId: e.topicId || v.activeTopicId || "",
            subjectSlug: "",
            anchorEl: s,
            position: "beforeend",
          }
        : null;
    }
    if (e.name === "flashcards") {
      const a = Array.from(c.querySelectorAll("h1")).find(
        (f) => (f.textContent || "").trim() === "فلش‌کارت",
      );
      if (!a) return null;
      const s =
        c.firstElementChild?.firstElementChild || a.closest("div.space-y-4");
      return s
        ? {
            section: "flashcards",
            topicId: "",
            subjectSlug: (i && i.subjectFilter && i.subjectFilter.slug) || "",
            anchorEl: s,
            position: "beforeend",
          }
        : null;
    }
    if (e.name === "quiz-result") {
      const a = Array.from(c.querySelectorAll("button")).find((f) =>
          (f.textContent || "").includes("بازگشت به داشبورد"),
        ),
        s = (a && a.parentElement) || c.firstElementChild?.firstElementChild;
      return s
        ? {
            section: "quiz-result",
            topicId: "",
            subjectSlug: "",
            anchorEl: s,
            position: a && a.parentElement ? "beforebegin" : "beforeend",
          }
        : null;
    }
    if (
      e.name === "review" ||
      e.name === "legal-library" ||
      e.name === "subject" ||
      e.name === "practice" ||
      e.name === "study-plan"
    ) {
      const a = c.firstElementChild?.firstElementChild;
      return a
        ? {
            section: e.name,
            topicId: "",
            subjectSlug: e.slug || "",
            anchorEl: a,
            position: "beforeend",
          }
        : null;
    }
    return null;
  }
  function T() {
    const e = pe(),
      i = document.getElementById("vk-section-study-suggestion");
    if (!e || e.section === "dashboard" || !e.anchorEl) {
      i && i.remove();
      return;
    }
    const o = `${e.section}|${e.topicId || ""}|${e.subjectSlug || ""}|v${m.version}`;
    if (m.ctxKey !== o) {
      if (m.ctxFetchingKey === o) return;
      m.ctxFetchingKey = o;
      const s = new URLSearchParams({
        section: e.section,
        topicId: e.topicId || "",
        subjectSlug: e.subjectSlug || "",
      });
      fetch(`/api/vakilo-engine/guided-assistant?${s.toString()}`, {
        cache: "no-store",
      })
        .then((f) => (f.ok ? f.json() : null))
        .then((f) => {
          f && ((m.ctxKey = o), (m.ctxData = f), T());
        })
        .catch(() => {})
        .finally(() => {
          m.ctxFetchingKey === o && (m.ctxFetchingKey = "");
        });
      return;
    }
    const t = m.ctxData;
    if (
      !t ||
      !t.contextual_suggestion ||
      (i && i.getAttribute("data-ctx-key") === o && document.body.contains(i))
    )
      return;
    i && i.remove();
    const p = t.contextual_suggestion,
      d = p.next_step || null,
      n = Array.isArray(p.following_steps) ? p.following_steps : [],
      r = document.createElement("div");
    ((r.id = "vk-section-study-suggestion"),
      r.setAttribute("data-testid", "vk-study-suggestion-box"),
      r.setAttribute("data-ctx-key", o),
      r.setAttribute("data-section", e.section));
    ((r.innerHTML = `
      <div class="vk-suggestion-content">
        <span class="vk-suggestion-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v2M5.6 5.6 7 7M3 12h2m14 0h2M17 7l1.4-1.4"/><path d="M8 14a5 5 0 1 1 8 0c-.8.6-1.2 1.4-1.2 2.3H9.2c0-.9-.4-1.7-1.2-2.3ZM9.5 19h5M10.5 21h3"/></svg></span>
        <div class="vk-suggestion-copy"><strong>پیشنهاد موتور</strong><p>${d && d.title_fa ? d.title_fa : "گام بعدی مطالعه"}${d && d.duration_min ? ` · ${d.duration_min} دقیقه` : ""}</p></div>
        <button type="button" class="vk-study-suggestion-cta" id="vk-study-suggestion-btn" data-testid="vk-study-suggestion-btn">شروع گام بعدی <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button>
      </div>
    `),
      e.anchorEl.insertAdjacentElement(e.position, r));
    const a = r.querySelector("#vk-study-suggestion-btn");
    a &&
      a.addEventListener("click", () => {
        ((a.disabled = !0),
          (a.innerHTML =
            "در حال انتقال..."),
          G(
            d || { action: { kind: "open_dashboard" } },
            p.step_to_complete_on_click || null,
            e,
          ));
      });
  }
  (setInterval(() => {
    const e = document.getElementById("vk-q-live-dwell");
    if (e) {
      const o = Math.max(1, Math.round(F() / 1e3));
      e.textContent = ` مکث این سؤال: ${o} ثانیه`;
    }
    const i = document.getElementById("vk-study-live-stat");
    if (i) {
      const o = B();
      i.textContent = ` مطالعهٔ فعال: ${o} ثانیه · عمق پیمایش: ${v.maxScrollPct}٪`;
    }
    (de(), ne(), ie(), ce(), T());
  }, 1e3),
    M.addEventListener("click", () => {
      (h.classList.add("open"), O());
    }),
    h.querySelector("#vk-eng-close").addEventListener("click", () => {
      h.classList.remove("open");
    }));
})();

/* Hide pictographic emoji only in rendered presentation. Text-entry values,
   program examples and stored content are left untouched. Text nodes are
   updated in place so React retains ownership of its DOM structure. */
(function(){
  if(window.__vkEmojiPresentationFilter)return;window.__vkEmojiPresentationFilter=true;
  var base='(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)(?:\\uFE0F|\\p{Emoji_Modifier})?';
  var pictographs;
  try{pictographs=new RegExp('(?:\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3|'+base+'(?:\\u200D'+base+')*)','gu');}catch(_){return}
  function strip(text){pictographs.lastIndex=0;return pictographs.test(text)?(pictographs.lastIndex=0,text.replace(pictographs,'')):text}
  function clean(node){
    if(!node || node.nodeType!==3 || !node.parentElement)return;
    var parent=node.parentElement;
    if(parent.closest('script,style,textarea,input,select,option,code,pre,[contenteditable]:not([contenteditable="false"]),svg,math'))return;
    var text=node.nodeValue,result=strip(text);if(result!==text)node.nodeValue=result;
  }
  var attrs=['title','aria-label','alt','placeholder'];
  function cleanAttrs(el){
    if(!el || el.nodeType!==1 || el.closest('[contenteditable]:not([contenteditable="false"])'))return;
    for(var i=0;i<attrs.length;i++){var name=attrs[i],value=el.getAttribute(name);if(value){var safe=strip(value);if(safe!==value)el.setAttribute(name,safe)}}
  }
  function walk(root){
    if(root.nodeType===3){clean(root);return}
    if(root.nodeType!==1 && root.nodeType!==9 && root.nodeType!==11)return;
    if(root.nodeType===1 && (root.matches('script,style,textarea,input,select,option,code,pre,svg,math')||root.closest('[contenteditable]:not([contenteditable="false"])'))){cleanAttrs(root);return}
    cleanAttrs(root);
    var walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),node;while((node=walker.nextNode()))clean(node);
    if(root.querySelectorAll)root.querySelectorAll('[title],[aria-label],[alt],[placeholder]').forEach(cleanAttrs);
  }
  function start(){
    walk(document.body);
    new MutationObserver(function(records){for(var i=0;i<records.length;i++){var r=records[i];if(r.type==='characterData')clean(r.target);else if(r.type==='attributes')cleanAttrs(r.target);else for(var j=0;j<r.addedNodes.length;j++)walk(r.addedNodes[j]);}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  }
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start,{once:true});
})();
