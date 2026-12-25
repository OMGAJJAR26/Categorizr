import { useCallback, useEffect, useRef, useState } from "react";
import { getScanStatus, startScan } from "./gmailSyncApi";
import { isScanFailed, isScanFinished, isScanRunning } from "./scanModel";

const POLL_MS = 2500; // the API asks for a check every 2 to 3 seconds
const MAX_POLL_FAILURES = 3;

/**
 * The scan of one Gmail account: start it, follow its progress, keep its result.
 *   phase: "idle" | "starting" | "running" | "finished" | "failed"
 *   scan:  the latest scan reply (also set while idle when an earlier scan exists)
 */
export const useGmailScan = (gmailEmail, { onDone } = {}) => {
  const [state, setState] = useState({ phase: "idle", scan: null, error: null });
  const alive = useRef(true);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const apply = useCallback((scan) => {
    if (!alive.current) return;
    if (isScanRunning(scan)) setState({ phase: "running", scan, error: null });
    else if (isScanFailed(scan)) setState({ phase: "failed", scan, error: null });
    else setState({ phase: isScanFinished(scan) ? "finished" : "idle", scan, error: null });
  }, []);

  // When the page opens, pick up the account's latest scan: one still running carries on,
  // a finished one (maybe from the daily import) is shown as the last result. Read-only.
  useEffect(() => {
    const controller = new AbortController();
    getScanStatus({ gmailEmail }, { signal: controller.signal })
      .then((scan) => {
        if (!scan.has_scan) return;
        if (isScanRunning(scan)) apply(scan);
        else setState({ phase: "idle", scan, error: null });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [gmailEmail, apply]);

  // While a scan is running, ask for its progress every few seconds.
  const runningId = state.phase === "running" ? state.scan?.scan_id : null;
  useEffect(() => {
    if (runningId == null) return undefined;
    let timer;
    let failures = 0;
    const controller = new AbortController();
    const tick = async () => {
      try {
        const scan = await getScanStatus({ scanId: runningId }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        failures = 0;
        apply(scan);
        if (isScanRunning(scan)) timer = setTimeout(tick, POLL_MS);
        else onDoneRef.current?.(scan);
      } catch (error) {
        if (controller.signal.aborted) return;
        failures += 1;
        if (failures >= MAX_POLL_FAILURES) {
          setState((s) => ({ phase: "idle", scan: s.scan, error }));
        } else {
          timer = setTimeout(tick, POLL_MS);
        }
      }
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [runningId, apply]);

  const start = useCallback(async () => {
    setState((s) => ({ phase: "starting", scan: s.scan, error: null }));
    try {
      const scan = await startScan(gmailEmail);
      apply(scan);
      if (!isScanRunning(scan)) onDoneRef.current?.(scan);
    } catch (error) {
      if (alive.current) setState((s) => ({ phase: "idle", scan: s.scan, error }));
    }
  }, [gmailEmail, apply]);

  return { ...state, start };
};
