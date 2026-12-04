import test from "node:test";
import assert from "node:assert/strict";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
};
const g = await import("./gmailLocal.js");

test("the import mark is built from the subject and recognised later", () => {
  assert.equal(g.gmailImportNote("Your Uber receipt"), "Imported from Gmail: Your Uber receipt");
  assert.equal(g.gmailImportNote(""), "Imported from Gmail");
  assert.equal(g.gmailImportNote("x".repeat(500)).length, "Imported from Gmail: ".length + 200);
  assert.equal(g.isGmailImportedNote("Imported from Gmail: Your Uber receipt"), true);
  assert.equal(g.isGmailImportedNote("  Imported from Gmail"), true);
  assert.equal(g.isGmailImportedNote("Lunch with the team"), false);
  assert.equal(g.isGmailImportedNote(undefined), false);
});

test("the connection is kept per user and can be cleared", () => {
  store.set("fk_user_id", "42");
  assert.equal(g.loadGmailConnection(), null);
  g.saveGmailConnection({ email: "me@gmail.com", connectedAt: 1000, lastScanAt: 0 });
  assert.deepEqual(g.loadGmailConnection(), { email: "me@gmail.com", connectedAt: 1000, lastScanAt: 0 });
  g.touchGmailScan(5000);
  assert.equal(g.loadGmailConnection().lastScanAt, 5000);
  store.set("fk_user_id", "43");
  assert.equal(g.loadGmailConnection(), null);
  store.set("fk_user_id", "42");
  g.clearGmailConnection();
  assert.equal(g.loadGmailConnection(), null);
});

test("a scan is due after five minutes, or when forced", () => {
  assert.equal(g.isScanDue(0, 1_000_000), true);
  assert.equal(g.isScanDue(1_000_000, 1_000_000 + 4 * 60_000), false);
  assert.equal(g.isScanDue(1_000_000, 1_000_000 + 5 * 60_000), true);
  assert.equal(g.isScanDue(1_000_000, 1_000_001, true), true);
});

test("seen messages are remembered per user", () => {
  store.set("fk_user_id", "42");
  assert.equal(g.loadSeenMessageIds().size, 0);
  g.addSeenMessageIds(["a", "b"]);
  g.addSeenMessageIds(["b", "c"]);
  assert.deepEqual(Array.from(g.loadSeenMessageIds()).sort(), ["a", "b", "c"]);
  store.set("fk_user_id", "43");
  assert.equal(g.loadSeenMessageIds().size, 0);
});
