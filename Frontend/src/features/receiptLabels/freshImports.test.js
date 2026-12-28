import test from "node:test";
import assert from "node:assert/strict";
import {
  FRESH_WINDOW_MS,
  SLIDE_MAX_STEPS,
  SLIDE_STEP_MS,
  rememberReceiptsBeforeImport,
  resetFreshImports,
  slideInProps,
} from "./freshImports.js";

const rec = (id) => ({ id });
const delayOf = (props) => props.style.animationDelay;

test.beforeEach(resetFreshImports);

test("nothing slides in before a scan has been started", () => {
  assert.deepEqual(slideInProps(rec(1), true), {});
});

test("an Auto-Imported receipt that was not in the list before the scan slides in", () => {
  rememberReceiptsBeforeImport([rec(1), rec(2)]);
  const props = slideInProps(rec(3), true);
  assert.equal(props.className, "receipt-slide-in");
  assert.equal(delayOf(props), "0ms");
});

test("receipts that were already there, and receipts that are not Auto-Imported, do not slide", () => {
  rememberReceiptsBeforeImport([rec(1), rec(2)]);
  assert.deepEqual(slideInProps(rec(1), true), {});
  assert.deepEqual(slideInProps(rec(3), false), {});
});

test("new receipts come in one after another, about 0.9 seconds apart", () => {
  rememberReceiptsBeforeImport([rec(1)]);
  assert.equal(delayOf(slideInProps(rec(10), true)), "0ms");
  assert.equal(delayOf(slideInProps(rec(11), true)), `${SLIDE_STEP_MS}ms`);
  assert.equal(delayOf(slideInProps(rec(12), true)), `${2 * SLIDE_STEP_MS}ms`);
  // asking again for the same receipt (the other screen size) gives the same place in line
  assert.equal(delayOf(slideInProps(rec(11), true)), `${SLIDE_STEP_MS}ms`);
});

test("a long run of new receipts does not wait longer than the cap", () => {
  rememberReceiptsBeforeImport([rec(1)]);
  let last;
  for (let id = 100; id < 120; id += 1) last = slideInProps(rec(id), true);
  assert.equal(delayOf(last), `${SLIDE_MAX_STEPS * SLIDE_STEP_MS}ms`);
});

test("a receipt plays once: after its animation ends it does not slide again", () => {
  rememberReceiptsBeforeImport([rec(1)]);
  slideInProps(rec(5), true).onAnimationEnd();
  assert.deepEqual(slideInProps(rec(5), true), {});
});

test("an empty list gives no baseline, so nothing is animated", () => {
  rememberReceiptsBeforeImport([]);
  assert.deepEqual(slideInProps(rec(3), true), {});
});

test("after the fresh window nothing slides in", () => {
  const start = 1_000_000;
  rememberReceiptsBeforeImport([rec(1)], start);
  assert.equal(slideInProps(rec(3), true, start + FRESH_WINDOW_MS - 1).className, "receipt-slide-in");
  assert.deepEqual(slideInProps(rec(4), true, start + FRESH_WINDOW_MS + 1), {});
});

test("a new scan starts a fresh count", () => {
  rememberReceiptsBeforeImport([rec(1)]);
  slideInProps(rec(5), true).onAnimationEnd();
  rememberReceiptsBeforeImport([rec(1), rec(5)]);
  assert.deepEqual(slideInProps(rec(5), true), {});
  assert.equal(delayOf(slideInProps(rec(6), true)), "0ms");
});
