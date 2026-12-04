import { useEffect, useRef } from "react";
import { useData } from "../context/DataContext";
import {
  confirmGmailImport,
  getGmailImportedIds,
  getGmailStatus,
  releaseGmailClaim,
  scanGmail,
} from "../api/gmailApi";
import { isAlreadyInList } from "../utils/gmailImported";
import { trackEvent } from "../utils/analytics";

// Brings receipts from the user's Gmail into the app, once Gmail is connected.
//
// The Node service finds receipt emails (and reserves each one so it is handed out only once);
// this hook turns every one into a draft receipt in "Needs Review". It runs when the home page
// opens, every 10 minutes while the page is open, when the tab is shown again, and when the user
// presses "Check for new receipts now" in Integrations. A receipt that is already in the list
// (same shop, day and amount) is not added again.
//
// `onImported(count)` lets the page tell the user; `onRevoked()` is called when Google says the
// access was withdrawn.
const EVERY_MS = 10 * 60 * 1000;
const FIRST_DELAY_MS = 4000; // let the receipt list load first, so duplicates can be spotted

export function useGmailAutoImport({ onImported, onRevoked } = {}) {
  const { receipts, addGmailDraft, applyGmailImportedIds, silentRefreshData } = useData();
  // Always read the latest values from inside the long-lived timers.
  const live = useRef({});
  live.current = { receipts, addGmailDraft, applyGmailImportedIds, silentRefreshData, onImported, onRevoked };
  const busy = useRef(false);
  const lastRun = useRef(0);

  useEffect(() => {
    let cancelled = false;

    const run = async ({ force = false } = {}) => {
      if (busy.current || !localStorage.getItem("token")) return;
      busy.current = true;
      lastRun.current = Date.now();
      try {
        const status = await getGmailStatus();
        if (cancelled || !status.connected) return;

        // Badge data first, so receipts imported earlier (maybe on another device) are marked.
        getGmailImportedIds().then((ids) => {
          if (!cancelled && ids.length) live.current.applyGmailImportedIds(ids);
        });

        const result = await scanGmail({ force });
        if (result.revoked) {
          live.current.onRevoked?.();
          return;
        }
        if (!result.ok || !result.items.length) return;

        const added = [];
        const seen = []; // items added in this batch, to catch the same receipt twice
        for (const item of result.items) {
          if (cancelled) break;
          if (isAlreadyInList(item, live.current.receipts) || isAlreadyInList(item, seen)) {
            await confirmGmailImport(item.claimId, "0"); // already there: remember it, add nothing
            continue;
          }
          const created = await live.current.addGmailDraft(item);
          if (!created.ok) {
            await releaseGmailClaim(item.claimId); // try again on the next check
            continue;
          }
          await confirmGmailImport(item.claimId, created.id || "0");
          if (created.id) added.push(created.id);
          seen.push({ storeName: item.merchant, purchasePrice: item.total, product_date: item.date });
        }
        if (seen.length) {
          if (added.length) live.current.applyGmailImportedIds(added);
          await live.current.silentRefreshData(0);
          trackEvent("gmail_receipts_imported", { count: seen.length });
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
    const onCheckNow = () => run({ force: true });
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
