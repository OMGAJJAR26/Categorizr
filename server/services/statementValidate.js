// server/services/statementValidate.js
//
// Checks and cleans what the web app sends when it uploads a parsed statement, and builds the
// per-line fingerprint. Pure (no database), unit-tested in server/test/statementValidate.test.js.

import crypto from "crypto";

export const MAX_LINES = 2000;
export const LINE_STATES = ["unmatched", "needs_review", "matched", "no_receipt", "deposit"];
export const DEPOSIT_TYPES = ["income", "refund", "credit"];

const text = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const optText = (v, max) => {
  const t = text(v, max);
  return t || null;
};
const MIN_DATE = Math.floor(Date.UTC(2001, 0, 1) / 1000);
const isDate = (n) => Number.isInteger(n) && n >= MIN_DATE && n <= Math.floor(Date.now() / 1000) + 400 * 86400;
const optCents = (v) => (v === null || v === undefined || v === "" ? null : Number.isSafeInteger(Number(v)) ? Number(v) : NaN);

// -> { ok: true, value: { account, lines } } or { ok: false, error }
export function validateStatement(body) {
  const b = body && typeof body === "object" ? body : {};
  const accountLabel = text(b.accountLabel, 120);
  if (!accountLabel) return { ok: false, error: "missing_account" };
  const accountKind = b.accountKind === "card" || b.accountKind === "bank" ? b.accountKind : null;
  if (!accountKind) return { ok: false, error: "bad_account_kind" };
  if (!Array.isArray(b.lines) || !b.lines.length) return { ok: false, error: "no_lines" };
  if (b.lines.length > MAX_LINES) return { ok: false, error: "too_many_lines" };

  const lines = [];
  for (const raw of b.lines) {
    const date = Number(raw?.date);
    const amount = Number(raw?.amountCents);
    const direction = raw?.direction === "in" || raw?.direction === "out" ? raw.direction : null;
    const description = text(raw?.description, 255);
    const balance = optCents(raw?.balanceCents);
    if (!isDate(date) || !Number.isSafeInteger(amount) || amount <= 0 || !direction || !description || Number.isNaN(balance)) {
      return { ok: false, error: "bad_line" };
    }
    lines.push({
      date,
      description,
      category: optText(raw?.category, 80),
      txnId: optText(raw?.txnId, 80),
      amountCents: amount,
      direction,
      balanceCents: balance,
    });
  }
  const opening = optCents(b.openingCents);
  const closing = optCents(b.closingCents);
  if (Number.isNaN(opening) || Number.isNaN(closing)) return { ok: false, error: "bad_balance" };
  const dates = lines.map((l) => l.date);
  return {
    ok: true,
    value: {
      account: {
        label: accountLabel,
        kind: accountKind,
        filename: text(b.filename, 200),
        periodStart: Math.min(...dates),
        periodEnd: Math.max(...dates),
        openingCents: opening,
        closingCents: closing,
      },
      lines,
    },
  };
}

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

// A fingerprint per line. Two genuinely identical lines in one statement (two $5.90 coffees on the
// same day) get different fingerprints through `occurrence`, but the same statement uploaded again
// (or an overlapping one) produces the same fingerprints, so nothing is added twice.
export function lineHashes(accountLabel, lines) {
  const seen = new Map();
  return lines.map((l) => {
    const base = [norm(accountLabel), l.date, l.amountCents, l.direction, norm(l.description), norm(l.txnId)].join("|");
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return crypto.createHash("sha1").update(`${base}|${n}`).digest("hex");
  });
}

// What a client may change on a line.
export function validateLineUpdate(u) {
  const id = Number(u?.id);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, error: "bad_id" };
  if (!LINE_STATES.includes(u?.state)) return { ok: false, error: "bad_state" };
  const receiptId = u?.receiptId === null || u?.receiptId === undefined ? null : text(u.receiptId, 64);
  if ((u.state === "matched" || u.state === "needs_review") && (!receiptId || receiptId === "0")) return { ok: false, error: "receipt_required" };
  const depositType = u?.depositType ? (DEPOSIT_TYPES.includes(u.depositType) ? u.depositType : "bad") : null;
  if (depositType === "bad") return { ok: false, error: "bad_deposit_type" };
  return {
    ok: true,
    value: {
      id,
      state: u.state,
      receiptId: u.state === "matched" || u.state === "needs_review" ? receiptId : null,
      depositType: u.state === "deposit" ? depositType : null,
    },
  };
}
