/* LIMINGBAI Gallery Telemetry Loader (Zero Origin-IP Leak, Owner Auto-Exclude) */
(() => {
  "use strict";

  // Updated automatically when you save your Website ID in the local Mac Analytics Dashboard
  const CONFIG = {
    websiteId: "b7e8dabf-ae29-458a-a4d6-c522d41a2764",
    scriptUrl: "https://cloud.umami.is/script.js",
  };

  window.LIMINGBAI_ANALYTICS_CONFIG = CONFIG;

  // 1. Handle ?owner=1 (permanently exclude this browser) / ?owner=0 (re-enable)
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("owner") === "1") {
      localStorage.setItem("umami.disabled", "1");
      localStorage.setItem("limingbai_owner_ignore", "1");
      params.delete("owner");
      const clean = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
      window.history.replaceState({}, "", clean);
      window.__LIMINGBAI_OWNER_TOAST__ = "✓ 已开启店主隐身模式（本机访问与点击不再计入统计）";
    } else if (params.get("owner") === "0") {
      localStorage.removeItem("umami.disabled");
      localStorage.removeItem("limingbai_owner_ignore");
      params.delete("owner");
      const clean = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
      window.history.replaceState({}, "", clean);
      window.__LIMINGBAI_OWNER_TOAST__ = "已关闭店主隐身模式（本机将正常计入统计）";
    }
  } catch {}

  // 2. Always exclude localhost / 127.0.0.1 / file:// / owner-ignored browsers
  const host = window.location.hostname || "";
  const isLocal =
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".local") ||
    window.location.protocol === "file:";

  let isOwnerIgnored = false;
  try {
    isOwnerIgnored =
      localStorage.getItem("umami.disabled") === "1" ||
      localStorage.getItem("limingbai_owner_ignore") === "1";
  } catch {}

  window.__LIMINGBAI_TRACK_DISABLED__ = isLocal || isOwnerIgnored || !CONFIG.websiteId;

  window.limingbaiTrack = function (eventName, eventData) {
    if (window.__LIMINGBAI_TRACK_DISABLED__) return;
    try {
      if (window.umami && typeof window.umami.track === "function") {
        window.umami.track(eventName, eventData || {});
      }
    } catch {}
  };

  // 3. Inject lightweight Umami Cloud script only for real public visitors
  if (!window.__LIMINGBAI_TRACK_DISABLED__) {
    const s = document.createElement("script");
    s.defer = true;
    s.src = CONFIG.scriptUrl;
    s.setAttribute("data-website-id", CONFIG.websiteId);
    s.setAttribute("data-auto-track", "true");
    document.head.appendChild(s);
  }
})();
