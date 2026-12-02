// Is this receipt synced to QuickBooks according to the SERVER (so it also shows on another
// browser, and on the mobile apps)? The receipt endpoints are to return quickbooks_linked
// ("1" / "0"); this reads it, and accepts a couple of other spellings.
export function isServerQuickbooksLinked(receipt) {
  if (!receipt) return false;
  const v = receipt.quickbooks_linked ?? receipt.is_quickbooks_linked ?? receipt.quickbooksSynced ?? receipt.quickbooks_synced;
  return v === true || v === 1 || v === "1" || v === "true" || v === "yes";
}
