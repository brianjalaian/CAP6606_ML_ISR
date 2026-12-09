// Cookie consent + Google Analytics for the MyST course sites (courses.brianjalaian.com).
// Same behavior as brianjalaian.com (src/components/analytics.tsx there):
// GA loads only after the visitor clicks Accept; Decline stops it and clears the _ga cookies.
// Any link to "#cookie-settings" reopens the banner. Kept identical in the intro-llms repo.
//
// Added to every page by the post-build step, as
//   <script src="/consent-analytics.js" data-ga="G-XXXX" defer></script>
// The banner is added after React has hydrated the page, so the server HTML and the
// client render still match (MyST's theme flashes on a hydration mismatch).
(function () {
  var me = document.currentScript;
  var GA = me && me.getAttribute("data-ga");
  if (!GA) return;
  var KEY = "analytics-consent";

  function saved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function store(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
  }

  var loaded = false;
  function loadGA() {
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA);
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA;
    document.head.appendChild(s);
  }

  function clearGA() {
    var host = location.hostname.replace(/^www\./, "");
    document.cookie.split(";").forEach(function (c) {
      var name = c.split("=")[0].trim();
      if (name.indexOf("_ga") !== 0) return;
      document.cookie = name + "=; Max-Age=0; path=/; domain=." + host;
      document.cookie = name + "=; Max-Age=0; path=/";
    });
  }

  var box = null;
  function hide() {
    if (box) { box.remove(); box = null; }
  }
  function decide(choice) {
    var wasOn = saved() === "granted";
    store(choice);
    hide();
    if (choice === "granted") loadGA();
    else if (wasOn) { clearGA(); location.reload(); }
  }
  function show() {
    if (box) return;
    box = document.createElement("div");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-label", "Cookie consent");
    box.style.cssText =
      "position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483000;max-width:560px;margin:0 auto;" +
      "background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:12px;padding:16px;" +
      "font:14px/1.5 system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.12)";
    var p = document.createElement("p");
    p.style.cssText = "margin:0 0 12px";
    p.textContent =
      "This site counts visits without cookies. With your OK it also uses Google Analytics cookies to see which links bring people here.";
    var row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:flex-end;gap:8px";
    function btn(label, choice, primary) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.style.cssText =
        "cursor:pointer;border-radius:6px;padding:6px 14px;font:inherit;border:1px solid " +
        (primary ? "#111827;background:#111827;color:#fff" : "#d1d5db;background:#fff;color:#1f2937");
      b.addEventListener("click", function () { decide(choice); });
      return b;
    }
    row.appendChild(btn("Decline", "denied", false));
    row.appendChild(btn("Accept", "granted", true));
    box.appendChild(p);
    box.appendChild(row);
    document.body.appendChild(box);
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href$="#cookie-settings"]');
    if (!a) return;
    e.preventDefault();
    show();
  });

  function start() {
    var v = saved();
    if (v === "granted") loadGA();
    else if (v !== "denied") show();
  }
  // Wait until hydration is done before touching the DOM.
  if (document.readyState === "complete") setTimeout(start, 800);
  else window.addEventListener("load", function () { setTimeout(start, 800); });
})();
