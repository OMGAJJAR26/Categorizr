// Which Gmail-imported receipts wait in the "Receipts to Review" section (like the mobile app).
//
// An Auto-Imported receipt (the API sends `is_auto_imported`) needs review until the user opens
// and saves it, which sets `is_verify` to "1" (the same rule the other receipts in that section
// follow). A missing `is_verify` counts as not reviewed yet.
// `enabled` is the feature flag, so production keeps its current list.

export const isPendingAutoImport = (receipt, enabled) =>
  !!enabled && receipt?.is_auto_imported === true && String(receipt?.is_verify ?? "0") !== "1";
