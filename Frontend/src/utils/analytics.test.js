import test from "node:test";
import assert from "node:assert/strict";
import { isAnalyticsEnabled, normalizeAnalyticsPath, sanitizeEventParams } from "./analytics.js";

test("page paths lose receipt ids, query strings and hashes", () => {
  assert.equal(normalizeAnalyticsPath("/receipt/12345"), "/receipt/:id");
  assert.equal(normalizeAnalyticsPath("/receipt/12345?token=abc#x"), "/receipt/:id");
  assert.equal(normalizeAnalyticsPath("/login?username=a&password=b"), "/login");
  assert.equal(normalizeAnalyticsPath("/settings"), "/settings");
  assert.equal(normalizeAnalyticsPath(""), "/");
});

test("event params keep only short strings, numbers and booleans", () => {
  assert.deepEqual(
    sanitizeEventParams({ a: "x", n: 3, b: false, o: { k: 1 }, f: () => 1, u: undefined, e: "", nan: NaN }),
    { a: "x", n: 3, b: false },
  );
  assert.equal(sanitizeEventParams({ s: "y".repeat(300) }).s.length, 100);
});

test("analytics stays off when no measurement id is configured", () => {
  assert.equal(isAnalyticsEnabled(), false);
});
