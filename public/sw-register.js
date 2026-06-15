// Registers the offline service worker. Skipped inside Lovable preview/dev iframes.
(function () {
  if (!("serviceWorker" in navigator)) return;
  try {
    var h = location.hostname;
    var inIframe = window.top !== window.self;
    var isPreview =
      inIframe ||
      h.startsWith("id-preview--") ||
      h.startsWith("preview--") ||
      h.endsWith(".lovableproject.com") ||
      h.endsWith(".lovableproject-dev.com") ||
      h.endsWith(".beta.lovable.dev");
    if (isPreview) {
      navigator.serviceWorker.getRegistrations().then(function (rs) {
        rs.forEach(function (r) {
          if (r.active && r.active.scriptURL.indexOf("/sw.js") !== -1) r.unregister();
        });
      });
      return;
    }
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("/sw.js").catch(function () {});
    });
  } catch (_) {}
})();
