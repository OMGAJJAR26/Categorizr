import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Plus } from "lucide-react";
import Header from "../components/Header";
import Toast from "../components/Toast";
import { useData } from "../context/DataContext";
import { useCurrency } from "../context/CurrencyContext";
import { getMatchedReceiptIds, getStatement, updateStatementLines } from "../api/statementsApi";
import { guessMerchant, matchLines } from "../utils/statementMatching";
import { addRejectedMatch, loadRejectedMatches } from "../utils/statementMatchedIds";
import { lazyWithReload } from "../utils/lazyWithReload";
import { trackEvent } from "../utils/analytics";

const AddReceiptModal = lazyWithReload(() => import("../components/receipts/AddReceiptModal"));

const dayText = (unix) => new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const isoDay = (unix) => new Date(unix * 1000).toISOString().slice(0, 10);

const FILTERS = [
  ["all", "All"],
  ["review", "Needs Review"],
  ["missing", "Missing Receipt"],
  ["matched", "Matched"],
  ["deposits", "Deposits"],
  ["none", "No Receipt"],
];
const inFilter = (l, f) =>
  f === "all" ||
  (f === "review" && l.state === "needs_review") ||
  (f === "missing" && l.state === "unmatched") ||
  (f === "matched" && l.state === "matched") ||
  (f === "deposits" && l.direction === "in") ||
  (f === "none" && l.state === "no_receipt");

const smallBtn = "m-0 rounded-lg px-2.5 py-1 text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

// The Ledger: every line of one statement and what is known about its receipt.
const StatementLedger = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { receipts, loading, merchants, silentRefreshData, setStatementMatchedIds } = useData();
  const { formatCurrency } = useCurrency();

  const [statement, setStatement] = useState(null);
  const [lines, setLines] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | missing
  const [filter, setFilter] = useState("all");
  const [review, setReview] = useState(null); // line being reviewed
  const [addFor, setAddFor] = useState(null); // line an Add Receipt is open for
  const [toast, setToast] = useState({ isVisible: false, message: "", type: "success" });
  const saving = useRef(false);

  useEffect(() => {
    let alive = true;
    getStatement(id).then((r) => {
      if (!alive) return;
      if (!r.ok) return setStatus("missing");
      setStatement(r.statement);
      setLines(r.statement.lines);
      setStatus("ready");
      const dup = location.state?.duplicates;
      if (dup) setToast({ isVisible: true, type: "success", message: `${location.state.inserted} transactions added. ${dup} were already uploaded earlier and were skipped.` });
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const byReceipt = useMemo(() => new Map((receipts || []).map((r) => [String(r.id), r])), [receipts]);

  // Saves line changes (optimistically shown) and keeps the "Matched" labels on the receipt list right.
  const save = useCallback(
    async (updates) => {
      if (!updates.length) return;
      setLines((prev) =>
        prev.map((l) => {
          const u = updates.find((x) => x.id === l.id);
          return u ? { ...l, state: u.state, receiptId: u.receiptId ?? null, depositType: u.depositType ?? (u.state === "deposit" ? l.depositType : null) } : l;
        }),
      );
      const done = await updateStatementLines(updates);
      if (!done) setToast({ isVisible: true, type: "error", message: "A change could not be saved. Please try again." });
      const ids = await getMatchedReceiptIds();
      if (ids) setStatementMatchedIds(ids);
    },
    [setStatementMatchedIds],
  );

  // Match lines to receipts whenever the lines or the receipts change.
  const signature = useMemo(() => lines.map((l) => `${l.id}${l.state}${l.receiptId || ""}`).join(","), [lines]);
  useEffect(() => {
    if (status !== "ready" || loading || saving.current) return;
    const { updates } = matchLines(lines, receipts, { kind: statement.accountKind, rejected: loadRejectedMatches() });
    if (!updates.length) return;
    saving.current = true;
    save(updates).finally(() => {
      saving.current = false;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, loading, signature, receipts]);

  const setState = (line, state, extra = {}) => save([{ id: line.id, state, receiptId: extra.receiptId ?? null, depositType: extra.depositType ?? null }]);

  const confirm = (line) => {
    trackEvent("statement_match_confirmed");
    setReview(null);
    setState(line, "matched", { receiptId: line.receiptId });
  };
  const reject = (line) => {
    trackEvent("statement_match_rejected");
    addRejectedMatch(line.id, line.receiptId);
    setReview(null);
    setState(line, "unmatched");
  };

  const counts = useMemo(() => {
    const c = { matched: 0, review: 0, missing: 0, deposits: 0, none: 0 };
    lines.forEach((l) => {
      if (l.state === "matched") c.matched += 1;
      else if (l.state === "needs_review") c.review += 1;
      else if (l.state === "unmatched") c.missing += 1;
      else if (l.state === "no_receipt") c.none += 1;
      if (l.direction === "in") c.deposits += 1;
    });
    return c;
  }, [lines]);

  if (status === "missing") {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <div className="mx-auto max-w-xl p-8 text-center">
          <p className="font-semibold text-slate-800">That statement could not be found.</p>
          <button type="button" onClick={() => navigate("/statements")} className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">Back to statements</button>
        </div>
      </div>
    );
  }
  if (status === "loading" || !statement) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <p className="mt-16 text-center text-sm text-slate-500">Loading the statement…</p>
      </div>
    );
  }

  const isBank = statement.accountKind === "bank";
  const hasCategory = lines.some((l) => l.category);
  const hasTxn = lines.some((l) => l.txnId);
  const hasBalance = lines.some((l) => l.balanceCents !== null);
  const money = (cents) => formatCurrency(cents / 100);
  const shown = lines.filter((l) => inFilter(l, filter));

  const status_ = (l) => {
    if (l.state === "matched") {
      return (
        <button type="button" onClick={() => navigate(`/receipt/${l.receiptId}`)} title="Open the matched receipt" aria-label="Matched receipt" className="m-0 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-200">
          <Check size={14} strokeWidth={3} /> Matched
        </button>
      );
    }
    if (l.state === "needs_review") {
      return <button type="button" onClick={() => setReview(l)} className={`${smallBtn} bg-amber-100 text-amber-900 hover:bg-amber-200`}>Needs Review</button>;
    }
    if (l.state === "no_receipt") {
      return (
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500">
          No Receipt
          <button type="button" onClick={() => setState(l, "unmatched")} className="m-0 text-blue-600 hover:underline">Undo</button>
        </span>
      );
    }
    if (l.direction === "in") {
      return (
        <select
          aria-label="What is this deposit?"
          value={l.depositType || ""}
          onChange={(e) => setState(l, "deposit", { depositType: e.target.value || null })}
          className="m-0 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
        >
          <option value="">Deposit</option>
          <option value="income">Income</option>
          <option value="refund">Refund</option>
          <option value="credit">Credit</option>
        </select>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5">
        <button type="button" onClick={() => setAddFor(l)} className={`${smallBtn} inline-flex items-center gap-1 border border-blue-300 text-blue-700 hover:bg-blue-50`}>
          <Plus size={13} strokeWidth={3} /> Add Receipt
        </button>
        <button type="button" onClick={() => setState(l, "no_receipt")} title="This does not need a receipt (bank fee, transfer, ATM...)" className={`${smallBtn} text-slate-500 hover:bg-slate-100`}>
          No Receipt
        </button>
      </span>
    );
  };

  const prefill = addFor && {
    storeName: guessMerchant(addFor.description, merchants),
    purchasePrice: (addFor.amountCents / 100).toFixed(2),
    product_date: isoDay(addFor.date),
  };
  const suggested = review && byReceipt.get(String(review.receiptId));

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50/30">
      <Header />
      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-4">
        <button type="button" onClick={() => navigate("/statements")} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline">
          <ArrowLeft size={15} /> All statements
        </button>
        <h1 className="text-xl font-extrabold text-[#14203f] sm:text-2xl">{statement.accountLabel} · Statement Reconciliation</h1>

        <div className="mt-3 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm sm:grid-cols-5">
          <div><p className="text-xs text-slate-500">Statement period</p><p className="font-bold text-[#14203f]">{dayText(statement.periodStart)} – {dayText(statement.periodEnd)}</p></div>
          {statement.openingCents !== null && <div><p className="text-xs text-slate-500">Opening balance</p><p className="font-bold text-[#14203f]">{money(statement.openingCents)}</p></div>}
          {statement.closingCents !== null && <div><p className="text-xs text-slate-500">Closing balance</p><p className="font-bold text-[#14203f]">{money(statement.closingCents)}</p></div>}
          <div><p className="text-xs text-slate-500">Auto-Matched</p><p className="font-bold text-emerald-700">{counts.matched}</p></div>
          <div><p className="text-xs text-slate-500">Needs Review</p><p className="font-bold text-amber-700">{counts.review}</p></div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter transactions">
          {FILTERS.map(([key, name]) => {
            const n = key === "all" ? lines.length : counts[key];
            return (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`m-0 rounded-full border px-3 py-1 text-xs font-bold ${filter === key ? "border-[#14203f] bg-[#14203f] text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>
                {name} ({n})
              </button>
            );
          })}
        </div>

        {/* Phones: one card per transaction */}
        <ul className="mt-3 space-y-2 md:hidden">
          {shown.map((l) => (
            <li key={l.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">{dayText(l.date)}{l.category ? ` · ${l.category}` : ""}</p>
                  <p className="font-bold text-[#14203f] break-words">{l.description}</p>
                  {l.txnId && <p className="text-xs text-slate-500">ID {l.txnId}</p>}
                </div>
                <p className={`shrink-0 text-right font-bold tabular-nums ${l.direction === "in" ? "text-emerald-700" : "text-[#14203f]"}`}>
                  {l.direction === "in" ? "+" : isBank ? "-" : ""}{money(l.amountCents)}
                  {l.balanceCents !== null && <span className="block text-xs font-normal text-slate-500">Bal {money(l.balanceCents)}</span>}
                </p>
              </div>
              <div className="mt-2">{status_(l)}</div>
            </li>
          ))}
          {shown.length === 0 && <li className="py-8 text-center text-slate-500">Nothing to show here.</li>}
        </ul>

        <div className="mt-3 hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Merchant / Description</th>
                {hasCategory && <th className="px-3 py-2.5">Category</th>}
                {hasTxn && <th className="px-3 py-2.5">Transaction ID</th>}
                {isBank ? (
                  <>
                    <th className="px-3 py-2.5 text-right">Withdrawal</th>
                    <th className="px-3 py-2.5 text-right">Deposit</th>
                  </>
                ) : (
                  <th className="px-3 py-2.5 text-right">Amount</th>
                )}
                {hasBalance && <th className="px-3 py-2.5 text-right">Balance</th>}
                <th className="px-3 py-2.5">Receipt</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className="border-t border-slate-100 align-middle">
                  <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{dayText(l.date)}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#14203f]">{l.description}</td>
                  {hasCategory && <td className="px-3 py-2.5 text-slate-600">{l.category}</td>}
                  {hasTxn && <td className="px-3 py-2.5 text-slate-600">{l.txnId}</td>}
                  {isBank ? (
                    <>
                      <td className="px-3 py-2.5 text-right tabular-nums">{l.direction === "out" ? money(l.amountCents) : ""}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-emerald-700">{l.direction === "in" ? money(l.amountCents) : ""}</td>
                    </>
                  ) : (
                    <td className={`px-3 py-2.5 text-right tabular-nums ${l.direction === "in" ? "font-semibold text-rose-600" : ""}`}>
                      {l.direction === "in" ? `(${money(l.amountCents)})` : money(l.amountCents)}
                    </td>
                  )}
                  {hasBalance && <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{l.balanceCents === null ? "" : money(l.balanceCents)}</td>}
                  <td className="px-3 py-2.5">{status_(l)}</td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-slate-500">Nothing to show here.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </main>

      {review && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Review match">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-lg font-bold text-[#14203f]">Review match: {suggested?.storeName || review.description}</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase text-slate-500">Statement line</p>
                <p className="mt-1 text-slate-700">{dayText(review.date)}</p>
                <p className="font-bold text-[#14203f]">{money(review.amountCents)}</p>
                <p className="break-words text-slate-600">{review.description}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs font-bold uppercase text-slate-500">Suggested receipt</p>
                {suggested ? (
                  <>
                    <p className="mt-1 text-slate-700">{dayText(suggested.product_date)}</p>
                    <p className="font-bold text-[#14203f]">{formatCurrency(parseFloat(suggested.purchasePrice) || 0)}</p>
                    <p className="break-words text-slate-600">{suggested.storeName}</p>
                  </>
                ) : (
                  <p className="mt-1 text-slate-500">That receipt is no longer in your list.</p>
                )}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              {suggested && <button type="button" onClick={() => navigate(`/receipt/${review.receiptId}`)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Open receipt</button>}
              <button type="button" onClick={() => reject(review)} className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Not this receipt</button>
              {suggested && <button type="button" onClick={() => confirm(review)} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Confirm match</button>}
              <button type="button" onClick={() => setReview(null)} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 hover:bg-slate-100">Close</button>
            </div>
          </div>
        </div>
      )}

      {addFor && (
        <Suspense fallback={null}>
          <AddReceiptModal
            key={`stmt-line-${addFor.id}`}
            prefill={prefill}
            onClose={() => setAddFor(null)}
            onReceiptAdded={() => {
              setAddFor(null);
              silentRefreshData(1500); // the new receipt is then matched to this line automatically
              setToast({ isVisible: true, type: "success", message: "Receipt added and matched to the statement line." });
            }}
          />
        </Suspense>
      )}

      <Toast isVisible={toast.isVisible} message={toast.message} type={toast.type} onClose={() => setToast((t) => ({ ...t, isVisible: false }))} />
    </div>
  );
};

export default StatementLedger;
