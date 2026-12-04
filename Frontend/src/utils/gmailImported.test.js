import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};
const { isAlreadyInList, loadGmailImportedIds, saveGmailImportedIds } = await import("./gmailImported.js");

const at = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d, 12) / 1000);
const list = [{ id: "1", storeName: "Home Depot", purchasePrice: "86.40", product_date: at(2026, 11, 8) }];

test("the same shop, day and amount is already in the list", () => {
  assert.equal(isAlreadyInList({ merchant: "home-depot", total: "86.40", date: at(2026, 11, 8) + 3600 }, list), true);
});

test("a different day, amount or shop is a new receipt", () => {
  assert.equal(isAlreadyInList({ merchant: "Home Depot", total: "86.40", date: at(2026, 11, 9) }, list), false);
  assert.equal(isAlreadyInList({ merchant: "Home Depot", total: "86.41", date: at(2026, 11, 8) }, list), false);
  assert.equal(isAlreadyInList({ merchant: "Costco", total: "86.40", date: at(2026, 11, 8) }, list), false);
  assert.equal(isAlreadyInList({ merchant: "Home Depot", total: "86.40", date: at(2026, 11, 8) }, []), false);
  assert.equal(isAlreadyInList({}, list), false);
});

test("imported ids are kept per user and never include 0", () => {
  store.set("fk_user_id", "42");
  assert.deepEqual(loadGmailImportedIds(), []);
  assert.deepEqual(saveGmailImportedIds([101, "102", "0"]), ["101", "102"]);
  assert.deepEqual(saveGmailImportedIds(["102", "103"]), ["101", "102", "103"]);
  store.set("fk_user_id", "43");
  assert.deepEqual(loadGmailImportedIds(), []);
});
