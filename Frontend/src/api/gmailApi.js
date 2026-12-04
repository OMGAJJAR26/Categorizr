import { NODE_API_URL } from "./Axios";
import { readGmailStatus } from "../utils/gmailStatus";

// Gmail (read-only) import, handled by the Node service next to QuickBooks and Xero.
// Every call carries the user's own session token ("Accesstoken"); the Node service asks the
// Categorizr backend whose token it is, so nobody can read another user's Gmail data.
//
//   POST   /connect-url        { return_url }          -> { success, url }  (we then open Google)
//   GET    /status                                     -> { success, connected, email, lastScanAt }
//   DELETE /disconnect                                 -> { success }
//   POST   /scan               { force? }              -> { success, items:[{ claimId, merchant, total, date }] }
//   POST   /confirm            { claimId, receiptId }  -> { success }
//   POST   /release            { claimId }             -> { success }
//   GET    /imported-receipts                          -> { success, ids:[...] }
const base = `${NODE_API_URL}/api/integrations/gmail`;

const headers = () => ({
  "Content-Type": "application/json",
  Accesstoken: localStorage.getItem("token") || "-",
});

async function call(path, options = {}) {
  const res = await fetch(`${base}${path}`, { ...options, headers: headers() });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

// Starts the connection: asks the server for Google's consent link, then goes there.
// Resolves { ok: false, error } only when it could not start (otherwise the page navigates away).
export async function startGmailConnect() {
  try {
    const { data } = await call("/connect-url", {
      method: "POST",
      body: JSON.stringify({ return_url: window.location.origin }),
    });
    if (data?.success && data.url) {
      window.location.href = data.url;
      return { ok: true };
    }
    return { ok: false, error: data?.error === "not_configured" ? "Gmail is not set up on the server yet." : "Could not start the Gmail connection." };
  } catch {
    return { ok: false, error: "Could not start the Gmail connection. Please try again." };
  }
}

// { available, connected, email, lastScanAt }. `available` is false until the backend has it.
export async function getGmailStatus() {
  try {
    const { status, data } = await call("/status");
    if (status < 200 || status >= 300) return readGmailStatus(null);
    return readGmailStatus(data);
  } catch {
    return readGmailStatus(null);
  }
}

// Resolves { ok, error }.
export async function disconnectGmail() {
  try {
    const { data } = await call("/disconnect", { method: "DELETE" });
    return data && data.success ? { ok: true } : { ok: false, error: data?.error || "Could not disconnect Gmail." };
  } catch {
    return { ok: false, error: "Could not disconnect Gmail. Please try again." };
  }
}

// Looks for new receipt emails. Resolves { ok, items, revoked, tooSoon }.
export async function scanGmail({ force = false } = {}) {
  try {
    const { status, data } = await call("/scan", { method: "POST", body: JSON.stringify({ force }) });
    if (status === 401 && data?.error === "gmail_access_revoked") return { ok: false, items: [], revoked: true };
    if (!data?.success) return { ok: false, items: [] };
    return { ok: true, items: Array.isArray(data.items) ? data.items : [], tooSoon: !!data.tooSoon };
  } catch {
    return { ok: false, items: [] };
  }
}

export async function confirmGmailImport(claimId, receiptId) {
  try {
    const { data } = await call("/confirm", { method: "POST", body: JSON.stringify({ claimId, receiptId: String(receiptId) }) });
    return !!data?.success;
  } catch {
    return false;
  }
}

export async function releaseGmailClaim(claimId) {
  try {
    const { data } = await call("/release", { method: "POST", body: JSON.stringify({ claimId }) });
    return !!data?.success;
  } catch {
    return false;
  }
}

// Ids of the receipts that were imported from Gmail (for the "Auto-Imported" badge).
export async function getGmailImportedIds() {
  try {
    const { status, data } = await call("/imported-receipts");
    if (status < 200 || status >= 300 || !data?.success || !Array.isArray(data.ids)) return [];
    return data.ids.map(String);
  } catch {
    return [];
  }
}
