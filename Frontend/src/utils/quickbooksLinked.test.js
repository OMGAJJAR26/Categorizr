import test from "node:test";
import assert from "node:assert/strict";
import { isServerQuickbooksLinked } from "./quickbooksLinked.js";

test("the server's QuickBooks flag is read in its usual spellings", () => {
  assert.equal(isServerQuickbooksLinked({ quickbooks_linked: "1" }), true);
  assert.equal(isServerQuickbooksLinked({ quickbooks_linked: 1 }), true);
  assert.equal(isServerQuickbooksLinked({ is_quickbooks_linked: true }), true);
  assert.equal(isServerQuickbooksLinked({ quickbooks_linked: "0" }), false);
  assert.equal(isServerQuickbooksLinked({ quickbooks_linked: "" }), false);
  assert.equal(isServerQuickbooksLinked({}), false);
  assert.equal(isServerQuickbooksLinked(null), false);
});
