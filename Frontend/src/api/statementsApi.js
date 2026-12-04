import { NODE_API_URL } from "./Axios";

// Bank / credit-card statements, kept by the Node service (see server/controllers/statementController.js).
// Every call carries the user's own session token ("Accesstoken").
//   GET    /api/statements                    -> { statements: [{ id, accountLabel, accountKind, periodStart, ..., counts }] }
//   POST   /api/statements                    -> { statementId, inserted, duplicates }
//   GET    /api/statements/:id                -> { statement: { ..., lines: [...] } }
//   PATCH  /api/statements/lines              -> { changed }
//   DELETE /api/statements/:id                -> { success }
//   GET    /api/statements/matched-receipts   -> { ids: [...] }
const base = `${NODE_API_URL}/api/statements`;

async function call(path = "", options = {}) {
  try {
    const res = await fetch(`${base}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", Accesstoken: localStorage.getItem("token") || "-" },
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } catch {
    return { status: 0, data: null };
  }
}

const ok = (r) => r.status >= 200 && r.status < 300 && r.data?.success === true;

// Resolves { ok, statements }. `ok` is false when the server cannot answer yet.
export async function listStatements() {
  const r = await call();
  return ok(r) ? { ok: true, statements: r.data.statements || [] } : { ok: false, statements: [] };
}

export async function getStatement(id) {
  const r = await call(`/${encodeURIComponent(id)}`);
  return ok(r) ? { ok: true, statement: r.data.statement } : { ok: false, statement: null };
}

// payload: { accountLabel, accountKind, filename, openingCents, closingCents, lines }
export async function uploadStatement(payload) {
  const r = await call("", { method: "POST", body: JSON.stringify(payload) });
  if (ok(r)) return { ok: true, statementId: r.data.statementId, inserted: r.data.inserted, duplicates: r.data.duplicates };
  return { ok: false, error: r.data?.error || "server_error" };
}

// updates: [{ id, state, receiptId?, depositType? }]
export async function updateStatementLines(updates) {
  if (!updates.length) return true;
  let all = true;
  for (let i = 0; i < updates.length; i += 500) {
    const r = await call("/lines", { method: "PATCH", body: JSON.stringify({ updates: updates.slice(i, i + 500) }) });
    if (!ok(r)) all = false;
  }
  return all;
}

export async function deleteStatement(id) {
  return ok(await call(`/${encodeURIComponent(id)}`, { method: "DELETE" }));
}

// Ids of the receipts matched to a statement line, or null when the server cannot answer.
export async function getMatchedReceiptIds() {
  const r = await call("/matched-receipts");
  return ok(r) && Array.isArray(r.data.ids) ? r.data.ids.map(String) : null;
}
