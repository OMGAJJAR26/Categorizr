// server/services/gmailService.js
//
// Talks to Google (OAuth + Gmail API, read-only) and to the Categorizr backend (to check who
// is calling). Parsing lives in gmailParser.js, storage in gmailStore.js.
//
// Env: GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REDIRECT_URI, GMAIL_TOKEN_KEY (and optionally
// GMAIL_STATE_SECRET, GMAIL_SCAN_DAYS, GMAIL_MAX_PER_SCAN, PHP_API_BASE). See env.example.

import crypto from "crypto";
import axios from "axios";
import {
  buildSearchQuery,
  extractMessage,
  parseReceiptEmail,
} from "./gmailParser.js";
import {
  claimMessage,
  decryptToken,
  getConnection,
  knownMessageIds,
  recordSkipped,
  setLastScan,
} from "./gmailStore.js";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const GMAIL_API = "https://gmail.googleapis.com/gmail/v1/users/me";
export const SCOPES = "https://www.googleapis.com/auth/gmail.readonly openid email";

const PHP_API_BASE = () => (process.env.PHP_API_BASE || "https://categorizr.com/emailserver").replace(/\/$/, "");
const scanDays = () => Math.min(90, Math.max(1, Number(process.env.GMAIL_SCAN_DAYS) || 30));
const maxPerScan = () => Math.min(50, Math.max(1, Number(process.env.GMAIL_MAX_PER_SCAN) || 25));
// Do not scan the same inbox more often than this unless the user asks ("Check now").
export const MIN_SCAN_GAP_SECONDS = 5 * 60;

export const isGmailConfigured = () =>
  Boolean(process.env.GMAIL_CLIENT_ID && process.env.GMAIL_CLIENT_SECRET && process.env.GMAIL_REDIRECT_URI && process.env.GMAIL_TOKEN_KEY);

// ── Who is calling? ─────────────────────────────────────────────────────────────────────
// The web app sends the user's own session token (header "Accesstoken"). We ask the Categorizr
// backend whose token it is, so a caller can only ever reach their own Gmail data. The id in a
// query string is never trusted.

const userCache = new Map(); // token -> { id, until }

export async function userIdForToken(token) {
  const t = String(token || "").trim();
  if (!t || t === "-") return null;
  const hit = userCache.get(t);
  if (hit && hit.until > Date.now()) return hit.id;
  try {
    const res = await axios.get(`${PHP_API_BASE()}/api/user/getuserdetails`, {
      headers: { Accesstoken: t },
      timeout: 8000,
      validateStatus: () => true,
    });
    const d = res.data;
    const id = d && typeof d === "object" && !Array.isArray(d) && !d.code ? d.id ?? d.user?.id : null;
    if (!id || String(id) === "0") return null;
    userCache.set(t, { id: String(id), until: Date.now() + 5 * 60 * 1000 });
    if (userCache.size > 500) userCache.clear();
    return String(id);
  } catch {
    return null;
  }
}

// ── OAuth state: proves the callback belongs to the user who started the connection ─────

const stateSecret = () => process.env.GMAIL_STATE_SECRET || process.env.GMAIL_TOKEN_KEY || "";

export function signState(payload) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 10 * 60 * 1000, n: crypto.randomBytes(8).toString("hex") })).toString("base64url");
  const mac = crypto.createHmac("sha256", stateSecret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

export function verifyState(state) {
  const [body, mac] = String(state || "").split(".");
  if (!body || !mac) return null;
  const want = crypto.createHmac("sha256", stateSecret()).update(body).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export function buildAuthUrl(uid, returnUrl) {
  const params = new URLSearchParams({
    client_id: process.env.GMAIL_CLIENT_ID,
    redirect_uri: process.env.GMAIL_REDIRECT_URI,
    response_type: "code",
    scope: SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: signState({ uid: String(uid), returnUrl }),
  });
  return `${AUTH_URL}?${params}`;
}

export async function exchangeCode(code) {
  const res = await axios.post(
    TOKEN_URL,
    new URLSearchParams({
      code,
      client_id: process.env.GMAIL_CLIENT_ID,
      client_secret: process.env.GMAIL_CLIENT_SECRET,
      redirect_uri: process.env.GMAIL_REDIRECT_URI,
      grant_type: "authorization_code",
    }).toString(),
    { headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: 10000 },
  );
  const { refresh_token: refreshToken, access_token: accessToken, id_token: idToken, scope } = res.data;
  let email = "";
  try {
    email = JSON.parse(Buffer.from(String(idToken).split(".")[1], "base64url").toString("utf8")).email || "";
  } catch {
    /* fall back to the userinfo call below */
  }
  if (!email && accessToken) {
    const info = await axios.get("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${accessToken}` }, timeout: 8000 });
    email = info.data?.email || "";
  }
  return { refreshToken, email, scope: String(scope || "") };
}

async function accessTokenFor(refreshToken) {
  const res = await axios.post(
    TOKEN_URL,
    new URLSearchParams({
      client_id: process.env.GMAIL_CLIENT_ID,
      client_secret: process.env.GMAIL_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }).toString(),
    { headers: { "Content-Type": "application/x-www-form-urlencoded" }, timeout: 10000 },
  );
  return res.data.access_token;
}

export async function revokeToken(token) {
  try {
    await axios.post(REVOKE_URL, new URLSearchParams({ token }).toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 8000,
      validateStatus: () => true,
    });
  } catch {
    /* the connection is deleted on our side either way */
  }
}

// ── Scanning ────────────────────────────────────────────────────────────────────────────

async function gmailGet(accessToken, path, params) {
  const res = await axios.get(`${GMAIL_API}${path}`, { headers: { Authorization: `Bearer ${accessToken}` }, params, timeout: 15000 });
  return res.data;
}

async function listIds(accessToken, query, limit) {
  const ids = [];
  let pageToken;
  do {
    const data = await gmailGet(accessToken, "/messages", { q: query, maxResults: Math.min(100, limit - ids.length), pageToken });
    (data.messages || []).forEach((m) => ids.push(m.id));
    pageToken = data.nextPageToken;
  } while (pageToken && ids.length < limit);
  return ids;
}

// Looks for new receipt emails and returns the ones to import. Every receipt-like message is
// reserved (claimed) here, so two tabs or two devices never both import it.
//   -> { items: [{ claimId, merchant, total, date, messageId }], scanned, skippedDuplicates }
export async function scanInbox(uid, { force = false } = {}) {
  const conn = await getConnection(uid);
  if (!conn) return { connected: false, items: [], scanned: 0 };
  const nowSec = Math.floor(Date.now() / 1000);
  const last = Number(conn.last_scan_at) || 0;
  if (!force && last && nowSec - last < MIN_SCAN_GAP_SECONDS) return { connected: true, items: [], scanned: 0, tooSoon: true };

  const accessToken = await accessTokenFor(decryptToken(conn.refresh_token_enc));
  // First scan looks back the full window; later ones only since the last scan (plus a day of margin).
  const days = last ? Math.min(scanDays(), Math.ceil((nowSec - last) / 86400) + 1) : scanDays();
  const ids = await listIds(accessToken, buildSearchQuery(days), 200);
  const known = await knownMessageIds(uid, ids);
  const fresh = ids.filter((id) => !known.has(id)).slice(0, maxPerScan());

  const items = [];
  let skippedDuplicates = 0;
  for (const id of fresh) {
    const msg = await gmailGet(accessToken, `/messages/${id}`, { format: "full" });
    const parsed = parseReceiptEmail(extractMessage(msg));
    if (!parsed) {
      await recordSkipped(uid, id);
      continue;
    }
    const claim = await claimMessage(uid, id, parsed.fingerprint);
    if (claim.duplicate) skippedDuplicates += 1;
    else if (claim.claimId) items.push({ claimId: claim.claimId, messageId: id, merchant: parsed.merchant, total: parsed.total, date: parsed.date });
  }
  // Only move the clock forward once the whole batch was handled; a large inbox continues next time.
  if (fresh.length >= maxPerScan() && ids.length > fresh.length) {
    // more are waiting: do not advance, the next scan picks up the rest
  } else {
    await setLastScan(uid, nowSec);
  }
  return { connected: true, items, scanned: fresh.length, skippedDuplicates };
}
