// Label for the Main Receipts list that comes from the Gmail import.
//
// Auto-Imported is real: the API sends `is_auto_imported` (true = the daily Gmail sync imported
// the receipt, or the Scan button on the Email Import page; both put it in Needs Review).
// It only shows where the feature flag is on, so production shows nothing new.

import { NEW_FEATURES_ENABLED } from "../featureFlags";
import { isPendingAutoImport } from "./pendingReview";

/** { autoImported } for one receipt. */
export const getReceiptLabels = (receipt) => ({
  autoImported: NEW_FEATURES_ENABLED && receipt.is_auto_imported === true,
});

// Row look for Gmail imports: the design's darker grey fill and thin slate border.
export const AUTO_IMPORTED_ROW = "border-[#64748B] bg-[#E2E8F0]";

// What a receipt without a payment method shows. A Gmail import says where it came from;
// every other receipt keeps the text it showed before (`fallback`).
export const blankPaymentText = (labels, fallback) => (labels.autoImported ? "from Gmail" : fallback);

/** True for an Auto-Imported receipt that still waits in the "Receipts to Review" section. */
export const isAutoImportedPendingReview = (receipt) => isPendingAutoImport(receipt, NEW_FEATURES_ENABLED);

// Row look for every receipt in the "Receipts to Review" section: the mobile app's light grey
// card with a slate border.
export const REVIEW_ROW = "border-[1.5px] border-[#64748B] bg-[#F1F5F8]";
