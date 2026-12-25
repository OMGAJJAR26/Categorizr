import { useId, useRef, useState } from "react";
import { Image, Loader2, Lock, X } from "lucide-react";
import ErrorNotice from "../shared/ErrorNotice";
import { useCurrency } from "../../context/CurrencyContext";
import SidePanel from "./SidePanel";
import { formatStatementDate } from "./format";

const Row = ({ label, children }) => (
  <div className="flex items-center justify-between gap-4 border-b border-slate-200 py-3">
    <span className="text-sm text-slate-500">{label}</span>
    <span className="text-sm font-semibold text-slate-900 text-right break-words">{children}</span>
  </div>
);

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

// Creates a receipt for a statement line. The date, total and payment method come from the
// line; the merchant starts as the bank's text and can be corrected, and the category is chosen.
// A photo of the receipt can be added; it is optional.
const AddFromStatementPanel = ({ line, accountName, categories, onSave, onClose }) => {
  const { formatCurrency } = useCurrency();
  const [merchant, setMerchant] = useState(line.merchant);
  const [category, setCategory] = useState("");
  const [photo, setPhoto] = useState(null);
  const fileInputRef = useRef(null);
  const [problem, setProblem] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const merchantId = useId();
  const categoryId = useId();

  const handleSave = async () => {
    if (!merchant.trim()) return setProblem("Enter the merchant name to save.");
    if (!category) return setProblem("Choose an expense category to save.");
    setProblem("");
    setError(null);
    setBusy(true);
    try {
      await onSave({ merchant, category, photoFile: photo });
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  const choosePhoto = (event) => {
    const chosen = event.target.files?.[0] ?? null;
    event.target.value = ""; // allow choosing the same file again
    if (!chosen) return;
    if (!(chosen.type.startsWith("image/") || /\.(heic|heif)$/i.test(chosen.name))) {
      return setProblem("Choose an image file (JPG, PNG, HEIC…).");
    }
    if (chosen.size > MAX_PHOTO_BYTES) return setProblem("The photo is too large. The maximum is 10 MB.");
    setProblem("");
    setPhoto(chosen);
  };

  return (
    <SidePanel title="Add Receipt" onClose={busy ? () => {} : onClose}>
      <div className="rounded-xl border border-slate-200 bg-white px-4">
        <Row label="Date">{formatStatementDate(line.date)}</Row>
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 py-3">
          <label htmlFor={merchantId} className="text-sm text-slate-500">
            Merchant
          </label>
          <input
            id={merchantId}
            value={merchant}
            maxLength={120}
            disabled={busy}
            onChange={(e) => {
              setMerchant(e.target.value);
              setProblem("");
            }}
            className="min-w-0 max-w-[60%] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-sm font-semibold text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          />
        </div>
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
            disabled={busy}
            aria-invalid={Boolean(problem) && !category}
            onChange={(e) => {
              setCategory(e.target.value);
              setProblem("");
            }}
            className="min-w-0 max-w-[60%] rounded-lg border border-slate-300 bg-white py-1.5 pl-3 text-sm font-semibold text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <option value="">Select</option>
            {categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>
      {problem && (
        <p role="alert" className="-mt-2 text-sm text-red-600">
          {problem}
        </p>
      )}
      {error && <ErrorNotice error={error} onRetry={handleSave} />}

      <input ref={fileInputRef} type="file" accept="image/*,.heic,.heif" className="hidden" onChange={choosePhoto} />
      {photo ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <span className="flex min-w-0 items-center gap-2 text-slate-700">
            <Image size={16} aria-hidden="true" className="flex-none" />
            <span className="break-all">{photo.name}</span>
          </span>
          <button
            type="button"
            aria-label="Remove photo"
            disabled={busy}
            onClick={() => setPhoto(null)}
            className="flex-none text-slate-500 hover:text-slate-900"
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-xl border border-dashed border-slate-400 bg-white px-4 py-4 text-sm font-medium text-blue-600 hover:border-blue-500"
        >
          + Add receipt photo (optional)
        </button>
      )}

      <p className="text-sm text-slate-500">
        Date, total and payment method come from the statement line and can&rsquo;t be changed here.
      </p>

      <button
        type="button"
        disabled={busy}
        onClick={handleSave}
        className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        Save
      </button>
    </SidePanel>
  );
};

export default AddFromStatementPanel;
