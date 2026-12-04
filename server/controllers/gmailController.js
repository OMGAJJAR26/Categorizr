// server/controllers/gmailController.js
//
// Gmail eReceipt import. Routes (mounted under /api/integrations/gmail):
//   POST   /connect-url   { return_url }          -> { success, url }   (web app then goes to Google)
//   GET    /callback      (Google redirects here) -> back to the web app: ?gmail=connected | ?gmail=error&reason=
//   GET    /status                                -> { success, connected, email, lastScanAt }
//   DELETE /disconnect                            -> { success }
//   POST   /scan          { force? }              -> { success, items: [{ claimId, merchant, total, date }] }
//   POST   /confirm       { claimId, receiptId }  -> { success }   (the web app created the receipt)
//   POST   /release       { claimId }             -> { success }   (the web app could not create it)
//   GET    /imported-receipts                     -> { success, ids: ["123", ...] }
// Every call except /callback needs the user's own session token in the "Accesstoken" header.

import {
  buildAuthUrl,
  exchangeCode,
  isGmailConfigured,
  revokeToken,
  scanInbox,
  userIdForToken,
  verifyState,
} from "../services/gmailService.js";
import {
  decryptToken,
  deleteConnection,
  getConnection,
  importedReceiptIds,
  markImported,
  releaseClaim,
  saveConnection,
} from "../services/gmailStore.js";

const ALLOWED_RETURN = [
  /^https:\/\/(app\.)?categorizr\.com$/,
  /^https:\/\/categorizr(-[a-z0-9-]+)?\.vercel\.app$/,
  /^http:\/\/localhost:(3000|5173|5174|5199)$/,
];

// Only ever send the browser back to the web app, never to a URL a caller made up.
export function safeReturnOrigin(returnUrl) {
  try {
    const origin = new URL(String(returnUrl)).origin;
    const extra = process.env.FRONTEND_URL ? new URL(process.env.FRONTEND_URL).origin : "";
    return origin === extra || ALLOWED_RETURN.some((re) => re.test(origin)) ? origin : null;
  } catch {
    return null;
  }
}

const fail = (res, status, error) => res.status(status).json({ success: false, error });

// Sets req.uid from the caller's own session token.
export async function requireUser(req, res, next) {
  const uid = await userIdForToken(req.headers.accesstoken);
  if (!uid) return fail(res, 401, "unauthorized");
  req.uid = uid;
  next();
}

const notReady = (res) => fail(res, 503, "not_configured");

export async function gmailConnectUrl(req, res) {
  if (!isGmailConfigured()) return notReady(res);
  const origin = safeReturnOrigin(req.body?.return_url);
  if (!origin) return fail(res, 400, "bad_return_url");
  res.json({ success: true, url: buildAuthUrl(req.uid, origin) });
}

export async function gmailCallback(req, res) {
  const state = verifyState(req.query.state);
  if (!state) return res.status(400).send("This sign-in link has expired. Please go back to Categorizr and try again.");
  const origin = safeReturnOrigin(state.returnUrl);
  if (!origin) return res.status(400).send("Unknown return address.");
  const back = (query) => res.redirect(`${origin}/homepage?${query}`);
  if (req.query.error) return back("gmail=error&reason=access_denied");
  if (!isGmailConfigured()) return back("gmail=error&reason=config");
  try {
    const { refreshToken, email, scope } = await exchangeCode(String(req.query.code || ""));
    if (!scope.includes("gmail.readonly")) return back("gmail=error&reason=access_denied");
    if (!refreshToken || !email) return back("gmail=error&reason=config");
    await saveConnection(state.uid, email, refreshToken);
    return back("gmail=connected");
  } catch (err) {
    console.error("Gmail callback failed:", err.response?.data || err.message);
    return back("gmail=error&reason=config");
  }
}

export async function gmailStatus(req, res) {
  if (!isGmailConfigured()) return notReady(res);
  try {
    const conn = await getConnection(req.uid);
    if (!conn) return res.json({ success: true, connected: false });
    res.json({ success: true, connected: true, email: conn.email, lastScanAt: Number(conn.last_scan_at) || null });
  } catch (err) {
    console.error("Gmail status failed:", err.message);
    fail(res, 500, "server_error");
  }
}

export async function gmailDisconnect(req, res) {
  if (!isGmailConfigured()) return notReady(res);
  try {
    const conn = await getConnection(req.uid);
    if (conn) {
      await revokeToken(decryptToken(conn.refresh_token_enc));
      await deleteConnection(req.uid);
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Gmail disconnect failed:", err.message);
    fail(res, 500, "server_error");
  }
}

export async function gmailScan(req, res) {
  if (!isGmailConfigured()) return notReady(res);
  try {
    const result = await scanInbox(req.uid, { force: req.body?.force === true });
    res.json({ success: true, ...result });
  } catch (err) {
    // Google revoked or expired the access: tell the app to show "reconnect".
    if (err.response?.data?.error === "invalid_grant") {
      await deleteConnection(req.uid).catch(() => {});
      return fail(res, 401, "gmail_access_revoked");
    }
    console.error("Gmail scan failed:", err.response?.data || err.message);
    fail(res, 500, "server_error");
  }
}

export async function gmailConfirm(req, res) {
  const { claimId, receiptId } = req.body || {};
  if (!claimId || !receiptId) return fail(res, 400, "missing_fields");
  try {
    res.json({ success: await markImported(req.uid, claimId, receiptId) });
  } catch (err) {
    console.error("Gmail confirm failed:", err.message);
    fail(res, 500, "server_error");
  }
}

export async function gmailRelease(req, res) {
  if (!req.body?.claimId) return fail(res, 400, "missing_fields");
  try {
    await releaseClaim(req.uid, req.body.claimId);
    res.json({ success: true });
  } catch (err) {
    console.error("Gmail release failed:", err.message);
    fail(res, 500, "server_error");
  }
}

export async function gmailImportedReceipts(req, res) {
  try {
    res.json({ success: true, ids: await importedReceiptIds(req.uid) });
  } catch (err) {
    console.error("Gmail imported list failed:", err.message);
    fail(res, 500, "server_error");
  }
}
