// Google Analytics 4 for the web app.
//
// Switched on only when VITE_GA_MEASUREMENT_ID (e.g. "G-XXXXXXXXXX") is set at build
// time; without it every function here is a harmless no-op, so local development and
// builds without the ID never contact Google.
//
// Privacy rules this file enforces:
//  - Users are identified only by their internal numeric account id (GA4 "User-ID").
//    Never an email, username, name, receipt text, amount or merchant: Google's policy
//    forbids personal data in Analytics, and nothing here ever reads such values.
//  - Page paths are sent without query strings / hashes (sign-in links can carry
//    credentials) and receipt ids are replaced by a placeholder.
//  - Event parameters are limited to short strings, numbers and booleans.

const MEASUREMENT_ID = (import.meta.env?.VITE_GA_MEASUREMENT_ID || "").trim();
const PLATFORM = "web";

let initialised = false;
let currentUserId = null;

export const isAnalyticsEnabled = () => /^G-[A-Z0-9]+$/i.test(MEASUREMENT_ID);

// "/receipt/123?x=1#y" -> "/receipt/:id". Only the path is ever reported.
export const normalizeAnalyticsPath = (pathname = "/") => {
  const path = String(pathname || "/").split(/[?#]/)[0] || "/";
  return path.replace(/^\/receipt\/[^/]+/, "/receipt/:id");
};

// Keep only simple, short values so nothing large or sensitive slips into an event.
export const sanitizeEventParams = (params = {}) => {
  const clean = {};
  Object.entries(params || {}).forEach(([key, value]) => {
    if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
    else if (typeof value === "boolean") clean[key] = value;
    else if (typeof value === "string" && value) clean[key] = value.slice(0, 100);
  });
  return clean;
};

export const initAnalytics = () => {
  if (initialised || typeof window === "undefined" || !isAnalyticsEnabled()) return;
  // Respect browsers that ask not to be tracked.
  if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return;
  initialised = true;

  window.dataLayer = window.dataLayer || [];
  // gtag.js needs real `arguments` objects, not arrays, so define the function the way
  // Google's own snippet does.
  window.gtag = function gtagShim() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("set", "user_properties", { app_platform: PLATFORM });
  // Page views are sent by hand on every route change (single-page app).
  window.gtag("config", MEASUREMENT_ID, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
  document.head.appendChild(script);
};

const ready = () => initialised && typeof window.gtag === "function";

export const trackEvent = (name, params) => {
  if (!ready() || !name) return;
  try {
    window.gtag("event", name, { app_platform: PLATFORM, ...sanitizeEventParams(params) });
  } catch {
    /* analytics must never break the app */
  }
};

export const trackPageView = (pathname) => {
  if (!ready()) return;
  try {
    const path = normalizeAnalyticsPath(pathname);
    window.gtag("event", "page_view", {
      page_path: path,
      page_location: `${window.location.origin}${path}`,
      page_title: path,
      app_platform: PLATFORM,
    });
  } catch {
    /* ignore */
  }
};

// Tell GA which account is using the app (null when signed out). Safe to call often.
export const setAnalyticsUser = (userId) => {
  if (!ready()) return;
  const id = userId === null || userId === undefined || userId === "" || String(userId) === "0"
    ? null
    : String(userId);
  if (id === currentUserId) return;
  currentUserId = id;
  try {
    window.gtag("set", { user_id: id });
  } catch {
    /* ignore */
  }
};
