import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import FeaturePage from "../shared/FeaturePage";
import ErrorNotice from "../shared/ErrorNotice";
import Toast from "../../components/Toast";
import DeleteConfirmationDialog from "../../components/receipts/DeleteConfirmationDialog";
import { useCurrency } from "../../context/CurrencyContext";
import { useData } from "../../context/DataContext";
import { ApiError } from "../shared/apiRequest";
import { convertHeicToJpegIfNeeded, normalizeMediaUrl } from "../../utils/mediaUrlUtils";
import LedgerLine from "./LedgerLine";
import AddFromStatementPanel from "./AddFromStatementPanel";
import ReviewMatchPanel from "./ReviewMatchPanel";
import { createReceiptForLine } from "./addReceiptFromLine";
import { deleteStatement, linkTransaction, unlinkTransaction } from "./statementsApi";
import { countByStatus, countToReview, statementAccounts } from "./statementsModel";
import { useLedger } from "./useLedger";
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

const yearSummary = (lines) => {
  const matched = lines.filter((l) => l.status === "matched").length;
  return `${transactions(lines.length)} · ${Math.round((matched / lines.length) * 100)}% matched`;
};

const Ledger = ({ account }) => {
  const { formatCurrency } = useCurrency();
  const { expenseCategories, fetchApiPaymentMethods, silentRefreshData, uploadSingleFileToMedia, repairReceiptMediaOnServer } =
    useData();
  const ledger = useLedger(account.paymentId);
  const { lines, statements } = ledger;

  const [filter, setFilter] = useState("all");
  // Years the user has opened or closed by hand; otherwise only the newest is open.
  const [openYears, setOpenYears] = useState({});
  const [toast, setToast] = useState(null);
  const [reviewingId, setReviewingId] = useState(null);
  const [addingId, setAddingId] = useState(null);
  const [statementToDelete, setStatementToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const reviewing = lines.find((l) => l.id === reviewingId);
  const adding = lines.find((l) => l.id === addingId);

  // Receipts already linked to a line here. The app's receipts list can lag a moment behind a link
  // that was just saved, so these are never offered as choices again.
  const usedReceiptIds = useMemo(
    () => new Set(lines.filter((l) => l.receiptId > 0).map((l) => String(l.receiptId))),
    [lines]
  );

  const categories = useMemo(
    () => (expenseCategories || []).map((c) => (typeof c === "string" ? c : c?.name)).filter(Boolean),
    [expenseCategories]
  );

  if (ledger.status === "loading") {
    return (
      <p role="status" className="py-8 text-center text-sm text-slate-500">
        Loading statement lines…
      </p>
    );
  }
  if (ledger.status === "error" && lines.length === 0) {
    return <ErrorNotice error={ledger.error} onRetry={ledger.reload} />;
  }
  if (statements.length === 0 && lines.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-500">
        No statements yet for this account. Upload one in the{" "}
        <Link to="/statements" className="font-semibold text-blue-600 underline">
          Statements Hub
        </Link>
        .
      </p>
    );
  }

  const latest = statements[0];
  const latestLines = latest ? lines.filter((l) => l.statementId === latest.id) : lines;
  const years = [...new Set(lines.map((l) => l.date.slice(0, 4)))].sort().reverse();
  // The filters and their counts cover the current statement's year only.
  const statementYear = latest ? latest.period_end.slice(0, 4) : years[0];
  const yearLines = lines.filter((l) => l.date.startsWith(statementYear));
  const visible = filter === "all" ? lines : yearLines.filter((l) => l.status === filter);
  const countFor = (status) => countByStatus(yearLines, status);
  const totalSpent = latestLines.reduce((sum, l) => sum + l.amount, 0);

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

  // The receipts list and the card counts changed on the server, so read them again.
  const refreshElsewhere = () => {
    fetchApiPaymentMethods();
    Promise.resolve(silentRefreshData(0)).catch(() => {});
  };

  // Deleting a statement removes its lines on the server and unlinks the receipts that were matched to them.
  const handleDeleteStatement = async () => {
    setIsDeleting(true);
    try {
      await deleteStatement(statementToDelete.id);
      setStatementToDelete(null);
      setToast({ type: "success", message: "Statement deleted." });
      ledger.reload();
      refreshElsewhere();
    } catch (e) {
      setStatementToDelete(null);
      setToast({ type: "error", message: e?.message || "The statement could not be deleted." });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirm = async (receiptId) => {
    ledger.applyRow(await linkTransaction(reviewing.id, receiptId));
    setReviewingId(null);
    setToast({ type: "success", message: "Matched. Receipt updated." });
    refreshElsewhere();
  };

  const handleReject = async () => {
    const id = reviewing.id;
    ledger.applyRow(await unlinkTransaction(id));
    setReviewingId(null);
    setAddingId(id);
    refreshElsewhere();
  };

  // The photo (if any) goes through the same upload the main Add Receipt screen uses, then its
  // URL is saved on the receipt together with the link to this statement line.
  const handleSaveReceipt = async ({ merchant, category, photoFile }) => {
    let mediaUrl = "";
    if (photoFile) {
      try {
        const token = localStorage.getItem("token");
        const uploaded = await uploadSingleFileToMedia(await convertHeicToJpegIfNeeded(photoFile), token);
        mediaUrl = normalizeMediaUrl(uploaded);
      } catch {
        mediaUrl = "";
      }
      if (!mediaUrl) throw new ApiError("The photo could not be uploaded. Try again, or remove it and save without it.", "upload");
    }
    await createReceiptForLine({ line: adding, account, merchant, category, mediaUrl });
    setAddingId(null);
    setToast({ type: "success", message: "Receipt saved and matched." });
    ledger.reload();
    refreshElsewhere();
    // The upload attaches the new photo to every receipt on the server; this cleans that up,
    // as the main Add Receipt screen does.
    if (mediaUrl) Promise.resolve(repairReceiptMediaOnServer({ force: true })).catch(() => {});
  };

  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        <Stat
          label="Period"
          value={latest ? formatPeriod({ start: latest.period_start, end: latest.period_end }) : "—"}
        />
        <Stat label="Total spent" value={formatCurrency(totalSpent)} />
        <Stat label="Transactions" value={latestLines.length} />
        <Stat label="To review" value={countToReview(latestLines)} />
      </div>

      {statements.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Statements">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">Statements</span>
          {statements.map((statement) => {
            const period = formatPeriod({ start: statement.period_start, end: statement.period_end });
            return (
              <span
                key={statement.id}
                className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white py-1 pl-3 pr-1 text-sm text-slate-700"
              >
                {period} {statement.period_end.slice(0, 4)}
                <button
                  type="button"
                  aria-label={`Delete statement ${period}`}
                  title="Delete statement"
                  onClick={() => setStatementToDelete(statement)}
                  className="rounded-full p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {latest && Number(latest.balance_ok) !== 1 && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 flex-none" aria-hidden="true" />
          The totals on this statement couldn&rsquo;t be verified. Please check the transactions.
        </p>
      )}
      {ledger.truncated && (
        <p className="mb-4 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
          Only the newest transactions are shown.
        </p>
      )}
      {ledger.status === "error" && (
        <div className="mb-4">
          <ErrorNotice error={ledger.error} onRetry={ledger.reload} />
        </div>
      )}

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
                {filter === "all" ? yearSummary(shown) : transactions(shown.length)}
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
          account={account}
          usedReceiptIds={usedReceiptIds}
          onConfirm={handleConfirm}
          onReject={handleReject}
          onClose={() => setReviewingId(null)}
        />
      )}

      {adding && (
        <AddFromStatementPanel
          line={adding}
          accountName={account.title}
          categories={categories}
          onSave={handleSaveReceipt}
          onClose={() => setAddingId(null)}
        />
      )}

      <DeleteConfirmationDialog
        isOpen={Boolean(statementToDelete)}
        onClose={() => !isDeleting && setStatementToDelete(null)}
        onConfirm={handleDeleteStatement}
        isDeleting={isDeleting}
        title="Delete statement"
        message="Delete this statement? Its lines will be removed."
        subtext="Receipts matched to its lines are kept, but they are unlinked."
      />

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
  const { apiPaymentMethods, fetchApiPaymentMethods } = useData();
  const [loaded, setLoaded] = useState(false);

  // Make sure the payment methods are loaded, also when this page is opened directly.
  useEffect(() => {
    let cancelled = false;
    Promise.resolve(fetchApiPaymentMethods()).finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [fetchApiPaymentMethods]);

  const account = useMemo(
    () => statementAccounts(apiPaymentMethods).find((a) => a.id === accountId),
    [apiPaymentMethods, accountId]
  );

  return (
    <FeaturePage
      title={account?.title ?? (loaded ? "Account not found" : "Statements")}
      backTo="/statements"
      backLabel="Statements Hub"
    >
      {!account && loaded && <p className="text-sm text-slate-500">This account doesn&rsquo;t exist.</p>}
      {!account && !loaded && (
        <p role="status" className="py-8 text-center text-sm text-slate-500">
          Loading…
        </p>
      )}
      {account && <Ledger key={account.id} account={account} />}
    </FeaturePage>
  );
};

export default LedgerPage;
