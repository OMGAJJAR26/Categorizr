// Reads a bank or credit-card statement exported as CSV and turns it into ledger lines.
// Pure functions (no network, no React), unit-tested in statementCsv.test.js.
//
// Every line comes out as: { date (unix s, 12:00 UTC), description, category, txnId,
//   amountCents (always positive), direction ("out" = spend / withdrawal, "in" = deposit /
//   payment / refund), balanceCents (or null) }.
//
// Statements differ a lot, so the columns are found by their header names, and a column the
// statement does not have is simply left out (no Category / Transaction ID / Balance column
// means those stay empty and the ledger hides them).

// ── CSV text ────────────────────────────────────────────────────────────────────────────

// Splits CSV text into rows of cells. Handles quotes, commas and line breaks inside quotes, a BOM,
// and tab or semicolon separated files.
export function parseCsvText(input) {
  const text = String(input ?? "").replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] || "";
  const count = (ch) => (firstLine.match(new RegExp(`\\${ch}`, "g")) || []).length;
  const sep = count("\t") > count(",") && count("\t") > 0 ? "\t" : count(";") > count(",") ? ";" : ",";
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows.map((r) => r.map((c) => c.trim()));
}

// ── Numbers and dates ───────────────────────────────────────────────────────────────────

// "$1,234.50" -> 123450, "(250.00)" -> -25000, "-5.90" -> -590, "5.90 CR" -> 590, "" -> null
export function parseMoney(raw) {
  let s = String(raw ?? "").trim();
  if (!s) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (/\bDR\b/i.test(s)) negative = true;
  s = s.replace(/\b(CR|DR)\b/gi, "").replace(/[$£€\s]/g, "");
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith("+")) s = s.slice(1);
  if (s.endsWith("-")) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  if (!/^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$/.test(s)) return null;
  const cents = Math.round(parseFloat(s.replace(/,/g, "")) * 100);
  if (!Number.isFinite(cents)) return null;
  return negative ? -cents : cents;
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const MIN_DATE = Date.UTC(2001, 0, 1);

const noon = (y, m, d) => {
  if (m < 0 || m > 11 || d < 1 || d > 31) return null;
  const ms = Date.UTC(y, m, d, 12);
  if (new Date(ms).getUTCMonth() !== m || ms < MIN_DATE) return null;
  return Math.floor(ms / 1000);
};

// "9/21/2026", "09/21/26", "2026-09-21", "Sep 21, 2026", "21 Sep 2026" -> unix seconds at 12:00 UTC.
// A date with no year ("Sep 21", "9/21") uses `defaultYear` when given.
export function parseStatementDate(raw, defaultYear = null) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return noon(+m[1], +m[2] - 1, +m[3]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/.exec(s))) return noon(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2]);
  if ((m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/.exec(s))) {
    const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
    const y = m[3] ? +m[3] : defaultYear;
    return mo === undefined || !y ? null : noon(y, mo, +m[2]);
  }
  if ((m = /^(\d{1,2})\s+([A-Za-z]{3,9})\.?,?(?:\s+(\d{4}))?$/.exec(s))) {
    const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
    const y = m[3] ? +m[3] : defaultYear;
    return mo === undefined || !y ? null : noon(y, mo, +m[1]);
  }
  if ((m = /^(\d{1,2})\/(\d{1,2})$/.exec(s)) && defaultYear) return noon(defaultYear, +m[1] - 1, +m[2]);
  return null;
}

// ── Columns ─────────────────────────────────────────────────────────────────────────────

const HEADERS = {
  date: /^(transaction date|trans\.? date|posting date|post date|posted date|date posted|date|booking date|value date)$/i,
  description: /^(merchant\/description|merchant|description|payee|name|memo|details|transaction description|narrative|statement description|original description)$/i,
  category: /^(category|type of expense|expense category)$/i,
  txnId: /^(transaction id|transaction #|trans id|reference|reference number|ref|ref #|check or slip #|check number|confirmation)$/i,
  amount: /^(amount|transaction amount|amt)$/i,
  debit: /^(debit|debits|withdrawal|withdrawals|money out|paid out|charge|charges)$/i,
  credit: /^(credit|credits|deposit|deposits|money in|paid in|payment)$/i,
  balance: /^(balance|running balance|ending balance|available balance)$/i,
};

// Finds which column holds what, from the header row. Returns null when the essentials
// (a date, a description and an amount or debit/credit columns) cannot be found.
export function detectColumns(header) {
  const cols = {};
  header.forEach((h, i) => {
    const name = String(h).trim().replace(/\s+/g, " ");
    Object.keys(HEADERS).forEach((key) => {
      if (cols[key] === undefined && HEADERS[key].test(name)) cols[key] = i;
    });
  });
  const hasAmount = cols.amount !== undefined || cols.debit !== undefined || cols.credit !== undefined;
  if (cols.date === undefined || cols.description === undefined || !hasAmount) return null;
  return cols;
}

// The header is normally the first row, but some banks put account details above it.
function findHeader(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i += 1) {
    const cols = detectColumns(rows[i]);
    if (cols) return { index: i, cols };
  }
  return null;
}

// ── Lines ───────────────────────────────────────────────────────────────────────────────

// -> { ok: true, lines, skipped, hasCategory, hasTxnId, hasBalance, openingCents, closingCents, spendSign }
//    { ok: false, error: "no_columns" | "no_lines" }
// kind: "card" | "bank". `spendSign` ("negative" | "positive" | "auto") says how a credit card
// file shows purchases (Chase and Bank of America use negative numbers, Amex positive); "auto"
// picks the sign that most lines have, because purchases far outnumber payments.
export function buildStatementLines(rows, { kind = "card", spendSign = "auto", defaultYear = null } = {}) {
  const found = findHeader(rows);
  if (!found) return { ok: false, error: "no_columns" };
  const { cols } = found;
  const data = rows.slice(found.index + 1);
  const year = defaultYear || new Date().getFullYear();

  const parsed = [];
  let skipped = 0;
  data.forEach((r) => {
    const date = parseStatementDate(r[cols.date], year);
    const description = String(r[cols.description] ?? "").replace(/\s+/g, " ").trim();
    let signed = null; // negative = money out
    let direction = null;
    let amount = null;
    if (cols.amount !== undefined) {
      signed = parseMoney(r[cols.amount]);
      amount = signed === null ? null : Math.abs(signed);
    }
    if (cols.debit !== undefined || cols.credit !== undefined) {
      const out = cols.debit !== undefined ? parseMoney(r[cols.debit]) : null;
      const into = cols.credit !== undefined ? parseMoney(r[cols.credit]) : null;
      if (out !== null && out !== 0) {
        amount = Math.abs(out);
        direction = "out";
      } else if (into !== null && into !== 0) {
        amount = Math.abs(into);
        direction = "in";
      }
    }
    if (date === null || !description || amount === null || amount === 0) {
      skipped += 1;
      return;
    }
    parsed.push({
      date,
      description,
      category: cols.category !== undefined ? String(r[cols.category] ?? "").trim() : "",
      txnId: cols.txnId !== undefined ? String(r[cols.txnId] ?? "").trim() : "",
      amountCents: amount,
      signed,
      direction,
      balanceCents: cols.balance !== undefined ? parseMoney(r[cols.balance]) : null,
    });
  });
  if (!parsed.length) return { ok: false, error: "no_lines" };

  // Single signed amount column: decide which sign means "money out".
  let resolvedSign = spendSign;
  if (parsed.some((p) => p.direction === null)) {
    if (kind === "bank") resolvedSign = "negative";
    else if (spendSign === "auto") {
      const neg = parsed.filter((p) => p.signed < 0).length;
      const pos = parsed.filter((p) => p.signed > 0).length;
      resolvedSign = neg > pos ? "negative" : "positive";
    }
    parsed.forEach((p) => {
      if (p.direction !== null) return;
      const isOut = resolvedSign === "negative" ? p.signed < 0 : p.signed > 0;
      p.direction = isOut ? "out" : "in";
    });
  }

  // Exports are often newest first; keep the ledger oldest first.
  const descending = parsed.length > 1 && parsed[0].date > parsed[parsed.length - 1].date;
  const ordered = descending ? [...parsed].reverse() : parsed;

  const lines = ordered.map((p) => ({
    date: p.date,
    description: p.description,
    category: p.category || null,
    txnId: p.txnId || null,
    amountCents: p.amountCents,
    direction: p.direction,
    balanceCents: p.balanceCents,
  }));
  const hasBalance = lines.some((l) => l.balanceCents !== null);
  let openingCents = null;
  let closingCents = null;
  if (hasBalance && lines[0].balanceCents !== null && lines[lines.length - 1].balanceCents !== null) {
    const first = lines[0];
    openingCents = first.balanceCents - (first.direction === "in" ? first.amountCents : -first.amountCents);
    closingCents = lines[lines.length - 1].balanceCents;
  }
  return {
    ok: true,
    lines,
    skipped,
    hasCategory: lines.some((l) => l.category),
    hasTxnId: lines.some((l) => l.txnId),
    hasBalance,
    openingCents,
    closingCents,
    spendSign: resolvedSign,
  };
}
