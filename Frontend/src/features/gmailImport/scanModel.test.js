import test from "node:test";
import assert from "node:assert/strict";
import {
  isScanRunning,
  lastScanText,
  scanErrorText,
  scanPercent,
  scanProgressText,
  scanSummaryText,
} from "./scanModel.js";

test("progress says only 'Scanning your inbox…' until the total is known", () => {
  assert.equal(scanProgressText({ status: "running", total_emails: 0, processed_emails: 0 }), "Scanning your inbox…");
  assert.equal(scanProgressText({ total_emails: 7, processed_emails: 3 }), "Scanning your inbox… 3 of 7 emails");
});

test("the percent stays between 0 and 100", () => {
  assert.equal(scanPercent({ percent: 140 }), 100);
  assert.equal(scanPercent({ percent: -5 }), 0);
  assert.equal(scanPercent(null), 0);
  assert.equal(scanPercent({ percent: 42 }), 42);
});

test("the server's summary text is shown as it is", () => {
  assert.equal(scanSummaryText({ summary: "12 receipts found, 2 duplicates skipped" }), "12 receipts found, 2 duplicates skipped");
});

test("without a summary the counts make the same sentence, with singular and plural", () => {
  assert.equal(scanSummaryText({ receipts_found: 12, duplicates_skipped: 2 }), "12 receipts found, 2 duplicates skipped");
  assert.equal(scanSummaryText({ receipts_found: 1, duplicates_skipped: 1 }), "1 receipt found, 1 duplicate skipped");
  assert.equal(scanSummaryText({}), "0 receipts found, 0 duplicates skipped");
});

test("an older scan shows its date and result", () => {
  assert.equal(
    lastScanText({ finished_at: "2026-12-23T09:19:00Z", summary: "5 receipts found, 1 duplicate skipped" }),
    "Last scan Dec 23, 2026: 5 receipts found, 1 duplicate skipped"
  );
});

test("a refused scan adds the wait time unless the message already has it", () => {
  assert.equal(
    scanErrorText({ message: "Please wait before scanning again.", retryAfterSeconds: 200 }),
    "Please wait before scanning again. Try again in about 4 minutes."
  );
  assert.equal(scanErrorText({ message: "Wait 4 minutes.", retryAfterSeconds: 200 }), "Wait 4 minutes.");
  assert.equal(scanErrorText({}), "The scan could not be started. Please try again.");
});

test("only a running scan counts as running", () => {
  assert.equal(isScanRunning({ status: "running" }), true);
  assert.equal(isScanRunning({ status: "finished" }), false);
});
