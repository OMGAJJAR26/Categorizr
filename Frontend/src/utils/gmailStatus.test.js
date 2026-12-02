import test from "node:test";
import assert from "node:assert/strict";
import { readGmailStatus, shouldShowGmailPrompt } from "./gmailStatus.js";

test("a working status answer is read", () => {
  assert.deepEqual(readGmailStatus({ success: true, connected: true, email: "a@gmail.com", lastScanAt: 1796000000 }), {
    available: true, connected: true, email: "a@gmail.com", lastScanAt: 1796000000,
  });
  assert.deepEqual(readGmailStatus({ success: true, connected: false }), {
    available: true, connected: false, email: "", lastScanAt: null,
  });
});

test("anything the app cannot trust means not available yet", () => {
  for (const bad of [null, undefined, "<html>", [], {}, { error: "Not found" }, { code: "010", message: "Session Token Invalid" }]) {
    assert.equal(readGmailStatus(bad).available, false);
  }
});

test("the home prompt only shows when ready, not connected and not recently dismissed", () => {
  const ready = { available: true, connected: false };
  const now = 1_800_000_000_000;
  assert.equal(shouldShowGmailPrompt({ status: ready, dismissedAt: null, now }), true);
  assert.equal(shouldShowGmailPrompt({ status: { available: false }, dismissedAt: null, now }), false);
  assert.equal(shouldShowGmailPrompt({ status: { available: true, connected: true }, dismissedAt: null, now }), false);
  assert.equal(shouldShowGmailPrompt({ status: ready, dismissedAt: now - 5 * 86400000, now }), false);
  assert.equal(shouldShowGmailPrompt({ status: ready, dismissedAt: now - 31 * 86400000, now }), true);
});
