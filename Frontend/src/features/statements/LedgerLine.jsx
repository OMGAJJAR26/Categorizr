import { useCurrency } from "../../context/CurrencyContext";
import StatusPill from "./StatusPill";
import { formatDayMonth } from "./format";

// Only these statuses have something to open.
const ACTIONABLE = ["review", "missing"];

const LedgerLine = ({ line, onAction }) => {
  const { formatCurrency } = useCurrency();
  const isCredit = line.amount < 0;

  return (
    <li className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl shadow-sm px-4 py-3">
      <div className="min-w-0">
        <div className="font-semibold text-slate-900 break-words">{line.merchant}</div>
        <div className="text-xs text-slate-500">
          {formatDayMonth(line.date)}
          {line.category && ` · ${line.category}`}
        </div>
      </div>
      <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
        <span className={`font-bold ${isCredit ? "text-[#29A97D]" : "text-slate-900"}`}>
          {isCredit && "−"}
          {formatCurrency(Math.abs(line.amount))}
        </span>
        <span className="flex justify-end sm:w-32">
          <StatusPill
            status={line.status}
            onClick={ACTIONABLE.includes(line.status) ? () => onAction(line) : undefined}
          />
        </span>
      </div>
    </li>
  );
};

export default LedgerLine;
