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

// Line statuses that still need the user to do something.
const UNRECONCILED = ["review", "missing", "refund"];

export const countUnreconciled = (transactions, accountId) =>
  transactions.filter((t) => t.accountId === accountId && UNRECONCILED.includes(t.status)).length;
