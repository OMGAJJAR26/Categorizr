import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Landmark, CreditCard, Trash2, Upload } from "lucide-react";
import Header from "../components/Header";
import UploadStatementModal from "../components/statements/UploadStatementModal";
import Toast from "../components/Toast";
import { useData } from "../context/DataContext";
import { deleteStatement, listStatements } from "../api/statementsApi";

const fmt = (unix) => (unix ? new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

const Chip = ({ tone, children }) => {
  const tones = {
    amber: "bg-amber-100 text-amber-800",
    red: "bg-rose-100 text-rose-700",
    green: "bg-emerald-100 text-emerald-800",
    slate: "bg-slate-100 text-slate-600",
  };
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${tones[tone]}`}>{children}</span>;
};

// The Statement Hub: every uploaded bank / card statement with how far it has been reconciled.
const Statements = () => {
  const navigate = useNavigate();
  const { paymentMethods } = useData();
  const [state, setState] = useState({ loading: true, ok: true, statements: [] });
  const [showUpload, setShowUpload] = useState(false);
  const [toast, setToast] = useState({ isVisible: false, message: "", type: "success" });

  const load = useCallback(async () => {
    const result = await listStatements();
    setState({ loading: false, ok: result.ok, statements: result.statements });
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const onUploaded = (result) => {
    setShowUpload(false);
    if (!result.statementId) {
      setToast({ isVisible: true, type: "success", message: "Every transaction in that file was already uploaded." });
      load();
      return;
    }
    navigate(`/statements/${result.statementId}`, { state: { duplicates: result.duplicates, inserted: result.inserted } });
  };

  const remove = async (s) => {
    if (!window.confirm(`Delete this ${s.accountLabel} statement? Your receipts are not affected.`)) return;
    if (await deleteStatement(s.id)) load();
    else setToast({ isVisible: true, type: "error", message: "The statement could not be deleted." });
  };

  const status = (c) => {
    const open = c.needsReview + c.unmatched;
    if (c.needsReview > 0) return <Chip tone="amber">Needs Review ({c.needsReview})</Chip>;
    if (c.unmatched > 0) return <Chip tone="red">Missing Receipts ({c.unmatched})</Chip>;
    return open === 0 ? <Chip tone="green">Reconciled</Chip> : null;
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-blue-50/30">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#14203f]">Reconciliation Center</h1>
            <p className="text-sm text-slate-600">Upload a bank or credit card statement and match each transaction to a receipt.</p>
          </div>
          <button type="button" onClick={() => setShowUpload(true)} className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-white shadow hover:bg-orange-600">
            <Upload size={16} /> Upload Statement
          </button>
        </div>

        {state.loading && <p className="mt-10 text-center text-sm text-slate-500">Loading your statements…</p>}

        {!state.loading && !state.ok && (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <p className="font-semibold text-slate-800">Statements are not available yet.</p>
            <p className="mt-1 text-sm text-slate-600">This feature is being switched on. Please check back soon.</p>
          </div>
        )}

        {!state.loading && state.ok && state.statements.length === 0 && (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Landmark className="mx-auto text-slate-400" size={32} />
            <p className="mt-3 font-semibold text-slate-800">No statements yet</p>
            <p className="mt-1 text-sm text-slate-600">Upload a CSV statement to see every transaction and which ones still need a receipt.</p>
          </div>
        )}

        {state.ok && state.statements.length > 0 && (
          <ul className="mt-6 space-y-3">
            {state.statements.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-[#14203f]">
                  {s.accountKind === "bank" ? <Landmark size={22} /> : <CreditCard size={22} />}
                </span>
                <button type="button" onClick={() => navigate(`/statements/${s.id}`)} className="min-w-0 flex-1 text-left">
                  <p className="truncate font-bold text-[#14203f]">{s.accountLabel}</p>
                  <p className="text-sm text-slate-500">
                    {fmt(s.periodStart)} – {fmt(s.periodEnd)} · {s.counts.lines} transactions · {s.counts.matched} matched
                  </p>
                </button>
                {status(s.counts)}
                <button type="button" onClick={() => navigate(`/statements/${s.id}`)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-[#14203f] hover:bg-slate-50">
                  Review
                </button>
                <button type="button" onClick={() => remove(s)} aria-label={`Delete ${s.accountLabel} statement`} title="Delete statement" className="rounded-full p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </main>

      {showUpload && <UploadStatementModal paymentMethods={paymentMethods} onClose={() => setShowUpload(false)} onUploaded={onUploaded} />}
      <Toast isVisible={toast.isVisible} message={toast.message} type={toast.type} onClose={() => setToast((t) => ({ ...t, isVisible: false }))} />
    </div>
  );
};

export default Statements;
