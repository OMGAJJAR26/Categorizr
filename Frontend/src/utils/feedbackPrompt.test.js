import test from "node:test";
import assert from "node:assert/strict";
import {
  addToOutbox,
  buildFeedbackPayload,
  dismissalCount,
  isAcceptedResponse,
  readSubmittedFlag,
  readFeedbackState,
  readOutbox,
  removeFromOutbox,
  shouldAskForFeedback,
  writeFeedbackState,
} from "./feedbackPrompt.js";

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test("asks from the third saved receipt, only until answered or dismissed", () => {
  assert.equal(shouldAskForFeedback({ savedCount: 2, state: null }), false);
  assert.equal(shouldAskForFeedback({ savedCount: 3, state: null }), true);
  assert.equal(shouldAskForFeedback({ savedCount: 40, state: null }), true);
  assert.equal(shouldAskForFeedback({ savedCount: 3, state: { status: "submitted" } }), false);
});

test("'Maybe later' waits two weeks, then asks once more, then stops", () => {
  const DAY = 24 * 60 * 60 * 1000;
  const t0 = Date.UTC(2026, 11, 1);
  const once = { status: "dismissed", at: t0, count: 1 };
  assert.equal(shouldAskForFeedback({ savedCount: 5, state: once, now: t0 + 3 * DAY }), false);
  assert.equal(shouldAskForFeedback({ savedCount: 5, state: once, now: t0 + 15 * DAY }), true);
  const twice = { status: "dismissed", at: t0, count: 2 };
  assert.equal(shouldAskForFeedback({ savedCount: 5, state: twice, now: t0 + 400 * DAY }), false);
  // a dismissal saved before the counter existed counts as one
  assert.equal(dismissalCount({ status: "dismissed", at: t0 }), 1);
  assert.equal(shouldAskForFeedback({ savedCount: 5, state: { status: "dismissed", at: t0 }, now: t0 + 15 * DAY }), true);
});

test("the answer state is kept per user", () => {
  const s = memoryStorage();
  writeFeedbackState(s, "7", { status: "submitted", rating: 5 });
  assert.equal(readFeedbackState(s, "7").status, "submitted");
  assert.equal(readFeedbackState(s, "8"), null);
  s.setItem("feedback_prompt_9", "{not json");
  assert.equal(readFeedbackState(s, "9"), null);
});

test("the payload is trimmed, limited and labelled", () => {
  const p = buildFeedbackPayload({ rating: 4, message: `  ${"x".repeat(600)}  `, receiptCount: "3" });
  assert.equal(p.rating, 4);
  assert.equal(p.ratingLabel, "Good");
  assert.equal(p.message.length, 500);
  assert.equal(p.receiptCount, 3);
  assert.equal(p.platform, "web");
  assert.equal(buildFeedbackPayload({ rating: 99, message: "", receiptCount: 0 }).rating, 5);
  assert.equal(buildFeedbackPayload({ rating: 0, message: "", receiptCount: 0 }).rating, 1);
});

test("unsent answers wait in a small outbox", () => {
  const s = memoryStorage();
  const a = { rating: 5, message: "a", submittedAt: 1 };
  const b = { rating: 2, message: "b", submittedAt: 2 };
  addToOutbox(s, a);
  addToOutbox(s, b);
  assert.equal(readOutbox(s).length, 2);
  removeFromOutbox(s, a);
  assert.deepEqual(readOutbox(s), [b]);
  for (let i = 0; i < 15; i++) addToOutbox(s, { rating: 1, message: "m", submittedAt: 100 + i });
  assert.equal(readOutbox(s).length, 10); // the oldest are dropped
});

test("backend error bodies are not mistaken for success", () => {
  assert.equal(isAcceptedResponse({ code: "010", message: "Session Token Invalid" }), false);
  assert.equal(isAcceptedResponse({ code: "003", message: "Incorrect Username or Password" }), false);
  assert.equal(isAcceptedResponse({ code: "0", message: "Feedback saved" }), true);
  assert.equal(isAcceptedResponse({ code: "1", message: "Feedback added successfully" }), true);
  assert.equal(isAcceptedResponse({ id: 5, rating: 4 }), true);
  assert.equal(isAcceptedResponse(null), true);
});

test("the status answer is read leniently, unknown stays unknown", () => {
  assert.equal(readSubmittedFlag({ submitted: true, rating: 4 }), true);
  assert.equal(readSubmittedFlag({ submitted: "1" }), true);
  assert.equal(readSubmittedFlag({ submitted: false }), false);
  assert.equal(readSubmittedFlag({ submitted: 0 }), false);
  assert.equal(readSubmittedFlag({ code: "010", message: "Session Token Invalid" }), null);
  assert.equal(readSubmittedFlag(null), null);
  assert.equal(readSubmittedFlag("<html>"), null);
});
