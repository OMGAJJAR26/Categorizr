import { useState } from "react";
import { Check, Loader2, Receipt } from "lucide-react";
import ErrorNotice from "../shared/ErrorNotice";
import { useData } from "../../context/DataContext";
import { useCurrency } from "../../context/CurrencyContext";
import SidePanel from "./SidePanel";
import { formatDayMonth, formatStatementDate } from "./format";
import { useReceiptChoices } from "./useReceiptChoices";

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

const Choice = ({ choice, selected, disabled, onSelect, formatCurrency }) => (
  <label
    className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3 ${
      selected ? "border-blue-500 ring-2 ring-blue-200" : "border-slate-200 hover:border-blue-300"
    }`}
  >
    <input
      type="radio"
      name="receipt-choice"
      checked={selected}
      disabled={disabled}
      onChange={onSelect}
      className="mt-1 h-4 w-4 flex-none"
    />
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="break-words text-sm font-semibold text-slate-900">{choice.merchant || "Receipt"}</span>
      <span className="text-xs text-slate-600">
        {choice.date ? formatDayMonth(choice.date) : "—"} · {formatCurrency(choice.total)}
      </span>
      <span className="text-xs text-slate-500">Payment method: {choice.paymentMethod || "Not set"}</span>
      <span className="text-xs text-amber-800">{choice.reason}</span>
    </span>
    {choice.image ? (
      <img src={choice.image} alt="" className="h-14 w-14 flex-none rounded-lg border border-slate-200 object-cover" />
    ) : (
      <span className="flex h-14 w-14 flex-none items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-100 text-slate-400">
        <Receipt size={18} aria-hidden="true" />
      </span>
    )}
  </label>
);

// Shows a statement line and the receipts that could belong to it. The server only says that
// more than one receipt fits, so the choices are found here. Confirm links the picked receipt;
// Reject takes the line back to "+ Add Receipt". Both are saved on the server: while one runs the
// buttons wait, and a failure is shown here.
const ReviewMatchPanel = ({ line, account, usedReceiptIds, onConfirm, onReject, onClose }) => {
  const { formatCurrency } = useCurrency();
  const { receipts, loading, error: receiptsError } = useData();
  const found = useReceiptChoices(line, account, {
    receipts,
    ready: !loading && !receiptsError,
    excludeIds: usedReceiptIds,
  });
  const [pickedId, setPickedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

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

  const noCardNumber = !account?.card?.last4;

  return (
    <SidePanel title="Review Match" onClose={busy ? () => {} : onClose}>
      <Column title="Statement line">
        <div className="grid grid-cols-3 gap-2">
          <Field label="Date" value={formatStatementDate(line.date)} />
          <Field label="Amount" value={formatCurrency(line.amount)} />
          <Field label="Description" value={line.description} />
        </div>
      </Column>

      <section aria-label="Receipts that may match" className="flex flex-col gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Choose the matching receipt</h3>
        {found.status === "loading" && (
          <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Looking for matching receipts…
          </p>
        )}
        {found.status === "error" && <ErrorNotice error={found.error} onRetry={found.reload} />}
        {found.status === "ready" && found.choices.length === 0 && (
          <p className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm text-slate-600">
            {noCardNumber
              ? "This payment method has no card number, so receipts can't be matched automatically."
              : "No matching receipt found. Same card, same amount and a date within 3 days. You can create a new receipt instead."}
            {found.source === "memory" && (
              <>
                {" "}
                <button type="button" onClick={found.checkServer} className="font-semibold text-blue-600 underline">
                  Check again
                </button>{" "}
                to look in your account for receipts added recently.
              </>
            )}
          </p>
        )}
        {found.choices.map((choice) => (
          <Choice
            key={choice.id}
            choice={choice}
            selected={pickedId === choice.id}
            disabled={busy}
            onSelect={() => setPickedId(choice.id)}
            formatCurrency={formatCurrency}
          />
        ))}
      </section>

      {error && <ErrorNotice error={error} />}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={busy || !pickedId}
          onClick={() => run(() => onConfirm(pickedId))}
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
