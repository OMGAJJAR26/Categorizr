import test from "node:test";
import assert from "node:assert/strict";
import { countToReview, describeUpload, lineFromRow, matchReason, statementAccounts } from "./statementsModel.js";

const receipt = {
  id: 204190,
  storeName: "McDonald's",
  expense_type: "Restaurant",
  product_date: Date.UTC(2026, 8, 25, 12) / 1000,
  purchasePrice: "9.78",
  paymentDisplay: { title: "-", logoUrl: null },
  receipt_image: "0",
};

test("a row with a linked receipt shows the receipt's merchant", () => {
  const line = lineFromRow(
    { id: 7, fk_statement_id: 3, date: "2026-09-26", description: "MCDONALD'S #4512", amount: "9.78", status: 2, fk_receipt_id: 204190 },
    new Map([["204190", receipt]])
  );
  assert.equal(line.merchant, "McDonald's");
  assert.equal(line.status, "review");
  assert.equal(line.receipt.date, "2026-09-25");
  assert.equal(line.receipt.paymentMethod, "");
});

test("a row without a receipt shows the bank description", () => {
  const line = lineFromRow({ id: 8, date: "2026-09-27", description: "HOME DEPOT #1", amount: 250, status: 0, fk_receipt_id: 0 }, new Map());
  assert.equal(line.merchant, "HOME DEPOT #1");
  assert.equal(line.status, "missing");
  assert.equal(line.receipt, null);
});

test("status codes map to pill names", () => {
  const map = new Map();
  const status = (code) => lineFromRow({ id: 1, date: "2026-01-01", amount: 1, status: code }, map).status;
  assert.deepEqual([0, 1, 2, 3].map(status), ["missing", "matched", "review", "no_receipt"]);
});

test("match reason", () => {
  const line = lineFromRow({ id: 7, date: "2026-09-26", amount: 9.78, status: 2, fk_receipt_id: 204190 }, new Map([["204190", receipt]]));
  assert.equal(matchReason(line), "same amount, 1 day apart, payment method blank on the receipt.");
});

test("countToReview counts missing and review lines", () => {
  assert.equal(countToReview([{ status: "missing" }, { status: "review" }, { status: "matched" }, { status: "no_receipt" }]), 2);
});

test("accounts skip cash and records without an id", () => {
  const accounts = statementAccounts([
    { id: 55, card_type: "0", card_issuer_name: "Visa", card_number: "3777", last_statement_date: "2026-09-30", needs_review_count: 4 },
    { id: 0, card_issuer_name: "Ghost" },
  ]);
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].needsReview, 4);
  assert.equal(accounts[0].lastStatement, "2026-09-30");
});

test("upload messages", () => {
  assert.equal(describeUpload({ import_status: 3 }).type, "info");
  assert.equal(describeUpload({ import_status: 1, balance_ok: 1, transaction_count: 24 }).type, "success");
  assert.equal(describeUpload({ import_status: 1, balance_ok: 0, transaction_count: 1 }).type, "warning");
});

import { buildReceiptPayload } from "./addReceiptFromLine.js";

test("the new receipt is built from the statement line and linked to it", () => {
  const payload = buildReceiptPayload({
    line: { id: "103", date: "2026-09-30", amount: 55.98 },
    account: { card: { type: "Visa", last4: "3777", issuer: "" } },
    merchant: " Lowe's ",
    category: "Home Improvement",
    userId: 9,
  });
  assert.equal(payload.transaction_id, 103);
  assert.equal(payload.storeName, "Lowe's");
  assert.equal(payload.purchasePrice, "55.98");
  assert.equal(payload.expense_type, "Home Improvement");
  assert.equal(payload.last_4_digit_card, "3777");
  assert.equal(payload.receipt_date, "2026-09-30");
  assert.equal(payload.is_draft, 0);
});

test("a receipt's payment title and image are read from the app's receipt shape", async () => {
  const withCard = { ...receipt, paymentDisplay: { title: "Visa •3777" }, receipt_image: "0", emailAttachment: "https://x.test/a.jpg" };
  const line = lineFromRow({ id: 1, date: "2026-09-26", amount: 9.78, status: 2, fk_receipt_id: 204190 }, new Map([["204190", withCard]]));
  assert.equal(line.receipt.paymentMethod, "Visa •3777");
  assert.equal(line.receipt.image, "https://x.test/a.jpg");
});

test("accounts with the same name are numbered by id, lowest id first", () => {
  const record = (id, type) => ({ id, card_type: String(type), card_issuer_name: "Bank of America", card_number: "-" });
  const citi = { id: 57549, card_type: "2", card_issuer_name: "Citibank", card_number: "-" };
  // Listed newest first, as the server sends them: the numbers must still follow the ids.
  const [a, b, c, d] = statementAccounts([record(57555, 10), record(57554, 9), record(57551, 1), citi]);
  assert.equal(c.title, "Bank of America");
  assert.equal(b.title, "Bank of America (2)");
  assert.equal(a.title, "Bank of America (3)");
  assert.equal(d.title, "Citibank");
  assert.deepEqual(
    statementAccounts([citi, record(57551, 1), record(57554, 9), record(57555, 10)]).map((x) => x.title),
    ["Citibank", "Bank of America", "Bank of America (2)", "Bank of America (3)"]
  );
});

test("a photo URL is saved on the receipt, and no photo means the usual placeholders", () => {
  const base = { line: { id: "103", date: "2026-09-30", amount: 55.98 }, account: { card: { type: "Visa", last4: "3777", issuer: "" } }, merchant: "Lowe's", category: "Home Improvement", userId: 9 };
  const withPhoto = buildReceiptPayload({ ...base, mediaUrl: "https://x.test/a.jpg" });
  assert.equal(withPhoto.receipt_image, "https://x.test/a.jpg");
  assert.equal(withPhoto.emailAttachment, "https://x.test/a.jpg");
  assert.equal(withPhoto.transaction_id, 103);
  const without = buildReceiptPayload(base);
  assert.equal(without.receipt_image, "0");
  assert.equal(without.emailAttachment, "0");
  assert.equal(without.transaction_id, 103);
});
