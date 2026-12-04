import { RefreshCw } from "lucide-react";
import { isServerQuickbooksLinked } from "../utils/quickbooksLinked";

// The green "QuickBooks" badge (same look as on the mobile apps).
export const QuickBooksBadge = ({ className = "" }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full bg-[#2ca01c] px-2.5 py-1 text-xs font-bold leading-none text-white ${className}`}
    title="Synced with QuickBooks"
  >
    QuickBooks
    <RefreshCw size={12} strokeWidth={3} aria-hidden="true" />
  </span>
);

// The badges on a receipt, left to right: Needs Review (or "Needs Review - Auto-Imported" for a
// receipt added from Gmail; eReceipts by email and multi-receipt uploads stay plain "Needs Review"), New, Forwarded, Received and then
// QuickBooks, which is always last (to the right of Forwarded / Received when those show).
const ReceiptBadges = ({ receipt, isToBeVerified = false, isNewForwarded = false, className = "mb-2" }) => {
  const status = receipt.badgeStatus;
  const isQuickbooksLinked = !!receipt.quickbooksLinked || isServerQuickbooksLinked(receipt);

  if (!status && !isQuickbooksLinked && !isToBeVerified && !isNewForwarded) return null;

  return (
    <div className={`flex gap-1 flex-wrap items-center ${className}`}>
      {isToBeVerified && (
        <span className="bg-slate-500 text-slate-50 text-xs font-bold px-3 py-1 rounded-full tracking-wide">
          {receipt.gmailImported ? "Needs Review - Auto-Imported" : "Needs Review"}
        </span>
      )}
      {isNewForwarded && (
        <span className="bg-blue-50 text-blue-600 text-xs font-bold px-2 py-1 rounded-full border border-blue-400 uppercase tracking-wide">
          New
        </span>
      )}
      {(status === "both" || status === "forwarded") && (
        <span className="bg-white text-green-500 text-xs font-semibold px-2 py-1 rounded-full border border-green-500">
          Forwarded
        </span>
      )}
      {(status === "both" || status === "received") && (
        <span className="bg-white text-blue-500 text-xs font-semibold px-2 py-1 rounded-full border border-blue-500">
          Received
        </span>
      )}
      {isQuickbooksLinked && <QuickBooksBadge />}
    </div>
  );
};

export default ReceiptBadges;
