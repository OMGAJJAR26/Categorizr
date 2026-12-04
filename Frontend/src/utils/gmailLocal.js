// What the web app remembers about the user's Gmail on this device, and the mark that
// identifies a receipt as imported from Gmail. Pure (localStorage only), tested in gmailLocal.test.js.
//
// The web app talks to Google directly (api/gmailClient.js), so there is no server to remember
// things: the connection (address, last check) and the Gmail messages already looked at are kept
// here, per user. A receipt that was already added is also caught by comparing shop, day and
// amount with the user's receipts, which live on the server, so a second device does not add it again.

const uid = () => localStorage.getItem("fk_user_id") || "anon";
const connKey = () => `cat_gmail_conn_${uid()}`;
const seenKey = () => `cat_gmail_seen_${uid()}`;

// The page checks every 2 minutes; a little under that so a check is never skipped by a few seconds of drift.
export const MIN_SCAN_GAP_MS = 90 * 1000;
const MAX_SEEN = 5000;

// ── The mark on an imported receipt ─────────────────────────────────────────────────────
// Every receipt created from Gmail starts its notes with this text. It is saved with the receipt,
// so it shows on every device (and on mobile) and drives "Needs Review - Auto-Imported".
export const GMAIL_NOTE_PREFIX = "Imported from Gmail";

export const gmailImportNote = (subject) => {
  const s = String(subject ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  return s ? `${GMAIL_NOTE_PREFIX}: ${s}` : GMAIL_NOTE_PREFIX;
};

export const isGmailImportedNote = (notes) => String(notes ?? "").trim().startsWith(GMAIL_NOTE_PREFIX);

// ── Connection ──────────────────────────────────────────────────────────────────────────
export const loadGmailConnection = () => {
  try {
    const c = JSON.parse(localStorage.getItem(connKey()) || "null");
    return c && typeof c.email === "string" && c.email ? { email: c.email, connectedAt: Number(c.connectedAt) || 0, lastScanAt: Number(c.lastScanAt) || 0 } : null;
  } catch {
    return null;
  }
};

export const saveGmailConnection = (conn) => {
  try {
    localStorage.setItem(connKey(), JSON.stringify(conn));
  } catch {
    /* storage unavailable: Gmail then has to be connected again next visit */
  }
};

export const clearGmailConnection = () => {
  try {
    localStorage.removeItem(connKey());
  } catch {
    /* ignore */
  }
};

export const touchGmailScan = (now = Date.now()) => {
  const c = loadGmailConnection();
  if (c) saveGmailConnection({ ...c, lastScanAt: now });
};

export const isScanDue = (lastScanAt, now = Date.now(), force = false) => force || !lastScanAt || now - lastScanAt >= MIN_SCAN_GAP_MS;

// ── Messages already looked at ──────────────────────────────────────────────────────────
export const loadSeenMessageIds = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(seenKey()) || "[]");
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
};

export const addSeenMessageIds = (ids = []) => {
  const set = loadSeenMessageIds();
  ids.forEach((id) => set.add(String(id)));
  try {
    localStorage.setItem(seenKey(), JSON.stringify(Array.from(set).slice(-MAX_SEEN)));
  } catch {
    /* storage unavailable: the shop + day + amount check still stops duplicates */
  }
  return set;
};
