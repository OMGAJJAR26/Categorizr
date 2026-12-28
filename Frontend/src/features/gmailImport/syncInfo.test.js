import test from "node:test";
import assert from "node:assert/strict";
import { describeSync, formatSyncDate, isInactive } from "./syncInfo.js";

test("a synced account shows the date of the last import", () => {
  assert.equal(
    describeSync({ account_exists: true, gmail_status: 1, is_first_sync: false, last_successful_sync_at: "2026-12-04 04:40:18" }),
    "Last import Dec 4, 2026"
  );
});

test("a first sync that has not finished says so", () => {
  assert.equal(describeSync({ account_exists: true, gmail_status: 1, is_first_sync: true, last_successful_sync_at: null }), "No import has finished yet.");
  assert.equal(describeSync({ account_exists: true, gmail_status: 1, is_first_sync: false, last_successful_sync_at: null }), "No import has finished yet.");
});

test("disconnected, expired and unknown accounts get their own text", () => {
  assert.equal(describeSync({ account_exists: true, gmail_status: 0 }), "Disconnected.");
  assert.match(describeSync({ account_exists: true, gmail_status: 2 }), /Connect this Gmail again/);
  assert.match(describeSync({ account_exists: false }), /isn't connected yet/);
  assert.match(describeSync(null), /isn't connected yet/);
});

test("an unreadable date is shown as it came", () => {
  assert.equal(formatSyncDate("not a date"), "not a date");
});

test("isInactive follows is_active and the status", () => {
  assert.equal(isInactive({ is_active: true, gmail_status: 1 }), false);
  assert.equal(isInactive({ is_active: false, gmail_status: 1 }), true);
  assert.equal(isInactive({ gmail_status: 2 }), true);
  assert.equal(isInactive(null), false);
});
