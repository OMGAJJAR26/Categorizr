import test from "node:test";
import assert from "node:assert/strict";
import { categoryIconKey, categoryChipColor, FALLBACK_ICONS, CHIP_COLORS } from "./categoryIcons.js";

test("common categories get the obvious icon", () => {
  assert.equal(categoryIconKey("Groceries"), "shopping-basket");
  assert.equal(categoryIconKey("Restaurants"), "utensils");
  assert.equal(categoryIconKey("Business Travel"), "plane");
  assert.equal(categoryIconKey("Gas & Fuel"), "fuel");
  assert.equal(categoryIconKey("Medical"), "heart-pulse");
  assert.equal(categoryIconKey("Office supplies"), "paperclip");
  assert.equal(categoryIconKey("Software subscriptions"), "cloud");
  assert.equal(categoryIconKey("Rent"), "home");
});

test("more specific words win over general ones", () => {
  assert.equal(categoryIconKey("Pet food"), "paw-print");
  assert.equal(categoryIconKey("Hotel"), "hotel");
  assert.equal(categoryIconKey("Car insurance"), "car");
});

test("it matches from the start of a word, not inside one", () => {
  assert.notEqual(categoryIconKey("Current account"), "home"); // "rent" inside "current"
  assert.equal(categoryIconKey("Rental"), "home");
});

test("any name gets an icon, the same one every time", () => {
  for (const name of ["Zxqv", "Fishing gear", "123", "", null, undefined, "   "]) {
    const key = categoryIconKey(name);
    assert.equal(typeof key, "string");
    assert.ok(key.length > 0);
    assert.equal(categoryIconKey(name), key);
  }
  assert.ok(FALLBACK_ICONS.includes(categoryIconKey("Zxqv wholly unknown")));
});

test("the tile colour is stable and comes from the palette", () => {
  const a = categoryChipColor("Groceries");
  assert.deepEqual(categoryChipColor("  groceries "), a);
  assert.ok(CHIP_COLORS.includes(a));
});
