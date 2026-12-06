/* ==========================================================================
   وکیلای — ثبت نتیجهٔ پرسش‌های وسط درس‌نامه
   --------------------------------------------------------------------------
   چرا این فایل؟ درس‌نامه‌های موشن‌گرافیک پرسش‌های تعاملی دارند ولی نتیجهٔ آن‌ها
   هیچ‌جا ذخیره نمی‌شد؛ بنابراین «میزان تسلط» قابل محاسبه نبود.
   این فایل (که در هر درس‌نامه صدا زده می‌شود) دکمهٔ پاسخ را می‌گیرد، درست/غلط
   بودنش را می‌خواند و یک رکورد کوچک برای سرور می‌فرستد. هیچ چیز دیگری را
   تغییر نمی‌دهد و در صورت خطا بی‌صدا رد می‌شود.
   ========================================================================== */
(function () {
  "use strict";
  var m = location.pathname.match(/\/vakilay-lessons\/([a-z0-9\-]+)\.html/i);
  if (!m) return;
  var SLUG = m[1];
  var started = Date.now();

  function userId() {
    var c = document.cookie.match(/(?:^|;\s*)vakilo_uid=([^;]+)/);
    return c ? decodeURIComponent(c[1]) : null;
  }
  function anonId() {
    try {
      var k = "vk_anon";
      var v = localStorage.getItem(k);
      if (!v) {
        v = "a" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem(k, v);
      }
      return v;
    } catch (e) {
      return null;
    }
  }

  function send(payload) {
    payload.slug = SLUG;
    payload.userId = userId();
    payload.anonId = anonId();
    payload.seconds = Math.round((Date.now() - started) / 1000);
    var body = JSON.stringify(payload);
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/lesson-quiz/submit", new Blob([body], { type: "application/json" }));
      } else {
        fetch("/api/lesson-quiz/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body,
          credentials: "include",
          keepalive: true
        });
      }
    } catch (e) { /* بی‌صدا */ }
  }

  function wrap() {
    if (typeof window.answer !== "function" || window.answer.__vkLogged) return false;
    var orig = window.answer;
    window.answer = function (opt) {
      var out = orig.apply(this, arguments);
      try {
        var scn = opt && opt.closest ? opt.closest(".scene") : null;
        var h = scn ? scn.querySelector("h2.q") : null;
        var stem = h ? h.textContent.trim() : "";
        var choice = (opt && opt.dataset && opt.dataset.t) || (opt && opt.textContent) || "";
        var ok = opt && opt.dataset && opt.dataset.ok === "1" ? 1 : 0;
        if (stem) send({ stem: stem, choice: String(choice).trim().slice(0, 300), ok: ok });
      } catch (e) { /* بی‌صدا */ }
      return out;
    };
    window.answer.__vkLogged = true;
    return true;
  }

  if (!wrap()) {
    var n = 0;
    var iv = setInterval(function () {
      if (wrap() || ++n > 60) clearInterval(iv);
    }, 250);
  }
})();
