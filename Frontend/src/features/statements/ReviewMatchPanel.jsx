import { Check, Receipt } from "lucide-react";
import { useCurrency } from "../../context/CurrencyContext";
import SidePanel from "./SidePanel";
import { formatStatementDate } from "./format";

const Column = ({ title, children }) => (
  <section className="flex min-w-0 flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3">
    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">{title}</h3>
    {children}
  </section>
);

const Field = ({ label, value }) => (
  <div>
    <div className="text-xs text-slate-500">{label}</div>
    <div className="text-sm font-semibold text-slate-900 break-words">{value}</div>
  </div>
);

// Shows a statement line next to the receipt we think belongs to it.
const ReviewMatchPanel = ({ line, onConfirm, onReject, onClose }) => {
  const { formatCurrency } = useCurrency();
  const receipt = line.suggestedReceipt;

  return (
    <SidePanel title="Review Match" onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        <Column title="Statement line">
          <Field label="Date" value={formatStatementDate(line.date)} />
          <Field label="Amount" value={formatCurrency(line.amount)} />
          <Field label="Description" value={line.description} />
        </Column>
        <Column title="Suggested receipt">
          <div className="flex h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-100 text-slate-400">
            <Receipt size={22} aria-hidden="true" />
            <span className="text-xs">Receipt image</span>
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 break-words">{receipt.merchant}</div>
            <div className="text-xs text-slate-500">
              {formatStatementDate(receipt.date)} · {formatCurrency(receipt.total)}
            </div>
          </div>
          <Field label="Payment method" value={receipt.paymentMethod || "Not set"} />
        </Column>
      </div>

      <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
        <span className="font-semibold">Why:</span> {line.matchReason}
      </p>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onConfirm}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Check size={16} aria-hidden="true" /> Confirm Match
        </button>
        <button
          type="button"
          onClick={onReject}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-400"
        >
          Reject &amp; Create New
        </button>
      </div>
    </SidePanel>
  );
};

export default ReviewMatchPanel;
