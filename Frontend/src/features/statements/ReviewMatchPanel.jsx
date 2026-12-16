import { useState } from "react";
import { Check, Loader2, Receipt } from "lucide-react";
import ErrorNotice from "../shared/ErrorNotice";
import { useCurrency } from "../../context/CurrencyContext";
import SidePanel from "./SidePanel";
import { formatDayMonth, formatStatementDate } from "./format";
import { matchReason } from "./statementsModel";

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

// Shows a statement line next to the receipt we think belongs to it. Confirm and Reject
// are saved on the server; while one is running the buttons wait, and a failure is shown here.
const ReviewMatchPanel = ({ line, onConfirm, onReject, onClose }) => {
  const { formatCurrency } = useCurrency();
  const receipt = line.receipt;
  const reason = matchReason(line);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [imageFailed, setImageFailed] = useState(false);

  const run = async (action) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <SidePanel title="Review Match" onClose={busy ? () => {} : onClose}>
      <div className="grid grid-cols-2 gap-2">
        <Column title="Statement line">
          <Field label="Date" value={formatStatementDate(line.date)} />
          <Field label="Amount" value={formatCurrency(line.amount)} />
          <Field label="Description" value={line.description} />
        </Column>
        <Column title="Suggested receipt">
          {receipt ? (
            <>
              {receipt.image && !imageFailed ? (
                <img
                  src={receipt.image}
                  alt="Suggested receipt"
                  onError={() => setImageFailed(true)}
                  className="h-24 w-full rounded-lg border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-24 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-slate-300 bg-slate-100 text-slate-400">
                  <Receipt size={22} aria-hidden="true" />
                  <span className="text-xs">Receipt image</span>
                </div>
              )}
              <div className="text-sm font-semibold text-slate-900 break-words">{receipt.merchant}</div>
              <Field
                label="Date · Total"
                value={`${receipt.date ? formatDayMonth(receipt.date) : "—"} · ${formatCurrency(receipt.total)}`}
              />
              <Field label="Payment method" value={receipt.paymentMethod || "Not set"} />
            </>
          ) : (
            <p className="text-sm text-slate-500">No suggested receipt was found for this line.</p>
          )}
        </Column>
      </div>

      {reason && (
        <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-900">
          <span className="font-semibold">Why:</span> {reason}
        </p>
      )}

      {error && <ErrorNotice error={error} />}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={busy || !receipt}
          onClick={() => run(onConfirm)}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
          Confirm Match
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(onReject)}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:border-blue-400 disabled:opacity-50"
        >
          Reject &amp; Create New
        </button>
      </div>
    </SidePanel>
  );
};

export default ReviewMatchPanel;
