import { useState } from "react";
import MerchantAvatar from "../MerchantAvatar";
import SimpleAlertModal from "../SimpleAlertModal";
import RowSelectCheckbox from "./RowSelectCheckbox";
import { formatReceiptDate } from "../../utils/receiptDate";
import { REVIEW_ROW, blankPaymentText, getReceiptLabels } from "../../features/receiptLabels/receiptLabels";
import { slideInProps } from "../../features/receiptLabels/freshImports";

// A receipt in the "Receipts to Review" section on a phone: the mobile app's card.
// Needs Review pill top-left, cloud top-right, logo (or letter) on the left, merchant / category /
// type in the middle, amount / date / card on the right. Tap the card to open the receipt.

const PILL = "bg-slate-500 text-slate-50 text-[13px] font-medium leading-none px-2.5 py-[3px] rounded-full";

// The app shows the date without the year; the year is added only for another year, because this
// section can hold receipts from several years.
const shortDate = (receipt) => {
  const full = formatReceiptDate(receipt);
  return String(full).replace(/,\s*(\d{4})$/, (match, year) => (Number(year) === new Date().getFullYear() ? "" : match));
};

const ReviewReceiptCard = ({
  receipt,
  getPaymentLogo,
  getPaymentDisplay,
  onViewClick,
  formatCurrency,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
}) => {
  const [showCloudPopup, setShowCloudPopup] = useState(false);
  const labels = getReceiptLabels(receipt);
  // After a Gmail scan, a new Auto-Imported receipt slides in the first time the list shows it.
  const fresh = slideInProps(receipt, labels.autoImported);

  const type = receipt.receipt_category == 0 ? "Personal" : receipt.receipt_category == 1 ? "Business" : "";
  const merchant = receipt.storeName || receipt.merchant || "—";
  const paymentDisplay = getPaymentDisplay(receipt);
  const hasPayment = paymentDisplay && paymentDisplay !== "-" && paymentDisplay !== "—";
  const last4 = hasPayment ? String(paymentDisplay).match(/\*\s*(\d+)\s*$/) : null;
  const logo = hasPayment ? getPaymentLogo(receipt) : null;
  const negative = Number(receipt.purchasePrice) < 0;

  const open = () => (selectionMode ? onToggleSelect?.() : onViewClick?.());

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        className={`md:hidden flex flex-col gap-1 rounded-lg px-2.5 pt-1.5 pb-2 cursor-pointer ${REVIEW_ROW} ${fresh.className || ""}`}
        style={fresh.style}
        onAnimationEnd={fresh.onAnimationEnd}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <RowSelectCheckbox selectionMode={selectionMode} isSelected={isSelected} onToggleSelect={onToggleSelect} />
            <span className={PILL}>{labels.autoImported ? "Needs Review - Auto-Imported" : "Needs Review"}</span>
            {(receipt.badgeStatus === "both" || receipt.badgeStatus === "forwarded") && (
              <span className="bg-white text-green-500 text-xs font-semibold px-2 py-1 rounded-full border border-green-500">
                Forwarded
              </span>
            )}
            {(receipt.badgeStatus === "both" || receipt.badgeStatus === "received") && (
              <span className="bg-white text-blue-500 text-xs font-semibold px-2 py-1 rounded-full border border-blue-500">
                Received
              </span>
            )}
            {receipt.quickbooksLinked && (
              <span className="bg-white text-emerald-600 text-xs font-semibold px-2 py-1 rounded-full border border-emerald-500">
                QuickBooks
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowCloudPopup(true);
            }}
            className="flex-shrink-0 hover:opacity-70 transition-opacity !p-0 !m-0 !min-h-0 !min-w-0"
            title="Backed up to cloud"
          >
            <img src="/cloudsave.svg" alt="Cloud saved" className="w-5 h-5 object-contain" />
          </button>
        </div>

        <div className="flex items-stretch gap-2.5">
          <div className="w-[58px] h-[58px] shrink-0 bg-white rounded flex items-center justify-center overflow-hidden p-0.5">
            <MerchantAvatar
              name={receipt.storeName || receipt.merchant}
              explicitUrl={receipt.store_image}
              className="w-full h-full"
              letterClassName="bg-white text-[#2F80ED]"
              letterSize="text-3xl"
            />
          </div>

          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <div className="font-medium text-gray-900 text-[17px] leading-[1.15] break-words">{merchant}</div>
            <div className="text-[16px] leading-[1.15] text-gray-900 truncate min-h-0">{receipt.expense_type || ""}</div>
            <div className="text-[16px] leading-[1.15] text-gray-400 min-h-0">{type}</div>
          </div>

          <div className="shrink-0 flex flex-col items-end justify-between text-right">
            <div className={`font-medium text-[17px] leading-[1.15] ${negative ? "text-red-600" : "text-gray-900"}`}>
              {formatCurrency(receipt.purchasePrice || 0)}
            </div>
            <div className="text-[16px] leading-[1.15] text-gray-900">{shortDate(receipt)}</div>
            <div className="flex items-center justify-end gap-1.5 whitespace-nowrap text-[16px] leading-[1.15] text-gray-900 min-h-0">
              {hasPayment ? (
                <>
                  {logo && (
                    <img
                      src={logo}
                      alt="Payment logo"
                      className="w-9 h-5 object-contain shrink-0"
                      onError={(e) => { e.target.style.display = "none"; }}
                    />
                  )}
                  <span>{last4 ? `*${last4[1]}` : paymentDisplay}</span>
                </>
              ) : (
                <span className="text-gray-500">{blankPaymentText(labels, "")}</span>
              )}
            </div>
          </div>
        </div>
      </div>
      {showCloudPopup && (
        <SimpleAlertModal
          message="Your information has been backed up to the cloud"
          onClose={() => setShowCloudPopup(false)}
        />
      )}
    </>
  );
};

export default ReviewReceiptCard;
