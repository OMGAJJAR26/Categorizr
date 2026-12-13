import { useState } from "react";
import { useParams } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import FeaturePage from "../shared/FeaturePage";
import Toast from "../../components/Toast";
import { useCurrency } from "../../context/CurrencyContext";
import LedgerLine from "./LedgerLine";
import AddFromStatementPanel from "./AddFromStatementPanel";
import ReviewMatchPanel from "./ReviewMatchPanel";
import { addReceiptForLine, confirmMatch, countUnreconciled, rejectMatch, useStatements } from "./statementsStore";
import { formatPeriod } from "./format";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "review", label: "Needs Review" },
  { id: "missing", label: "Missing" },
  { id: "matched", label: "Matched" },
];

const Stat = ({ label, value }) => (
  <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
    <div className="text-xs text-slate-500">{label}</div>
    <div className="font-bold text-slate-900">{value}</div>
  </div>
);

const transactions = (count) => `${count} transaction${count === 1 ? "" : "s"}`;

// `total` is the account's stored figure for an earlier year, if it has one.
const yearSummary = (lines, total) => {
  if (total) return `${transactions(total.count)} · ${total.matchedPercent}% matched`;
  const count = transactions(lines.length);
  return lines.every((l) => l.status === "matched") ? `${count} · 100% matched` : count;
};

const Ledger = ({ account, lines, toReview }) => {
  const { formatCurrency } = useCurrency();
  const [filter, setFilter] = useState("all");
  // Years the user has opened or closed by hand; otherwise only the newest is open.
  const [openYears, setOpenYears] = useState({});
  const [toast, setToast] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const reviewing = lines.find((l) => l.id === reviewingId);
  const [addingId, setAddingId] = useState(null);
  const adding = lines.find((l) => l.id === addingId);

  const years = [...new Set(lines.map((l) => l.date.slice(0, 4)))].sort().reverse();
  // The filters and their counts cover the current statement's year only.
  const statementYear = account.period.end.slice(0, 4);
  const statementLines = lines.filter((l) => l.date.startsWith(statementYear));
  const visible = filter === "all" ? lines : statementLines.filter((l) => l.status === filter);
  const countFor = (status) => statementLines.filter((l) => l.status === status).length;

  // While a filter is on, its results are open so nothing is hidden.
  const isOpen = (year) => openYears[year] ?? (filter !== "all" || year === years[0]);

  const chooseFilter = (id) => {
    setFilter(id);
    setOpenYears({});
  };

  const handleLineAction = (line) => {
    if (line.status === "review") setReviewingId(line.id);
    else setAddingId(line.id);
  };

  const handleSaveReceipt = (details) => {
    addReceiptForLine(adding.id, details);
    setAddingId(null);
    setToast({ type: "success", message: "Receipt saved and matched." });
  };

  const handleConfirm = () => {
    confirmMatch(reviewing.id);
    setReviewingId(null);
    setToast({ type: "success", message: "Matched. Receipt updated." });
  };

  const handleReject = () => {
    rejectMatch(reviewing.id);
    setReviewingId(null);
    setAddingId(reviewing.id);
  };

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        <Stat label="Period" value={formatPeriod(account.period)} />
        <Stat label="Opening" value={formatCurrency(account.openingBalance)} />
        <Stat label="Closing" value={formatCurrency(account.closingBalance)} />
        <Stat label="To review" value={toReview} />
      </div>

      {/* One row that scrolls sideways on phones. */}
      <div className="flex gap-2 mb-4 overflow-x-auto sm:flex-wrap" role="group" aria-label="Filter transactions">
        {FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => chooseFilter(id)}
            className={`flex-none whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              filter === id
                ? "bg-blue-600 border-blue-600 text-white"
                : "bg-white border-slate-300 text-slate-700 hover:border-blue-400"
            }`}
          >
            {label}
            {id !== "all" && ` (${countFor(id)})`}
          </button>
        ))}
      </div>

      {visible.length === 0 && (
        <p className="text-sm text-slate-500 py-8 text-center">No transactions match this filter.</p>
      )}

      {years.map((year) => {
        const shown = visible.filter((l) => l.date.startsWith(year));
        if (shown.length === 0) return null;
        const open = isOpen(year);
        const Chevron = open ? ChevronDown : ChevronRight;
        return (
          <section key={year} className="mb-3">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenYears((prev) => ({ ...prev, [year]: !open }))}
              className="w-full flex items-center justify-between gap-3 bg-slate-200/70 rounded-lg px-3 py-2 text-sm"
            >
              <span className="flex items-center gap-1 font-bold text-slate-900">
                <Chevron size={15} aria-hidden="true" /> {year}
              </span>
              <span className="text-slate-500">
                {yearSummary(shown, filter === "all" ? account.yearTotals?.[year] : undefined)}
              </span>
            </button>
            {open && (
              <ul className="flex flex-col gap-2 mt-2">
                {shown.map((line) => (
                  <LedgerLine key={line.id} line={line} onAction={handleLineAction} />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {reviewing && (
        <ReviewMatchPanel
          line={reviewing}
          onConfirm={handleConfirm}
          onReject={handleReject}
          onClose={() => setReviewingId(null)}
        />
      )}

      {adding && (
        <AddFromStatementPanel
          line={adding}
          accountName={account.name}
          onSave={handleSaveReceipt}
          onClose={() => setAddingId(null)}
        />
      )}

      <Toast
        isVisible={Boolean(toast)}
        message={toast?.message}
        type={toast?.type}
        onClose={() => setToast(null)}
      />
    </>
  );
};

const LedgerPage = () => {
  const { accountId } = useParams();
  const { accounts, transactions } = useStatements();
  const account = accounts.find((a) => a.id === accountId);
  const lines = transactions
    .filter((t) => t.accountId === accountId)
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <FeaturePage title={account?.name ?? "Account not found"} backTo="/statements" backLabel="Statements Hub">
      {!account && <p className="text-sm text-slate-500">This account doesn&rsquo;t exist.</p>}
      {account && !account.period && (
        <p className="text-sm text-slate-500">No statements yet for this account.</p>
      )}
      {account?.period && (
        <Ledger
          key={account.id}
          account={account}
          lines={lines}
          toReview={countUnreconciled(transactions, account.id)}
        />
      )}
    </FeaturePage>
  );
};

export default LedgerPage;
