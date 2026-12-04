import { useEffect, useRef } from "react";
import { useData } from "../context/DataContext";
import { fetchGmailAttachment, getGmailState, markGmailSeen, scanGmail } from "../api/gmailClient";
import { isAlreadyInList } from "../utils/gmailImported";
import { trackEvent } from "../utils/analytics";

// Brings receipts from the user's Gmail into the app, once Gmail is connected.
//
// The page reads Gmail itself (api/gmailClient.js) and turns every receipt email into a draft
// receipt in "Needs Review", marked as imported from Gmail. It runs when the home page opens,
// every 2 minutes while the page is open, when the tab is shown again, and on "Check now".
// A receipt that is already in the list (same shop, day and amount) is not added again.
//
// Google only lets a page read Gmail with a token that lasts about an hour, and it may need the
// user to click to renew it. When it does, `cat:gmail-needs-auth` is announced and the home page
// offers a "Check Gmail" button; its click comes back here as `cat:gmail-scan-now`.
//
// `onImported(count)` lets the page tell the user; `onRevoked()` is called when the user removed
// the access in their Google account.
const EVERY_MS = 2 * 60 * 1000;
const FIRST_DELAY_MS = 4000; // let the receipt list load first, so duplicates can be spotted

export const announceGmailNeedsAuth = (needs) => window.dispatchEvent(new CustomEvent("cat:gmail-needs-auth", { detail: !!needs }));

export function useGmailAutoImport({ onImported, onRevoked } = {}) {
  const { receipts, addGmailDraft, finishGmailImport, applyGmailImportedIds } = useData();
  // Always read the latest values from inside the long-lived timers.
  const live = useRef({});
  live.current = { receipts, addGmailDraft, finishGmailImport, applyGmailImportedIds, onImported, onRevoked };
  const busy = useRef(false);
  const lastRun = useRef(0);
  // Google needs a tap to renew access: stop trying on our own until the user taps, so the browser
  // is not asked to open a blocked sign-in window every 2 minutes.
  const needsTap = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const run = async ({ force = false, interactive = false } = {}) => {
      if (busy.current || !localStorage.getItem("token")) return;
      if (needsTap.current && !interactive) return;
      const state = getGmailState();
      if (!state.configured || !state.connected) return;
      busy.current = true;
      lastRun.current = Date.now();
      try {
        const result = await scanGmail({ force, interactive });
        if (cancelled) return;
        if (result.needsAuth) {
          needsTap.current = true;
          announceGmailNeedsAuth(true);
          return;
        }
        needsTap.current = false;
        announceGmailNeedsAuth(false);
        if (result.error === "access_removed") {
          live.current.onRevoked?.();
          return;
        }
        if (!result.ok || !result.items.length) return;

        const added = [];
        const done = []; // email ids that were handled (added, or already in the list)
        const seen = []; // items added in this batch, to catch the same receipt twice
        let attached = 0; // receipts that got the email's attachment
        for (const item of result.items) {
          if (cancelled) break;
          if (isAlreadyInList(item, live.current.receipts) || isAlreadyInList(item, seen)) {
            done.push(item.messageId); // already there: remember it, add nothing
            continue;
          }
          // The receipt file in the email (PDF or picture) goes with the receipt.
          const file = item.attachment ? await fetchGmailAttachment(item) : null;
          const created = await live.current.addGmailDraft(item, { file });
          if (!created.ok) continue; // left unmarked: tried again on the next check
          if (created.attached) attached += 1;
          done.push(item.messageId);
          if (created.id) added.push(created.id);
          seen.push({ storeName: item.merchant, purchasePrice: item.total, product_date: item.date });
        }
        if (done.length) markGmailSeen(done);
        if (seen.length) {
          if (added.length) live.current.applyGmailImportedIds(added);
          await live.current.finishGmailImport({ attached: attached > 0 });
          trackEvent("gmail_receipts_imported", { count: seen.length, attachments: attached });
          live.current.onImported?.(seen.length);
        }
      } finally {
        busy.current = false;
      }
    };

    const first = setTimeout(() => run(), FIRST_DELAY_MS);
    const every = setInterval(() => {
      if (document.visibilityState === "visible") run();
    }, EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastRun.current > EVERY_MS) run();
    };
    const onCheckNow = () => run({ force: true, interactive: true });
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("cat:gmail-scan-now", onCheckNow);

    return () => {
      cancelled = true;
      clearTimeout(first);
      clearInterval(every);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("cat:gmail-scan-now", onCheckNow);
    };
  }, []);
}
