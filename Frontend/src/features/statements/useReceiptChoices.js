import { useEffect, useMemo, useRef, useState } from "react";
import { getReceiptsFrom } from "./receiptChoicesApi";
import { findReceiptChoices, receiptWindowStart } from "./statementsModel";

/**
 * The receipts that could belong to a Needs Review line.
 *
 * The receipts the app already has in memory (the main receipts list) are used first, so nothing
 * is downloaded. The server is asked (getreceiptfromdatev1, from 4 days before the line's date
 * onward) only when the list isn't ready yet, or when the user asks to look again.
 *
 * @param {object} memory { receipts, ready, excludeIds }: the app's receipts, whether they are
 *   loaded, and receipt ids already linked to lines on this screen.
 */
export const useReceiptChoices = (line, account, memory) => {
  const { receipts: memoryReceipts, ready: memoryReady, excludeIds } = memory;
  const [forceServer, setForceServer] = useState(false);
  const [server, setServer] = useState({ status: "loading", choices: [], error: null });
  const [reloadKey, setReloadKey] = useState(0);

  const last4 = account?.card?.last4;
  const cardType = account?.card?.type;
  const askServer = Boolean(last4) && (forceServer || !memoryReady);
  // The screen builds new line/account objects whenever other data refreshes. Only the values
  // below should start a new lookup, otherwise the panel would ask the server again and again.
  const latest = useRef({ line, account, excludeIds });
  latest.current = { line, account, excludeIds };

  const fromMemory = useMemo(
    () => (!last4 || askServer ? [] : findReceiptChoices({ line, account, receipts: memoryReceipts, excludeIds })),
    [last4, askServer, line, account, memoryReceipts, excludeIds]
  );

  useEffect(() => {
    if (!askServer) return undefined;
    const controller = new AbortController();
    setServer({ status: "loading", choices: [], error: null });
    getReceiptsFrom(receiptWindowStart(latest.current.line.date), { signal: controller.signal })
      .then((receipts) => {
        const { line: currentLine, account: currentAccount, excludeIds: used } = latest.current;
        setServer({
          status: "ready",
          choices: findReceiptChoices({ line: currentLine, account: currentAccount, receipts, excludeIds: used }),
          error: null,
        });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setServer({ status: "error", choices: [], error });
      });
    return () => controller.abort();
  }, [askServer, line.id, line.date, line.amount, account?.id, cardType, reloadKey]);

  const actions = { reload: () => setReloadKey((n) => n + 1), checkServer: () => setForceServer(true) };
  if (!last4) return { status: "ready", choices: [], error: null, source: "none", ...actions };
  if (!askServer) return { status: "ready", choices: fromMemory, error: null, source: "memory", ...actions };
  return { ...server, source: "server", ...actions };
};
