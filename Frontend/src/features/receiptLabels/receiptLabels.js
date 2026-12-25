// Labels for the Main Receipts list that come from the Gmail import and bank statement features.
//
// - Statement ✓ is real: the API sends `fk_transaction_id` on every receipt (above 0 = the
//   receipt is linked to a statement line).
// - Auto-Imported is real: the API sends `is_auto_imported` (true = the daily Gmail sync imported
//   the receipt, or the Scan button on the Email Import page; both put it in Needs Review).
//   Both labels only show where the feature flag is on.
// - The payment-method fill is NOT in the API docs yet, so it only shows in demo mode.

import { NEW_FEATURES_ENABLED } from "../featureFlags";

const DEMO_KEY = "categorizr_demo_labels";
const DEMO_PAYMENT = "Visa *3777";

// Demo mode: development builds only (never in production), switched on by opening the
// receipts page with ?demoLabels=1 and off with ?demoLabels=0. It marks some of the
// receipts shown with made-up labels so the new look can be seen.
const demoModeOn = () => {
  if (!import.meta.env.DEV) return false;
  try {
    const flag = new URLSearchParams(window.location.search).get("demoLabels");
    if (flag === "1") localStorage.setItem(DEMO_KEY, "1");
    if (flag === "0") localStorage.removeItem(DEMO_KEY);
    return localStorage.getItem(DEMO_KEY) === "1";
  } catch {
    return false;
  }
};

// Behind the same feature flag as the Statements screens, so production shows nothing new yet.
const isLinkedToStatement = (receipt) => NEW_FEATURES_ENABLED && Number(receipt.fk_transaction_id) > 0;
const isImportedFromGmail = (receipt) => NEW_FEATURES_ENABLED && receipt.is_auto_imported === true;

const demoBucket = (id) => [...String(id)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 4;

/** { autoImported, statementMatched, paymentFill } for one receipt. */
export const getReceiptLabels = (receipt) => {
  if (demoModeOn()) {
    const bucket = demoBucket(receipt.id);
    return {
      autoImported: bucket === 0 || isImportedFromGmail(receipt),
      statementMatched: bucket === 1 || isLinkedToStatement(receipt),
      paymentFill: bucket === 1 ? DEMO_PAYMENT : "",
    };
  }
  return {
    autoImported: isImportedFromGmail(receipt),
    statementMatched: isLinkedToStatement(receipt),
    paymentFill: "",
  };
};

// Row look for Gmail imports: the mockup's darker grey fill and thin slate border.
export const AUTO_IMPORTED_ROW = "border-[#64748B] bg-[#E2E8F0]";

// Colour of a payment method that came from the statement.
export const FILLED_PAYMENT_TEXT = "text-[#0F5F55]";

// What a receipt without a payment method shows. Gmail imports say where they came from instead.
export const blankPaymentText = (labels) => (labels.autoImported ? "from Gmail" : "No payment method");

const isBlankPayment = (display) => !display || display === "-" || display === "—";

/** A matched receipt with no payment method shows the card from the statement. */
export const withPaymentFill = (paymentDisplay, labels) =>
  labels.statementMatched && labels.paymentFill && isBlankPayment(paymentDisplay)
    ? labels.paymentFill
    : paymentDisplay;
