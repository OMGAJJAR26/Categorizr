import { Camera } from "lucide-react";
// Same illustration as the iOS empty state (camera + receipt on a light-blue circle).
import receiptIllustration from "../../assets/empty-state-illustration.png";

/**
 * Empty state for the Receipts page — shown only when the user has zero receipts.
 * Search, filters and the list toolbar are hidden by the parent in this state.
 * Layout and copy follow the iOS empty state; on the WebApp receipts are uploaded
 * (not photographed), so the copy says "Upload" / "Click" rather than "Snap" / "Tap".
 */
const ReceiptsEmptyState = ({ onUpload }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-12 sm:py-16">
      {/* Hero illustration */}
      <img
        src={receiptIllustration}
        alt=""
        aria-hidden="true"
        className="w-44 sm:w-52 select-none"
        draggable="false"
      />

      <h3 className="mt-6 text-xl sm:text-2xl font-bold text-gray-900">
        No receipts yet
      </h3>
      <p className="mt-2 max-w-sm text-sm sm:text-base text-gray-500 leading-relaxed">
        Upload a receipt and we&rsquo;ll{" "}
        <span className="font-semibold text-green-600">auto-extract</span>{" "}
        dates, merchants and totals.
      </p>

      <p className="mt-6 max-w-sm text-sm text-gray-600">
        Click here to upload your first receipt &ndash; it only takes{" "}
        <em className="whitespace-nowrap">5 seconds</em>
      </p>

      {/* Green camera button, as on iOS */}
      <button
        type="button"
        onClick={onUpload}
        className="mt-4 w-16 h-16 rounded-full bg-green-600 text-white flex items-center justify-center shadow-md transition-all hover:bg-green-700 hover:shadow-lg active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2"
        aria-label="Upload a receipt"
        title="Upload a receipt"
      >
        <Camera className="w-8 h-8" aria-hidden="true" />
      </button>
    </div>
  );
};

export default ReceiptsEmptyState;
