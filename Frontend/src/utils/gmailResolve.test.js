import test from "node:test";
import assert from "node:assert/strict";
import { faviconUrl, findExistingMerchant, findTaxDefinition, looseMerchantKey, pickCategory } from "./gmailResolve.js";

test("the same shop is recognised across spellings", () => {
  assert.equal(looseMerchantKey("The Home Depot, Inc."), looseMerchantKey("home-depot"));
  assert.equal(looseMerchantKey("Amazon.com"), looseMerchantKey("Amazon"));
  assert.equal(looseMerchantKey("Lowe's"), looseMerchantKey("Lowes"));
  assert.notEqual(looseMerchantKey("Uber"), looseMerchantKey("Uber Eats"));
  const list = [{ name: "Home Depot", logo: "https://logo/hd.png" }, { name: "Uber Eats", logo: "" }];
  assert.deepEqual(findExistingMerchant("THE HOME DEPOT", list), list[0]);
  assert.equal(findExistingMerchant("Uber", list), null);
  assert.equal(findExistingMerchant("", list), null);
});

test("a site icon is offered only when there is a website", () => {
  assert.match(faviconUrl("uber.com"), /domain=uber\.com&sz=128$/);
  assert.equal(faviconUrl(""), "");
});

test("the category the user already uses for that shop wins", () => {
  const receipts = [
    { storeName: "Uber", expense_type: "Business Travel" },
    { storeName: "Uber", expense_type: "Business Travel" },
    { storeName: "uber", expense_type: "Meals" },
    { storeName: "Costco", expense_type: "Groceries" },
  ];
  const r = pickCategory({ merchant: "Uber", categories: ["Business Travel", "Meals", "Groceries"], receipts, guess: "Transportation" });
  assert.deepEqual(r, { name: "Business Travel", isNew: false });
});

test("history is ignored when that category no longer exists", () => {
  const r = pickCategory({ merchant: "Uber", categories: ["Meals"], receipts: [{ storeName: "Uber", expense_type: "Old category" }], guess: "Transportation" });
  assert.deepEqual(r, { name: "Transportation", isNew: true });
});

test("with no history, an existing category that fits the guess is reused", () => {
  assert.deepEqual(pickCategory({ merchant: "Delta", categories: ["Meals", "Business travel"], receipts: [], guess: "Travel" }), { name: "Business travel", isNew: false });
  assert.deepEqual(pickCategory({ merchant: "Joe's", categories: ["Restaurant & Dining"], receipts: [], guess: "Restaurants" }), { name: "Restaurant & Dining", isNew: false });
  assert.deepEqual(pickCategory({ merchant: "Adobe", categories: ["software"], receipts: [], guess: "Software" }), { name: "software", isNew: false });
});

test("a guess with no match is added as a new category; no guess means none", () => {
  assert.deepEqual(pickCategory({ merchant: "Adobe", categories: ["Meals"], receipts: [], guess: "Software" }), { name: "Software", isNew: true });
  assert.deepEqual(pickCategory({ merchant: "Nobody", categories: ["Meals"], receipts: [], guess: "" }), { name: "", isNew: false });
});

test("a tax type is found ignoring case", () => {
  const defs = [{ id: 7, tax_name: "Sales Tax", tax_rate: "8" }];
  assert.equal(findTaxDefinition("sales tax", defs).id, 7);
  assert.equal(findTaxDefinition("GST", defs), null);
});
