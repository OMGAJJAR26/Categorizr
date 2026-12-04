// Receipts that were added automatically from the user's Gmail.
//
// The server remembers which receipt ids came from Gmail (GET .../gmail/imported-receipts). A
// copy is kept on this device, per user, so the "Needs Review - Auto-Imported" badge is right
// the moment the list loads, before the server has answered.
//
// Also here: the rule that stops the same purchase being added twice.

import { normalizeMerchantKey } from "./merchantListUtils.js";

const key = () => `cat_gmail_imported_${localStorage.getItem("fk_user_id") || "anon"}`;

export const loadGmailImportedIds = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key()) || "[]");
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

// Adds ids to what is stored and returns the full list.
export const saveGmailImportedIds = (ids = []) => {
  const merged = Array.from(new Set([...loadGmailImportedIds(), ...ids.map(String)])).filter((id) => id && id !== "0");
  try {
    localStorage.setItem(key(), JSON.stringify(merged));
  } catch {
    /* storage unavailable: the badge then waits for the server answer */
  }
  return merged;
};

// Is this receipt, as the Node service found it, already in the user's list? Same shop, same
// calendar day (UTC, like every receipt date in the app) and same amount.
// item: { merchant, total, date (unix seconds) }
// "Home Depot", "home-depot" and "Home Depot Inc." style differences should not hide a duplicate.
const loose = (name) => normalizeMerchantKey(name).replace(/[^a-z0-9]/g, "");

export function isAlreadyInList(item, receipts) {
  const merchant = loose(item?.merchant);
  const cents = Math.round(parseFloat(item?.total) * 100);
  const when = new Date(Number(item?.date) * 1000);
  if (!merchant || !Number.isFinite(cents) || Number.isNaN(when.getTime())) return false;
  const day = when.toISOString().slice(0, 10);
  return (receipts || []).some((r) => {
    const unix = Number(r?.product_date);
    if (!Number.isFinite(unix) || unix < 1000000) return false;
    if (new Date(unix * 1000).toISOString().slice(0, 10) !== day) return false;
    const price = Math.round(parseFloat(r?.purchasePrice ?? r?.purchase_price) * 100);
    if (price !== cents) return false;
    return loose(r?.storeName ?? r?.store_name) === merchant;
  });
}
