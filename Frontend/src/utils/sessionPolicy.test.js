import test from "node:test";
import assert from "node:assert/strict";

// A minimal localStorage for node.
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
  key: (i) => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; },
};

const policy = await import("./sessionPolicy.js");
const { clearAuthLocalStorage, clearLocalDataForUserSwitch } = await import("./authStorage.js");

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;
const reset = () => store.clear();

test("default limit is 30 minutes", () => {
  reset();
  policy.markActivity(1_000_000);
  assert.equal(policy.sessionLimitMs(), 30 * MIN);
  assert.equal(policy.isIdleExpired(1_000_000 + 29 * MIN), false);
  assert.equal(policy.isIdleExpired(1_000_000 + 30 * MIN), true);
});

test("keep me signed in raises the limit to 30 days", () => {
  reset();
  policy.setKeepSignedIn(true);
  policy.markActivity(5_000_000);
  assert.equal(policy.sessionLimitMs(), 30 * DAY);
  assert.equal(policy.isIdleExpired(5_000_000 + 29 * DAY), false);
  assert.equal(policy.isIdleExpired(5_000_000 + 30 * DAY), true);
  policy.setKeepSignedIn(false);
  assert.equal(policy.sessionLimitMs(), 30 * MIN);
});

test("activity pushes the deadline out", () => {
  reset();
  policy.markActivity(0 + 1000);
  policy.markActivity(1000 + 20 * MIN);
  assert.equal(policy.isIdleExpired(1000 + 40 * MIN), false);
  assert.equal(policy.isIdleExpired(1000 + 50 * MIN), true);
});

test("a login with no activity record starts its clock instead of expiring", () => {
  reset();
  assert.equal(policy.isIdleExpired(9_999_999), false);
  assert.equal(policy.lastActivityMs(), 9_999_999);
});

test("timer slices stay under the 32-bit setTimeout limit", () => {
  assert.equal(policy.nextCheckDelayMs(30 * DAY), policy.MAX_TIMER_SLICE_MS);
  assert.ok(policy.MAX_TIMER_SLICE_MS < 2 ** 31 - 1);
  assert.equal(policy.nextCheckDelayMs(5 * MIN), 5 * MIN);
  assert.equal(policy.nextCheckDelayMs(-50), 1000);
});

test("the sign-out message names the limit that applied", () => {
  reset();
  assert.match(policy.idleNotice().subtitle, /30 minutes/);
  policy.setKeepSignedIn(true);
  assert.match(policy.idleNotice().subtitle, /30 days/);
});

test("remember me stores only the typed username and can be turned off", () => {
  reset();
  assert.equal(policy.getRememberedUsername(), "");
  policy.applyRememberChoice(true, "  jane@example.com ");
  assert.equal(policy.getRememberedUsername(), "jane@example.com");
  policy.applyRememberChoice(false, "jane@example.com");
  assert.equal(policy.getRememberedUsername(), "");
  policy.applyRememberChoice(true, "   ");
  assert.equal(policy.getRememberedUsername(), "");
});

test("logging out clears the session flags but keeps the remembered username", () => {
  reset();
  localStorage.setItem("token", "abc");
  policy.setKeepSignedIn(true);
  policy.markActivity(123);
  policy.applyRememberChoice(true, "jane");
  clearAuthLocalStorage();
  assert.equal(localStorage.getItem("token"), null);
  assert.equal(policy.isKeepSignedIn(), false);
  assert.equal(policy.lastActivityMs(), 0);
  assert.equal(policy.getRememberedUsername(), "jane");
});

test("deleting an account or switching users forgets the remembered username", () => {
  reset();
  policy.applyRememberChoice(true, "jane");
  clearLocalDataForUserSwitch();
  assert.equal(policy.getRememberedUsername(), "");
});
