import { useEffect, useRef, useState } from "react";
import { getReceiptsFrom } from "./receiptChoicesApi";
import { findReceiptChoices, receiptWindowStart } from "./statementsModel";

/** The receipts that could belong to a Needs Review line, loaded when the panel opens. */
export const useReceiptChoices = (line, account) => {
  const [state, setState] = useState({ status: "loading", choices: [], error: null });
  const [reloadKey, setReloadKey] = useState(0);
  // The screen builds new line/account objects whenever other data refreshes. Only the values
  // below should start a new lookup, otherwise the panel would ask the server again and again.
  const latest = useRef({ line, account });
  latest.current = { line, account };
  const last4 = account?.card?.last4;
  const cardType = account?.card?.type;

  useEffect(() => {
    const { line: currentLine, account: currentAccount } = latest.current;
    // Nothing to ask the server when the card has no number: nothing could be matched.
    if (!last4) {
      setState({ status: "ready", choices: [], error: null });
      return undefined;
    }
    const controller = new AbortController();
    setState({ status: "loading", choices: [], error: null });
    getReceiptsFrom(receiptWindowStart(currentLine.date), { signal: controller.signal })
      .then((receipts) => {
        setState({ status: "ready", choices: findReceiptChoices({ line: currentLine, account: currentAccount, receipts }), error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: "error", choices: [], error });
      });
    return () => controller.abort();
  }, [line.id, line.date, line.amount, account?.id, last4, cardType, reloadKey]);

  return { ...state, reload: () => setReloadKey((n) => n + 1) };
};
