export const COPY_SCRIPT = `(function () {
  if (window.__zsCopyReady) return;
  window.__zsCopyReady = true;

  // Fallback untuk http non-HTTPS (IP LAN / *.test): navigator.clipboard tidak tersedia di sana.
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;";
    document.body.appendChild(ta);
    var sel = document.getSelection();
    var prev = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    ta.contentEditable = "true";
    ta.readOnly = false;
    var range = document.createRange();
    range.selectNodeContents(ta);
    if (sel) { sel.removeAllRanges(); sel.addRange(range); }
    ta.select();
    ta.setSelectionRange(0, text.length); // iOS Safari
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (prev && sel) { sel.removeAllRanges(); sel.addRange(prev); }
    return ok;
  }

  // Bila semua cara gagal: pilih teksnya supaya user tinggal tekan Ctrl+C / Salin.
  function selectSource(btn) {
    var scope = btn.closest("[data-copy-scope]");
    var el = scope && scope.querySelector("[data-copy-source]");
    if (!el) return;
    if (typeof el.select === "function") { el.focus(); el.select(); return; }
    var r = document.createRange();
    r.selectNodeContents(el);
    var s = document.getSelection();
    if (s) { s.removeAllRanges(); s.addRange(r); }
  }

  function flash(btn, state) {
    btn.setAttribute("data-state", state);
    clearTimeout(btn.__zsTimer);
    btn.__zsTimer = setTimeout(function () { btn.removeAttribute("data-state"); }, state === "copied" ? 1800 : 5000);
  }

  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("[data-copy]") : null;
    if (!btn) return;
    e.preventDefault();
    var text = btn.getAttribute("data-copy") || "";
    var done = function (ok) {
      if (ok) { flash(btn, "copied"); } else { selectSource(btn); flash(btn, "failed"); }
    };
    if (window.isSecureContext && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  });

  // Klik/tap di kolom teks langsung memilih seluruh isinya.
  document.addEventListener("focusin", function (e) {
    var t = e.target;
    if (t && t.matches && t.matches("input[data-copy-source]")) setTimeout(function () { t.select(); }, 0);
  });
})();`;