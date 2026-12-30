import test from "node:test";
import assert from "node:assert/strict";
import { isPendingAutoImport } from "./pendingReview.js";

test("an Auto-Imported receipt that was not reviewed waits in review", () => {
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: "0" }, true), true);
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: 0 }, true), true);
  assert.equal(isPendingAutoImport({ is_auto_imported: true }, true), true);
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: null }, true), true);
});

test("once it is saved (is_verify 1) it leaves review", () => {
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: "1" }, true), false);
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: 1 }, true), false);
});

test("receipts that are not Auto-Imported are never picked up by this rule", () => {
  assert.equal(isPendingAutoImport({ is_auto_imported: false, is_verify: "0" }, true), false);
  assert.equal(isPendingAutoImport({ is_verify: "0" }, true), false);
  assert.equal(isPendingAutoImport({ is_auto_imported: "true", is_verify: "0" }, true), false);
  assert.equal(isPendingAutoImport(null, true), false);
  assert.equal(isPendingAutoImport(undefined, true), false);
});

test("with the feature flag off nothing changes", () => {
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: "0" }, false), false);
  assert.equal(isPendingAutoImport({ is_auto_imported: true, is_verify: "0" }, undefined), false);
});
