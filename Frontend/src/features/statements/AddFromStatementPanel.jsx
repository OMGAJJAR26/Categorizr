import { useId, useRef, useState } from "react";
import { Image, Lock, X } from "lucide-react";
import { mockExpenseCategories } from "../../mocks/statementsMock";
import { useCurrency } from "../../context/CurrencyContext";
import SidePanel from "./SidePanel";
import { formatStatementDate } from "./format";

const Row = ({ label, children }) => (
  <div className="flex items-center justify-between gap-4 border-b border-slate-200 py-3 last:border-b-0">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="text-sm font-semibold text-slate-900 text-right break-words">{children}</span>
  </div>
);

// Creates a receipt for a statement line. The date, merchant, total and payment
// method come from the line; only the category (and an optional photo) are chosen.
const AddFromStatementPanel = ({ line, accountName, onSave, onClose }) => {
  const { formatCurrency } = useCurrency();
  const [category, setCategory] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [showError, setShowError] = useState(false);
  const fileInputRef = useRef(null);
  const categoryId = useId();

  const handleSave = () => {
    if (!category) {
      setShowError(true);
      return;
    }
    onSave({ category, photoName });
  };

  return (
    <SidePanel title="Add Receipt" onClose={onClose}>
      <div className="rounded-xl border border-slate-200 bg-white px-4">
        <Row label="Date">{formatStatementDate(line.date)}</Row>
        <Row label="Merchant">{line.merchant}</Row>
        <Row label="Total">{formatCurrency(Math.abs(line.amount))}</Row>
        <Row label="Payment method">
          <span className="inline-flex items-center gap-1.5">
            {accountName} <Lock size={13} className="text-slate-400" aria-label="Locked" />
          </span>
        </Row>
        <div className="flex items-center justify-between gap-4 py-3">
          <label htmlFor={categoryId} className="text-sm text-slate-500">
            Expense category
          </label>
          <select
            id={categoryId}
            value={category}
            aria-invalid={showError && !category}
            onChange={(e) => {
              setCategory(e.target.value);
              setShowError(false);
            }}
            className="min-w-0 max-w-[60%] rounded-lg border border-slate-300 bg-white py-1.5 pl-3 text-sm font-semibold text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <option value="">Select</option>
            {mockExpenseCategories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {showError && !category && (
        <p role="alert" className="-mt-2 text-sm text-red-600">
          Choose an expense category to save.
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          setPhotoName(e.target.files?.[0]?.name ?? "");
          e.target.value = "";
        }}
      />
      {photoName ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-2 text-slate-700">
            <Image size={16} aria-hidden="true" className="flex-none" />
            <span className="break-all">{photoName}</span>
          </span>
          <button
            type="button"
            aria-label="Remove photo"
            onClick={() => setPhotoName("")}
            className="flex-none text-slate-500 hover:text-slate-900"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl border border-dashed border-slate-400 bg-white px-4 py-4 text-sm font-medium text-blue-600 hover:border-blue-500"
        >
          + Add receipt photo (optional)
        </button>
      )}

      <p className="text-sm text-slate-500">Filled in from the statement line. Payment method is locked.</p>

      <button
        type="button"
        onClick={handleSave}
        className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
      >
        Save
      </button>
    </SidePanel>
  );
};

export default AddFromStatementPanel;
