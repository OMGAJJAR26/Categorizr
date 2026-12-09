// Rules and storage for the "How is Categorizr working for you?" popup. Pure functions (the
// storage is passed in) so they can be tested without a browser.

// Ask once the user has this many saved receipts, right after they add one.
export const FEEDBACK_MIN_RECEIPTS = 3;
export const MAX_MESSAGE_LENGTH = 500;

// What each star count means. The popup shows these as the quick options next to the stars.
export const RATING_OPTIONS = [
  { value: 1, label: "Bad" },
  { value: 2, label: "Poor" },
  { value: 3, label: "Okay" },
  { value: 4, label: "Good" },
  { value: 5, label: "Excellent" },
];

export const ratingLabel = (value) => RATING_OPTIONS.find((o) => o.value === value)?.label || "";

// ── Has this user been asked already? (kept per user, on this device) ───────────────────
export const feedbackStateKey = (userId) => `feedback_prompt_${userId || "anon"}`;

export function readFeedbackState(storage, userId) {
  try {
    const parsed = JSON.parse(storage.getItem(feedbackStateKey(userId)) || "null");
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeFeedbackState(storage, userId, state) {
  try {
    storage.setItem(feedbackStateKey(userId), JSON.stringify(state));
  } catch {
    /* storage unavailable: the popup may be asked again next time */
  }
}

// "Maybe later" (or closing the popup) is not a "never": ask again after a good while, but give up
// after a couple of tries. The next ask still only happens right after a receipt is added.
export const FEEDBACK_RETRY_AFTER_DAYS = 14;
export const FEEDBACK_MAX_DISMISSALS = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

// How many times the user has put it off. A dismissal saved before this counter existed counts once.
export const dismissalCount = (state) =>
  state && state.status === "dismissed" ? Math.max(1, Number(state.count) || 1) : 0;

// Ask when the user has enough receipts, has not answered, and either has never dismissed it or has
// waited long enough since the last dismissal (and has not dismissed it too many times).
export function shouldAskForFeedback({
  savedCount,
  state,
  minReceipts = FEEDBACK_MIN_RECEIPTS,
  now = Date.now(),
}) {
  if (state && state.status === "submitted") return false;
  if (state && state.status === "dismissed") {
    if (dismissalCount(state) >= FEEDBACK_MAX_DISMISSALS) return false;
    const at = Number(state.at) || 0;
    if (now - at < FEEDBACK_RETRY_AFTER_DAYS * DAY_MS) return false;
  }
  return Number(savedCount) >= minReceipts;
}

// ── What is sent ───────────────────────────────────────────────────────────────────────
export function buildFeedbackPayload({ rating, message, receiptCount }) {
  const stars = Math.min(5, Math.max(1, Math.round(Number(rating) || 0)));
  return {
    rating: stars,
    ratingLabel: ratingLabel(stars),
    message: String(message || "").trim().slice(0, MAX_MESSAGE_LENGTH),
    receiptCount: Math.max(0, Math.round(Number(receiptCount) || 0)),
    platform: "web",
    submittedAt: Math.floor(Date.now() / 1000),
  };
}

// Did the server accept the answer? The backend replies to errors with HTTP 200 and a body
// like { code: "010", message: "Session Token Invalid" }; anything else JSON counts as accepted.
export function isAcceptedResponse(data) {
  if (!data || typeof data !== "object") return true;
  if (data.code == null || !data.message) return true;
  const okCode = ["0", "00", "000", "200"].includes(String(data.code).trim());
  const okMessage = /\b(success|successful|successfully|ok)\b/i.test(String(data.message));
  return okCode || okMessage;
}

// What getFeedbackStatus says about the user: true / false, or null when the answer is
// missing or unreadable (the app then falls back to what it remembers on this device).
export function readSubmittedFlag(data) {
  if (!data || typeof data !== "object") return null;
  const v = data.submitted ?? data.isSubmitted;
  if (v === true || v === 1 || v === "1" || v === "true") return true;
  if (v === false || v === 0 || v === "0" || v === "false") return false;
  return null;
}

// ── Answers that could not be sent yet (no connection, or the server said no) ───────────
const OUTBOX_KEY = "feedback_outbox";
const OUTBOX_CAP = 10;

export function readOutbox(storage) {
  try {
    const list = JSON.parse(storage.getItem(OUTBOX_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeOutbox(storage, list) {
  try {
    storage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-OUTBOX_CAP)));
  } catch {
    /* storage unavailable */
  }
}

export function addToOutbox(storage, payload) {
  writeOutbox(storage, [...readOutbox(storage), payload]);
}

export function removeFromOutbox(storage, payload) {
  writeOutbox(
    storage,
    readOutbox(storage).filter((p) => p.submittedAt !== payload.submittedAt || p.message !== payload.message),
  );
}
