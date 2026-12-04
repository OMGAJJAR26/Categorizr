import test from "node:test";
import assert from "node:assert/strict";
import { guessMerchant, matchLines, merchantSimilarity } from "./statementMatching.js";

const at = (m, d) => Math.floor(Date.UTC(2026, m - 1, d, 12) / 1000);
const receipt = (id, store, price, m, d) => ({ id: String(id), storeName: store, purchasePrice: String(price), product_date: at(m, d) });
const line = (id, description, cents, m, d, extra = {}) => ({ id, date: at(m, d), description, amountCents: cents, direction: "out", state: "unmatched", receiptId: null, ...extra });
const updateFor = (res, id) => res.updates.find((u) => u.id === id);

test("a statement description fits the shop's name", () => {
  assert.ok(merchantSimilarity("THE HOME DEPOT #4512 OAKVILLE ON", "Home Depot") >= 0.99);
  assert.ok(merchantSimilarity("WALMART", "Walmart Supercenter") >= 0.99);
  assert.ok(merchantSimilarity("SQ *JOES COFFEE 8812", "Joe's Coffee") >= 0.5);
  assert.equal(merchantSimilarity("WALGREENS #123", "Home Depot"), 0);
  assert.equal(merchantSimilarity("", "Home Depot"), 0);
});

test("same amount, close date and a fitting name: matched", () => {
  const r = matchLines([line(1, "WALMART #1234", 49995, 9, 21)], [receipt(10, "Walmart", "499.95", 9, 20)]);
  assert.deepEqual(updateFor(r, 1), { id: 1, state: "matched", receiptId: "10" });
});

test("same amount but a different name: needs review, with the suggested receipt", () => {
  const r = matchLines([line(1, "AMZN MKTP US*2K4", 1050, 9, 26)], [receipt(10, "Walgreens", "10.50", 9, 26)]);
  assert.deepEqual(updateFor(r, 1), { id: 1, state: "needs_review", receiptId: "10" });
});

test("no receipt with that amount near that date: stays unmatched, so no update", () => {
  const rec = [receipt(10, "Home Depot", "250.00", 9, 1), receipt(11, "Home Depot", "251.00", 9, 27)];
  const r = matchLines([line(1, "THE HOME DEPOT", 25000, 9, 27)], rec);
  assert.equal(updateFor(r, 1), undefined);
});

test("a date more than the window away is not a match", () => {
  const r = matchLines([line(1, "WALMART", 49995, 9, 21)], [receipt(10, "Walmart", "499.95", 9, 30)]);
  assert.equal(updateFor(r, 1), undefined);
});

test("a receipt is matched to only one line", () => {
  const lines = [line(1, "WALMART", 1000, 9, 21), line(2, "WALMART", 1000, 9, 22)];
  const r = matchLines(lines, [receipt(10, "Walmart", "10.00", 9, 21)]);
  const states = [updateFor(r, 1)?.state, updateFor(r, 2)?.state];
  assert.equal(states.filter((s) => s === "matched").length, 1);
});

test("two equally good receipts make it a review, not an automatic match", () => {
  const rec = [receipt(10, "Walmart", "10.00", 9, 21), receipt(11, "Walmart", "10.00", 9, 21)];
  const r = matchLines([line(1, "WALMART", 1000, 9, 21)], rec);
  assert.equal(updateFor(r, 1).state, "needs_review");
});

test("decisions the user made are left alone", () => {
  const lines = [
    line(1, "WALMART", 1000, 9, 21, { state: "no_receipt" }),
    line(2, "PAYROLL", 120000, 9, 30, { direction: "in", state: "deposit" }),
    line(3, "WALMART", 2000, 9, 21, { state: "matched", receiptId: "10" }),
  ];
  const rec = [receipt(10, "Walmart", "20.00", 9, 21), receipt(11, "Walmart", "10.00", 9, 21), receipt(12, "Payroll", "1200.00", 9, 30)];
  assert.deepEqual(matchLines(lines, rec).updates, []);
});

test("a rejected suggestion is not offered again", () => {
  const rec = [receipt(10, "Walgreens", "10.50", 9, 26)];
  const r = matchLines([line(1, "AMZN MKTP", 1050, 9, 26, { state: "needs_review", receiptId: "10" })], rec, { rejected: new Set(["1:10"]) });
  assert.deepEqual(updateFor(r, 1), { id: 1, state: "unmatched", receiptId: null });
});

test("a line whose receipt was deleted becomes open again, and can match another", () => {
  const stale = line(1, "WALMART", 1000, 9, 21, { state: "matched", receiptId: "99" });
  const none = matchLines([stale], []);
  assert.deepEqual(updateFor(none, 1), { id: 1, state: "unmatched", receiptId: null });
  const other = matchLines([stale], [receipt(10, "Walmart", "10.00", 9, 22)]);
  assert.deepEqual(updateFor(other, 1), { id: 1, state: "matched", receiptId: "10" });
});

test("an old suggestion that is no longer the best moves to the better receipt", () => {
  const l = line(1, "WALMART", 1000, 9, 21, { state: "needs_review", receiptId: "10" });
  const rec = [receipt(10, "Walmart", "10.00", 9, 25), receipt(11, "Walmart", "10.00", 9, 21)];
  assert.deepEqual(updateFor(matchLines([l], rec), 1), { id: 1, state: "matched", receiptId: "11" });
});

test("the merchant for Add Receipt comes from a known merchant, else the tidied description", () => {
  assert.equal(guessMerchant("THE HOME DEPOT #4512 OAKVILLE ON", ["Costco", "Home Depot"]), "Home Depot");
  assert.equal(guessMerchant("SQ *JOES COFFEE 8812", []), "Joes Coffee");
  assert.equal(guessMerchant("WALGREENS #1234", ["Home Depot"]), "Walgreens");
  assert.equal(guessMerchant("", []), "Miscellaneous");
});
