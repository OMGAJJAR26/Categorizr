// In-memory state for the Statements screens, seeded from the mock file, so a change
// on one screen shows on the others. Resets on page reload. When the backend is ready,
// load and save through the API here; the screens don't need to change.
import { useSyncExternalStore } from "react";
import { mockAccounts, mockTransactions } from "../../mocks/statementsMock";

let state = { accounts: mockAccounts, transactions: mockTransactions };
const listeners = new Set();

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getState = () => state;

export const useStatements = () => useSyncExternalStore(subscribe, getState);

const updateLine = (lineId, change) => {
  state = {
    ...state,
    transactions: state.transactions.map((t) => (t.id === lineId ? { ...t, ...change(t) } : t)),
  };
  listeners.forEach((listener) => listener());
};

// The suggested receipt is right: the line is matched, and a blank payment method
// on the receipt is filled in with the account it was paid from.
export const confirmMatch = (lineId) =>
  updateLine(lineId, (t) => {
    const account = state.accounts.find((a) => a.id === t.accountId);
    return {
      status: "matched",
      suggestedReceipt: {
        ...t.suggestedReceipt,
        paymentMethod: t.suggestedReceipt.paymentMethod || account.name,
      },
    };
  });

// A receipt was created from the line: it is matched, with the chosen category.
export const addReceiptForLine = (lineId, { category }) =>
  updateLine(lineId, () => ({ status: "matched", category }));

// The suggested receipt is wrong: drop it, so the line needs a receipt again.
export const rejectMatch = (lineId) =>
  updateLine(lineId, () => ({ status: "missing", suggestedReceipt: undefined, matchReason: undefined }));

// Line statuses that still need the user to do something.
const UNRECONCILED = ["review", "missing", "refund"];

export const countUnreconciled = (transactions, accountId) =>
  transactions.filter((t) => t.accountId === accountId && UNRECONCILED.includes(t.status)).length;
