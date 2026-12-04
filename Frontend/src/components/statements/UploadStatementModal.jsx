import { useMemo, useState } from "react";
import { Upload, X } from "lucide-react";
import { buildStatementLines, parseCsvText } from "../../utils/statementCsv";
import { uploadStatement } from "../../api/statementsApi";
import { trackEvent } from "../../utils/analytics";

const ERRORS = {
  no_columns: "We could not find the Date, Description and Amount columns. Please upload the CSV file exported from your bank or card.",
  no_lines: "That file has no transactions we can read.",
  read: "That file could not be read. Please choose a CSV file.",
};

const field = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500";

// Upload a statement CSV: pick card or bank account, the account (matches a payment method), the
// file and, for a card, how the file shows purchases. The file is read in the browser; only the
// parsed lines are sent to the server.
const UploadStatementModal = ({ paymentMethods = [], onClose, onUploaded }) => {
  const [kind, setKind] = useState("card");
  const [account, setAccount] = useState("");
  const [custom, setCustom] = useState("");
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState("");
  const [spendSign, setSpendSign] = useState("auto");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const label = (account === "__other" ? custom : account).trim();
  const parsed = useMemo(() => (rows ? buildStatementLines(rows, { kind, spendSign }) : null), [rows, kind, spendSign]);

  const pickFile = async (file) => {
    setError("");
    setRows(null);
    if (!file) return;
    setFileName(file.name);
    try {
      setRows(parseCsvText(await file.text()));
    } catch {
      setError(ERRORS.read);
    }
  };

  const submit = async () => {
    if (!parsed?.ok || !label) return;
    setBusy(true);
    setError("");
    const result = await uploadStatement({
      accountLabel: label,
      accountKind: kind,
      filename: fileName,
      openingCents: parsed.openingCents,
      closingCents: parsed.closingCents,
      lines: parsed.lines,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.error === "server_error" ? "Statements could not be saved right now. Please try again later." : "That statement could not be saved.");
      return;
    }
    trackEvent("statement_uploaded", { kind, lines: parsed.lines.length });
    onUploaded(result);
  };

  const fmt = (unix) => new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const ready = parsed?.ok && label;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Upload a statement">
      <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#14203f]">Upload a statement</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-slate-700">Statement type</p>
            <div className="grid grid-cols-2 gap-2">
              {[["card", "Credit card"], ["bank", "Bank account"]].map(([k, name]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={kind === k}
                  onClick={() => setKind(k)}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold ${kind === k ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="stmt-account">Account</label>
            <select id="stmt-account" className={field} value={account} onChange={(e) => setAccount(e.target.value)}>
              <option value="">Choose the payment method…</option>
              {paymentMethods.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
              <option value="__other">Other (type a name)</option>
            </select>
            {account === "__other" && (
              <input className={`${field} mt-2`} placeholder="e.g. Bank of America *9999" value={custom} maxLength={120} onChange={(e) => setCustom(e.target.value)} />
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="stmt-file">Statement file (CSV)</label>
            <label htmlFor="stmt-file" className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-400 px-3 py-3 text-sm text-slate-600 hover:bg-slate-50">
              <Upload size={16} />
              <span className="truncate">{fileName || "Choose a .csv file"}</span>
            </label>
            <input id="stmt-file" type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
          </div>

          {kind === "card" && (
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="stmt-sign">In this file, purchases are shown as</label>
              <select id="stmt-sign" className={field} value={spendSign} onChange={(e) => setSpendSign(e.target.value)}>
                <option value="auto">Detect automatically</option>
                <option value="negative">Negative numbers (-25.00)</option>
                <option value="positive">Positive numbers (25.00)</option>
              </select>
            </div>
          )}

          {parsed && !parsed.ok && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{ERRORS[parsed.error]}</p>}
          {parsed?.ok && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
              Found <strong>{parsed.lines.length}</strong> transactions from {fmt(parsed.lines[0].date)} to {fmt(parsed.lines[parsed.lines.length - 1].date)}
              {parsed.skipped ? ` (${parsed.skipped} rows were not transactions and were skipped)` : ""}.
            </p>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          <button
            type="button"
            onClick={submit}
            disabled={!ready || busy}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Uploading…" : "Upload"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UploadStatementModal;
