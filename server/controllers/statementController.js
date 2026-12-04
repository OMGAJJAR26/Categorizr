// server/controllers/statementController.js
//
// Bank / credit-card statement ledger. Routes (mounted at /api/statements, all need the
// user's own session token in the "Accesstoken" header):
//   GET    /                    -> { success, statements: [...] }          (with counts per state)
//   POST   /                    -> { success, statementId, inserted, duplicates }   (parsed lines)
//   GET    /matched-receipts    -> { success, ids: [...] }                  (receipts matched to a line)
//   GET    /:id                 -> { success, statement: { ..., lines } }
//   PATCH  /lines               -> { success, changed }   body { updates: [{ id, state, receiptId?, depositType? }] }
//   DELETE /:id                 -> { success }

import { createStatement, deleteStatement, getStatement, listStatements, matchedReceiptIds, updateLines } from "../services/statementStore.js";
import { validateLineUpdate, validateStatement } from "../services/statementValidate.js";

const fail = (res, status, error) => res.status(status).json({ success: false, error });
const serverError = (res, what, err) => {
  console.error(`Statements ${what} failed:`, err.message);
  fail(res, 500, "server_error");
};

export async function listAll(req, res) {
  try {
    res.json({ success: true, statements: await listStatements(req.uid) });
  } catch (err) {
    serverError(res, "list", err);
  }
}

export async function create(req, res) {
  const checked = validateStatement(req.body);
  if (!checked.ok) return fail(res, 400, checked.error);
  try {
    res.json({ success: true, ...(await createStatement(req.uid, checked.value)) });
  } catch (err) {
    serverError(res, "create", err);
  }
}

export async function getOne(req, res) {
  try {
    const statement = await getStatement(req.uid, req.params.id);
    if (!statement) return fail(res, 404, "not_found");
    res.json({ success: true, statement });
  } catch (err) {
    serverError(res, "get", err);
  }
}

export async function patchLines(req, res) {
  const updates = Array.isArray(req.body?.updates) ? req.body.updates : null;
  if (!updates || !updates.length || updates.length > 1000) return fail(res, 400, "bad_updates");
  const clean = [];
  for (const u of updates) {
    const v = validateLineUpdate(u);
    if (!v.ok) return fail(res, 400, v.error);
    clean.push(v.value);
  }
  try {
    res.json({ success: true, changed: await updateLines(req.uid, clean) });
  } catch (err) {
    serverError(res, "update", err);
  }
}

export async function remove(req, res) {
  try {
    const ok = await deleteStatement(req.uid, req.params.id);
    if (!ok) return fail(res, 404, "not_found");
    res.json({ success: true });
  } catch (err) {
    serverError(res, "delete", err);
  }
}

export async function matchedReceipts(req, res) {
  try {
    res.json({ success: true, ids: await matchedReceiptIds(req.uid) });
  } catch (err) {
    serverError(res, "matched ids", err);
  }
}
