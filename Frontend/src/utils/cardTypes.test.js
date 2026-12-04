import test from "node:test";
import assert from "node:assert/strict";
import {
  BANK_ACCOUNT_TYPES,
  PAYMENT_TYPE_ORDER,
  bankAccountCode,
  bankAccountTypeFromText,
  sortPaymentTypes,
} from "./cardTypes.js";

test("the three new types are found in payment text", () => {
  assert.equal(bankAccountTypeFromText("Checking Account *1234"), "Checking Account");
  assert.equal(bankAccountTypeFromText("my checking"), "Checking Account");
  assert.equal(bankAccountTypeFromText("Savings Account"), "Savings Account");
  assert.equal(bankAccountTypeFromText("Line of Credit *9876"), "Line of Credit");
  assert.equal(bankAccountTypeFromText("line  of  credit"), "Line of Credit");
});

test("ordinary cards are not mistaken for them", () => {
  for (const t of ["Visa *4242", "MasterCard", "American Express", "Discover", "Debit Card", "Cash", "Credit card", "Other", ""]) {
    assert.equal(bankAccountTypeFromText(t), "", t);
  }
});

test("each new type has its own code after the card brands", () => {
  assert.deepEqual(BANK_ACCOUNT_TYPES.map((b) => b.code), [9, 10, 11]);
  assert.equal(bankAccountCode("Savings Account"), 10);
  assert.equal(bankAccountCode("Visa"), null);
});

test("the types are offered in the mobile apps' order", () => {
  const shuffled = ["Discover", "Other", "Visa", "Line of Credit", "American Express", "Checking Account", "PayPal", "MasterCard", "Debit Card", "Savings Account", "Diners Club"].map((name) => ({ name }));
  assert.deepEqual(sortPaymentTypes(shuffled).map((x) => x.name), PAYMENT_TYPE_ORDER);
  assert.deepEqual(PAYMENT_TYPE_ORDER.slice(0, 8), [
    "American Express", "MasterCard", "Visa", "Debit Card", "Checking Account", "Savings Account", "Line of Credit", "Discover",
  ]);
  // something unknown goes last
  assert.equal(sortPaymentTypes([{ name: "Zzz" }, { name: "Visa" }])[1].name, "Zzz");
});
