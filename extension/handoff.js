// Offers an X link opened in the browser to the WriteX desktop app. The browser
// shows its own "Open WriteX?" prompt, or does nothing when the app isn't installed.
// The desktop app leaves this file out.
(() => {
  if (!/Mac/.test(navigator.platform)) return;
  const xHosts = /^(?:www\.)?(?:x|twitter)\.com$/;
  const reserved = /^\/(?:home|explore|search|settings|notifications|messages|compose|login|logout|signup|account|oauth|intent|share|i|jobs|about|tos|privacy|download)\/?$/i;

  // Only links that arrive from elsewhere. Reloads, Back and X's own links stay put.
  if (performance.getEntriesByType("navigation")[0]?.type !== "navigate") return;
  if (document.referrer && xHosts.test(new URL(document.referrer).hostname)) return;

  function offer() {
    // A preloaded page or background tab waits until it is seen.
    if (document.prerendering || document.visibilityState !== "visible") return;
    document.removeEventListener("visibilitychange", offer);
    document.removeEventListener("prerenderingchange", offer);
    const path = location.pathname;
    const post = path.match(/^\/(?:\w+|i\/web)\/status\/\d+/)?.[0];
    const profile = /^\/\w{1,15}\/?$/.test(path) && !reserved.test(path) && path;
    if (post || profile) location.href = "writex://x.com" + (post || profile);
  }
  document.addEventListener("visibilitychange", offer);
  document.addEventListener("prerenderingchange", offer);
  offer();
})();
