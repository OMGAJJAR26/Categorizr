import { categoryDimension } from "../../utils/periodStats";
import CategoryChip from "./CategoryChip";
import SummaryCardV2 from "./SummaryCardV2";

// One expense category at a time, with an icon picked from its name (see utils/categoryIcons.js)
// and the Month / Quarter / Year tabs.
const ExpenseCategoryCard = ({ receipts, categories, formatCurrency }) => (
  <SummaryCardV2
    cardId="category"
    label="Expense Category"
    receipts={receipts}
    entities={categories}
    dimension={categoryDimension}
    formatCurrency={formatCurrency}
    controls="tabs"
    theme={{ surface: "#f2f9f4", accent: "#226b47", yoyOn: "#9be7bd" }}
    renderIdentity={(category) => <CategoryChip key={category.key} name={category.name} />}
  />
);

export default ExpenseCategoryCard;
