import { buildSearchQuery, extractMessage, parseReceiptEmail } from "../utils/gmailParser";
import {
  addSeenMessageIds,
  clearGmailConnection,
  isScanDue,
  loadGmailConnection,
  loadSeenMessageIds,
  saveGmailConnection,
  touchGmailScan,
} from "../utils/gmailLocal";

// Gmail (read-only), straight from the browser. There is no server in the middle:
//   - Google Identity Services gives this page a short-lived access token (about an hour) after the
//     user allows read-only access in Google's own window. The token is only kept in memory.
//   - The page then calls the Gmail API itself, reads receipt emails, and the app turns each into a
//     draft receipt. Nothing from the inbox is sent anywhere except to the user's own Categorizr account.
// Needs one public value, VITE_GOOGLE_CLIENT_ID (an OAuth "Web application" client id, with this
// site listed under Authorized JavaScript origins). No client secret is needed or used.
const CLIENT_ID = (import.meta.env?.VITE_GOOGLE_CLIENT_ID || "").trim();
const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GIS_URL = "https://accounts.google.com/gsi/client";
const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me";
const SCAN_DAYS = 30; // how far back the first check looks
const MAX_PER_SCAN = 25; // emails read per check; the rest wait for the next one

export const isGmailConfigured = () => /^[\w-]+\.apps\.googleusercontent\.com$/.test(CLIENT_ID);

// ── Google sign-in ──────────────────────────────────────────────────────────────────────

let gisPromise = null;
const loadGis = () => {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.google?.accounts?.oauth2) return Promise.resolve(window.google);
  if (!gisPromise) {
    gisPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = GIS_URL;
      script.async = true;
      script.onload = () => (window.google?.accounts?.oauth2 ? resolve(window.google) : reject(new Error("gis")));
      script.onerror = () => {
        gisPromise = null;
        reject(new Error("gis"));
      };
      document.head.appendChild(script);
    });
  }
  return gisPromise;
};

let token = null; // { value, expiresAt }
const tokenValid = () => !!token && token.expiresAt - 60000 > Date.now();

// Resolves { token } or { error } ("popup_blocked" | "denied" | "scope" | "unavailable").
// interactive = the user just clicked: show Google's consent window. Otherwise Google is asked
// not to prompt, which succeeds quietly when access was already given and fails when it cannot.
function requestToken({ interactive, hint }) {
  return loadGis().then(
    (google) =>
      new Promise((resolve) => {
        let settled = false;
        const done = (value) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        const timer = setTimeout(() => done({ error: "popup_blocked" }), interactive ? 120000 : 15000);
        const client = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: (resp) => {
            clearTimeout(timer);
            if (resp.error || !resp.access_token) return done({ error: "denied" });
            if (!google.accounts.oauth2.hasGrantedAllScopes(resp, SCOPE)) return done({ error: "scope" });
            token = { value: resp.access_token, expiresAt: Date.now() + (Number(resp.expires_in) || 3600) * 1000 };
            done({ token: token.value });
          },
          error_callback: (err) => {
            clearTimeout(timer);
            done({ error: err?.type === "popup_failed_to_open" ? "popup_blocked" : "denied" });
          },
        });
        client.requestAccessToken({ prompt: interactive ? "consent" : "", ...(hint ? { hint } : {}) });
      }),
    () => ({ error: "unavailable" }),
  );
}

async function gmailGet(path, params) {
  const url = new URL(`${GMAIL}${path}`);
  Object.entries(params || {}).forEach(([k, v]) => v !== undefined && url.searchParams.set(k, String(v)));
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token.value}` } });
  if (res.status === 401) {
    token = null;
    const err = new Error("expired");
    err.code = "expired";
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`gmail ${res.status}`);
    err.code = res.status === 403 ? "access" : "gmail";
    throw err;
  }
  return res.json();
}

// ── What the app uses ───────────────────────────────────────────────────────────────────

// { configured, connected, email, lastScanAt, hasToken }
export function getGmailState() {
  const conn = loadGmailConnection();
  return {
    configured: isGmailConfigured(),
    connected: !!conn,
    email: conn?.email || "",
    lastScanAt: conn?.lastScanAt ? Math.floor(conn.lastScanAt / 1000) : null,
    hasToken: tokenValid(),
  };
}

// The user clicked "Connect": Google's window asks for read-only access. Resolves { ok, email, error }.
export async function connectGmail() {
  if (!isGmailConfigured()) return { ok: false, error: "Gmail is not set up yet." };
  const got = await requestToken({ interactive: true });
  if (!got.token) {
    const messages = {
      denied: "Gmail was not connected because access was not allowed.",
      scope: "Gmail was not connected: please allow Categorizr to read your Gmail.",
      popup_blocked: "Google's window did not open. Please allow pop-ups for this site and try again.",
      unavailable: "Google sign-in could not be loaded. Please check your connection and try again.",
    };
    return { ok: false, error: messages[got.error] || messages.denied };
  }
  try {
    const profile = await gmailGet("/profile");
    saveGmailConnection({ email: profile.emailAddress, connectedAt: Date.now(), lastScanAt: 0 });
    return { ok: true, email: profile.emailAddress };
  } catch {
    token = null;
    return { ok: false, error: "Gmail could not be reached. Please try again." };
  }
}

// Forgets the connection here and asks Google to end the access when this page still holds a token.
// Resolves { revoked }: false means the user may also remove Categorizr in their Google Account settings.
export async function disconnectGmail() {
  let revoked = false;
  if (tokenValid() && window.google?.accounts?.oauth2?.revoke) {
    await new Promise((resolve) => window.google.accounts.oauth2.revoke(token.value, () => resolve()));
    revoked = true;
  }
  token = null;
  clearGmailConnection();
  return { revoked };
}

// Looks for new receipt emails. Resolves
//   { ok: true, items: [{ messageId, subject, merchant, total, date }], tooSoon? }
//   { ok: false, needsAuth: true }   Google needs the user to click (access expired or blocked)
//   { ok: false, error }             something else went wrong
// `interactive` = the user clicked, so Google's window may open. Receipts are NOT marked as seen
// here: the caller does it with markGmailSeen() once each one has been added (or skipped).
export async function scanGmail({ force = false, interactive = false } = {}) {
  const conn = loadGmailConnection();
  if (!conn) return { ok: false, error: "not_connected" };
  if (!isScanDue(conn.lastScanAt, Date.now(), force)) return { ok: true, items: [], tooSoon: true };

  if (!tokenValid()) {
    const got = await requestToken({ interactive, hint: conn.email });
    if (!got.token) return got.error === "unavailable" ? { ok: false, error: "unavailable" } : { ok: false, needsAuth: true };
  }

  try {
    const days = conn.lastScanAt ? Math.min(SCAN_DAYS, Math.ceil((Date.now() - conn.lastScanAt) / 86400000) + 1) : SCAN_DAYS;
    const ids = [];
    let pageToken;
    do {
      const page = await gmailGet("/messages", { q: buildSearchQuery(days), maxResults: 100, pageToken });
      (page.messages || []).forEach((m) => ids.push(m.id));
      pageToken = page.nextPageToken;
    } while (pageToken && ids.length < 200);

    const seen = loadSeenMessageIds();
    const fresh = ids.filter((id) => !seen.has(id)).slice(0, MAX_PER_SCAN);
    const items = [];
    const notReceipts = [];
    for (const id of fresh) {
      const message = extractMessage(await gmailGet(`/messages/${id}`, { format: "full" }));
      const parsed = parseReceiptEmail(message);
      if (!parsed) notReceipts.push(id);
      else {
        items.push({
          messageId: id,
          subject: message.subject,
          merchant: parsed.merchant,
          total: parsed.total,
          date: parsed.date,
          domain: parsed.domain,
          payment: parsed.payment,
          taxes: parsed.taxes,
          category: parsed.category,
          attachment: parsed.attachment,
        });
      }
    }
    if (notReceipts.length) addSeenMessageIds(notReceipts);
    // Everything found was handled: the next check only looks at newer mail.
    if (ids.filter((id) => !seen.has(id)).length <= MAX_PER_SCAN) touchGmailScan();
    return { ok: true, items };
  } catch (err) {
    if (err.code === "expired") return { ok: false, needsAuth: true };
    if (err.code === "access") {
      clearGmailConnection();
      return { ok: false, error: "access_removed" };
    }
    return { ok: false, error: "gmail" };
  }
}

// The receipt file attached to an email (a PDF or picture picked by the parser), as a File ready to
// upload with the receipt, or null when it cannot be fetched. Needs a valid token (right after a scan).
export async function fetchGmailAttachment(item) {
  const a = item?.attachment;
  if (!a?.attachmentId || !tokenValid()) return null;
  try {
    const data = await gmailGet(`/messages/${item.messageId}/attachments/${a.attachmentId}`);
    const b64 = String(data.data || "").replace(/-/g, "+").replace(/_/g, "/");
    if (!b64) return null;
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new File([bytes], a.filename || "receipt", { type: a.mimeType });
  } catch {
    return null;
  }
}

// Remember that these emails were dealt with, so they are not read again.
export const markGmailSeen = (ids) => addSeenMessageIds(ids);
