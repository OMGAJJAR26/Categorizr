import { useCallback, useEffect, useMemo, useState } from "react";
import { useData } from "../../context/DataContext";
import { getAllTransactions, getStatements } from "./statementsApi";
import { lineFromRow } from "./statementsModel";

/**
 * Loads one payment method's ledger: its statements and every transaction line (all years).
 * Reads only. `lines` carry the linked receipt from the receipts the app already has.
 */
export const useLedger = (paymentId) => {
  const { receipts } = useData();
  const [state, setState] = useState({ status: "loading", statements: [], rows: [], truncated: false, error: null });
  // Bumped to load again, for the retry button and after a link change.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!paymentId) return undefined;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    setState((prev) => ({ ...prev, status: prev.rows.length ? "refreshing" : "loading", error: null }));
    Promise.all([getStatements(paymentId, options), getAllTransactions(paymentId, options)])
      .then(([statements, { rows, truncated }]) => {
        setState({ status: "ready", statements: statements || [], rows, truncated, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState((prev) => ({ ...prev, status: "error", error }));
      });
    return () => controller.abort();
  }, [paymentId, reloadKey]);

  const receiptsById = useMemo(() => new Map((receipts || []).map((r) => [String(r.id), r])), [receipts]);
  const lines = useMemo(
    () => state.rows.map((row) => lineFromRow(row, receiptsById)).sort((a, b) => b.date.localeCompare(a.date)),
    [state.rows, receiptsById]
  );

  const reload = useCallback(() => setReloadKey((n) => n + 1), []);
  /** Replaces one line with the row the server sent back after a link or unlink. */
  const applyRow = useCallback((row) => {
    setState((prev) => ({ ...prev, rows: prev.rows.map((r) => (String(r.id) === String(row.id) ? row : r)) }));
  }, []);

  return { ...state, lines, reload, applyRow };
};
