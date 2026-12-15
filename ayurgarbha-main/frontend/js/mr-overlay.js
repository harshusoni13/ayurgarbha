/* AyurGarbha — Marathi button (coming soon). Only shows a small notice.
 * It changes nothing else in the app and never touches the AI link. */
(function () {
  "use strict";
  window.AyurMarathi = { isOn: function () { return false; } };
  function mount() {
    var lb = document.getElementById("langBtn");
    if (!lb || document.getElementById("mrBtn")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "mrBtn"; b.className = lb.className;
    b.textContent = "मराठी";
    b.setAttribute("aria-label", "Marathi coming soon");
    var note = document.createElement("div");
    note.id = "mrNote"; note.hidden = true;
    note.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#065f46;color:#fff;padding:10px 16px;border-radius:12px;font-size:.9rem;z-index:9999;max-width:90%;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)";
    note.textContent = "मराठी भाषा जल्द आ रही है · मराठी भाषा लवकरच येत आहे";
    document.body.appendChild(note);
    var t = null;
    b.addEventListener("click", function () {
      note.hidden = false; clearTimeout(t);
      t = setTimeout(function () { note.hidden = true; }, 2500);
    });
    lb.parentNode.insertBefore(b, lb);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
