import { Percent } from "lucide-react";
import { taxDimension } from "../../utils/periodStats";
import SummaryCardV2 from "./SummaryCardV2";

// One tax type at a time: the tax collected this period against the same period last year.
const TaxTypeCard = ({ receipts, taxTypes, formatCurrency }) => (
  <SummaryCardV2
    cardId="tax"
    label="Tax Type"
    shortLabel="Tax"
    receipts={receipts}
    entities={taxTypes}
    dimension={taxDimension}
    formatCurrency={formatCurrency}
    controls="segmented"
    theme={{ surface: "#f5f3fc", accent: "#3730a3", yoyOn: "#c7c2f5" }}
    renderIdentity={() => (
      <span aria-hidden="true" className="shrink-0 w-14 h-14 rounded-2xl bg-white text-[#3730a3] inline-flex items-center justify-center shadow-sm">
        <Percent size={26} />
      </span>
    )}
  />
);

export default TaxTypeCard;
