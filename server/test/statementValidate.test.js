import test from "node:test";
import assert from "node:assert/strict";
import { lineHashes, validateLineUpdate, validateStatement, MAX_LINES } from "../services/statementValidate.js";

const at = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d, 12) / 1000);
const good = () => ({
  accountLabel: "Bank of America *9999",
  accountKind: "card",
  filename: "sep.csv",
  lines: [
    { date: at(2026, 9, 21), description: "  Walmart  ", amountCents: 49995, direction: "out", category: "Retail", txnId: "205", balanceCents: 49995 },
    { date: at(2026, 9, 30), description: "McDonalds", amountCents: 590, direction: "out" },
  ],
});

test("a good statement is accepted and cleaned", () => {
  const r = validateStatement(good());
  assert.equal(r.ok, true);
  assert.equal(r.value.lines[0].description, "Walmart");
  assert.equal(r.value.lines[1].category, null);
  assert.equal(r.value.account.periodStart, at(2026, 9, 21));
  assert.equal(r.value.account.periodEnd, at(2026, 9, 30));
  assert.equal(r.value.account.openingCents, null);
});

test("bad statements are refused with a reason", () => {
  assert.equal(validateStatement(null).error, "missing_account");
  assert.equal(validateStatement({ ...good(), accountKind: "cash" }).error, "bad_account_kind");
  assert.equal(validateStatement({ ...good(), lines: [] }).error, "no_lines");
  assert.equal(validateStatement({ ...good(), lines: new Array(MAX_LINES + 1).fill(good().lines[0]) }).error, "too_many_lines");
  const bad = (patch) => validateStatement({ ...good(), lines: [{ ...good().lines[0], ...patch }] }).error;
  assert.equal(bad({ amountCents: 0 }), "bad_line");
  assert.equal(bad({ amountCents: -5 }), "bad_line");
  assert.equal(bad({ amountCents: 12.5 }), "bad_line");
  assert.equal(bad({ direction: "sideways" }), "bad_line");
  assert.equal(bad({ description: "   " }), "bad_line");
  assert.equal(bad({ date: 5 }), "bad_line");
  assert.equal(bad({ balanceCents: "abc" }), "bad_line");
});

test("identical lines in one statement stay separate, the same statement hashes the same", () => {
  const lines = [
    { date: at(2026, 9, 30), description: "Coffee", amountCents: 590, direction: "out", txnId: null },
    { date: at(2026, 9, 30), description: "Coffee", amountCents: 590, direction: "out", txnId: null },
  ];
  const a = lineHashes("Card *1", lines);
  assert.equal(new Set(a).size, 2);
  assert.deepEqual(lineHashes("card *1", lines), a); // same account, same statement
  assert.notDeepEqual(lineHashes("Card *2", lines), a); // other account
});

test("a line update must make sense", () => {
  assert.equal(validateLineUpdate({ id: 5, state: "matched", receiptId: "77" }).ok, true);
  assert.equal(validateLineUpdate({ id: 5, state: "matched" }).error, "receipt_required");
  assert.equal(validateLineUpdate({ id: 5, state: "needs_review", receiptId: "0" }).error, "receipt_required");
  assert.equal(validateLineUpdate({ id: 5, state: "wat" }).error, "bad_state");
  assert.equal(validateLineUpdate({ id: "x", state: "unmatched" }).error, "bad_id");
  const dep = validateLineUpdate({ id: 5, state: "deposit", depositType: "refund", receiptId: "9" });
  assert.deepEqual(dep.value, { id: 5, state: "deposit", receiptId: null, depositType: "refund" });
  assert.equal(validateLineUpdate({ id: 5, state: "deposit", depositType: "gift" }).error, "bad_deposit_type");
  assert.equal(validateLineUpdate({ id: 5, state: "no_receipt", receiptId: "9" }).value.receiptId, null);
});
