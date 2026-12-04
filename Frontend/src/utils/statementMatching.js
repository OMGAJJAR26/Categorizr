// Matches statement lines to the user's receipts. Pure functions, unit-tested in
// statementMatching.test.js.
//
// A line can only match a receipt with the SAME total, dated within a few days of it (a card
// posts a day or three after the purchase). Among those, the shop name decides:
//
//   matched        the amount is the same, the date is close and the shop name fits clearly
//   needs_review   there is a receipt with the same amount nearby, but the name does not clearly
//                  fit, or two receipts fit equally: the user confirms
//   unmatched      no receipt with that amount nearby: "Add Receipt"
//
// Lines the user already decided (matched, no receipt, deposit) are never changed, and a receipt
// is matched to at most one line.

const DAY = 86400;
export const WINDOW_DAYS = { card: 4, bank: 3 };
export const AUTO_DAYS = 3; // a clear match must be this close, or closer
export const AUTO_SIMILARITY = 0.5;

// Words that appear in statement descriptions but are not part of the shop's name.
const NOISE = new Set([
  "the", "inc", "llc", "ltd", "co", "corp", "store", "stores", "purchase", "pos", "debit", "card", "checkcard", "payment",
  "visa", "mastercard", "www", "com", "net", "tst", "sq", "pp", "recurring", "online", "ach", "web", "id", "ref",
  "us", "usa", "on", "ca", "ny", "tx", "fl", "wa", "il", "oh", "nj", "pa", "ga", "nc", "va", "ma", "mi", "az",
]);

const tokens = (s) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !NOISE.has(t));

const tokenMatch = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

// 0 to 1: how well a statement description fits a shop name ("THE HOME DEPOT #4512 OAKVILLE ON" fits "Home Depot").
export function merchantSimilarity(description, merchant) {
  const d = tokens(description);
  const m = tokens(merchant);
  if (!d.length || !m.length) return 0;
  const fraction = (from, within) => from.filter((t) => within.some((w) => tokenMatch(t, w))).length / from.length;
  return Math.max(fraction(m, d), fraction(d, m));
}

const receiptCents = (r) => {
  const n = parseFloat(r?.purchasePrice ?? r?.purchase_price);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};

const receiptDate = (r) => {
  const unix = Number(r?.product_date);
  return Number.isFinite(unix) && unix > 1000000 ? unix : null;
};

const dayDistance = (a, b) => Math.abs(Math.round((a - b) / DAY));

const closeness = (days) => (days === 0 ? 1 : days === 1 ? 0.9 : days === 2 ? 0.75 : days === 3 ? 0.6 : 0.4);

// lines: [{ id, date, description, amountCents, direction, state, receiptId }]
// receipts: the user's receipts
// -> { updates: [{ id, state, receiptId }] }  only for lines whose state or receipt changed
// options: kind ("card" | "bank"), rejected: Set of "lineId:receiptId" the user said no to
export function matchLines(lines, receipts, { kind = "card", rejected = new Set() } = {}) {
  const windowDays = WINDOW_DAYS[kind] ?? WINDOW_DAYS.card;
  const byId = new Map((receipts || []).map((r) => [String(r.id), r]));
  const updates = [];
  const used = new Set(); // receipts already matched to a line

  const decided = [];
  const open = [];
  (lines || []).forEach((l) => {
    const linked = l.receiptId && (l.state === "matched" || l.state === "needs_review");
    // The receipt a line pointed at was deleted: the line is open again.
    if (linked && !byId.has(String(l.receiptId))) {
      updates.push({ id: l.id, state: "unmatched", receiptId: null });
      open.push({ ...l, state: "unmatched", receiptId: null });
      return;
    }
    if (l.state === "matched") {
      used.add(String(l.receiptId));
      decided.push(l);
    } else if (l.direction === "out" && (l.state === "unmatched" || l.state === "needs_review")) {
      open.push(l);
    } else decided.push(l);
  });

  // Every possible (line, receipt) pair, best first.
  const pairs = [];
  open.forEach((l) => {
    (receipts || []).forEach((r) => {
      const id = String(r.id);
      if (used.has(id) || rejected.has(`${l.id}:${id}`)) return;
      const rd = receiptDate(r);
      if (rd === null || receiptCents(r) !== l.amountCents) return;
      const days = dayDistance(l.date, rd);
      if (days > windowDays) return;
      const similarity = merchantSimilarity(l.description, r.storeName ?? r.store_name);
      pairs.push({ line: l, receipt: r, id, days, similarity, score: similarity * 0.7 + closeness(days) * 0.3 });
    });
  });
  pairs.sort((a, b) => b.score - a.score);

  const result = new Map(); // line id -> { state, receiptId }
  const taken = new Set();
  pairs.forEach((p) => {
    if (result.has(p.line.id) || taken.has(p.id)) return;
    // Another receipt that fits this line nearly as well makes the match uncertain.
    const rivals = pairs.filter((q) => q.line.id === p.line.id && q.id !== p.id && !taken.has(q.id) && q.score >= p.score - 0.1);
    const clear = p.similarity >= AUTO_SIMILARITY && p.days <= AUTO_DAYS && rivals.length === 0;
    result.set(p.line.id, { state: clear ? "matched" : "needs_review", receiptId: p.id });
    taken.add(p.id);
  });

  open.forEach((l) => {
    const next = result.get(l.id) || { state: "unmatched", receiptId: null };
    if (next.state !== l.state || (next.receiptId || null) !== (l.receiptId || null)) updates.push({ id: l.id, ...next });
  });
  // `decided` lines are returned untouched; listed here only to document the rule above.
  void decided;
  // A line may appear twice when its receipt was deleted and it was then matched again: keep the last.
  const last = new Map(updates.map((u) => [u.id, u]));
  return { updates: Array.from(last.values()) };
}

// A merchant name to pre-fill "Add Receipt" with, from a statement description. Prefers a merchant
// the user already has ("THE HOME DEPOT #4512 OAKVILLE ON" -> "Home Depot"); otherwise the
// description is tidied up ("SQ *JOES COFFEE 8812" -> "Joes Coffee").
export function guessMerchant(description, knownMerchants = []) {
  let best = null;
  (knownMerchants || []).forEach((name) => {
    const sim = merchantSimilarity(description, name);
    if (sim >= AUTO_SIMILARITY && (!best || sim > best.sim)) best = { name: String(name), sim };
  });
  if (best) return best.name;
  const words = String(description ?? "")
    .replace(/^(sq|tst|pp|paypal|pos|checkcard|purchase)\s*\*\s*/i, "")
    .replace(/#\s*\d+/g, " ")
    .replace(/\b\d{3,}\b/g, " ")
    .replace(/[*]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  // Drop a trailing city / state ("... OAKVILLE ON") when the name is long enough to spare it.
  while (words.length > 2 && /^[A-Za-z]{2}$/.test(words[words.length - 1])) words.pop();
  const name = words.join(" ").replace(/^the\s+/i, "").trim();
  if (!name) return "Miscellaneous";
  return name.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}
