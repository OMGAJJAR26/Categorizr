import { useCallback, useEffect, useRef, useState } from "react";
import { flushFeedbackOutbox, getFeedbackSubmitted, submitFeedback } from "../../api/feedbackApi";
import { trackEvent } from "../../utils/analytics";
import {
  buildFeedbackPayload,
  dismissalCount,
  readFeedbackState,
  shouldAskForFeedback,
  writeFeedbackState,
} from "../../utils/feedbackPrompt";

const SHOW_DELAY_MS = 2200; // let "Receipt Added" and the list refresh settle first

// ?feedbackPreview=1 is read as soon as this code loads, because the home page tidies the
// address bar soon after it opens. It is used once.
let previewRequested =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("feedbackPreview") === "1";

// The feedback popup for the home page. Call `onReceiptAdded()` after a receipt is saved;
// when that makes the user's third (or later) saved receipt, and they have not answered or
// dismissed it before, the popup opens once. Add ?feedbackPreview=1 to the address to see it
// any time (nothing is saved or sent).
//
// `getSavedCount()` returns how many saved (non-draft) receipts the user has right now.
export function useFeedbackPrompt({ getSavedCount }) {
  const [open, setOpen] = useState(() => previewRequested);
  const [preview, setPreview] = useState(() => previewRequested);
  const countRef = useRef(0);
  const timer = useRef(null);
  const userId = () => localStorage.getItem("fk_user_id") || "";

  // Send anything that could not be sent before.
  useEffect(() => {
    previewRequested = false; // the preview, if asked for, is already open
    flushFeedbackOutbox();
    return () => clearTimeout(timer.current);
  }, []);

  const onReceiptAdded = useCallback(() => {
    // The list has not refreshed yet, so the new receipt is one more than what is counted now.
    const savedCount = (Number(getSavedCount()) || 0) + 1;
    const state = readFeedbackState(localStorage, userId());
    if (!shouldAskForFeedback({ savedCount, state })) return;
    countRef.current = savedCount;
    clearTimeout(timer.current);
    const uid = userId();
    // Ask the server first: if this user has already answered (maybe on another device) do not
    // ask again. If the server cannot say, go by what this browser remembers.
    getFeedbackSubmitted().then((submitted) => {
      if (submitted === true) {
        writeFeedbackState(localStorage, uid, { status: "submitted", at: Date.now(), fromServer: true });
        return;
      }
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        setPreview(false);
        setOpen(true);
        trackEvent("feedback_popup_shown", { receipts: savedCount });
      }, SHOW_DELAY_MS);
    });
  }, [getSavedCount]);

  const close = useCallback(() => {
    setOpen(false);
    if (!preview) {
      const state = readFeedbackState(localStorage, userId());
      // Closing without answering counts as "not now": asked again after a while, a couple of times at most.
      if (!state || state.status !== "submitted") {
        const count = dismissalCount(state) + 1;
        trackEvent("feedback_dismissed", { times: count });
        writeFeedbackState(localStorage, userId(), { status: "dismissed", at: Date.now(), count });
      }
    }
  }, [preview]);

  const submit = useCallback(
    async ({ rating, message }) => {
      if (preview) return;
      const payload = buildFeedbackPayload({ rating, message, receiptCount: countRef.current || getSavedCount() });
      trackEvent("feedback_submitted", { rating, has_message: !!String(message || "").trim() });
      writeFeedbackState(localStorage, userId(), { status: "submitted", rating, at: Date.now() });
      await submitFeedback(payload);
    },
    [preview, getSavedCount],
  );

  return { modalProps: { isOpen: open, onClose: close, onSubmit: submit, preview }, onReceiptAdded };
}
