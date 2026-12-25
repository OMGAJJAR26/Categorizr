import { useId, useRef, useState } from "react";
import { FileText, Loader2 } from "lucide-react";
import ErrorNotice from "../shared/ErrorNotice";
import SidePanel from "./SidePanel";
import { uploadStatement } from "./statementsApi";
import { describeUpload } from "./statementsModel";

const MAX_BYTES = 10 * 1024 * 1024;

// Asks which payment method the statement is for, then sends the PDF or CSV.
// Reading a PDF can take up to a minute, so the panel stays open with a message.
const UploadStatementPanel = ({ accounts, onDone, onClose }) => {
  const [paymentId, setPaymentId] = useState(accounts.length === 1 ? String(accounts[0].paymentId) : "");
  const [file, setFile] = useState(null);
  const [problem, setProblem] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef(null);
  const selectId = useId();
  const account = accounts.find((a) => String(a.paymentId) === paymentId);

  const chooseFile = (event) => {
    const chosen = event.target.files?.[0] ?? null;
    event.target.value = "";
    setError(null);
    if (chosen && chosen.size > MAX_BYTES) {
      setFile(null);
      setProblem("The file is too large. The maximum is 10 MB.");
    } else if (chosen && !/\.(pdf|csv)$/i.test(chosen.name)) {
      setFile(null);
      setProblem("Only PDF or CSV files can be uploaded.");
    } else {
      setFile(chosen);
      setProblem("");
    }
  };

  const handleUpload = async () => {
    if (!paymentId) return setProblem("Choose which payment method this statement is for.");
    if (!file) return setProblem("Choose a PDF or CSV file.");
    setProblem("");
    setError(null);
    setBusy(true);
    try {
      const result = await uploadStatement({ file, paymentId });
      onDone(describeUpload(result));
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <SidePanel title="Upload statement" onClose={busy ? () => {} : onClose}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={selectId} className="text-sm font-semibold text-slate-700">
          Payment method
        </label>
        <select
          id={selectId}
          value={paymentId}
          disabled={busy}
          onChange={(e) => setPaymentId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <option value="">Select</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.paymentId}>
              {a.title}
            </option>
          ))}
        </select>
        {account && !account.hasCardNumber && (
          <p className="text-xs text-amber-700">
            This payment method has no card number, so receipts can&rsquo;t be matched automatically.
          </p>
        )}
      </div>

      <input ref={fileInputRef} type="file" accept=".pdf,.csv" className="hidden" onChange={chooseFile} />
      <button
        type="button"
        disabled={busy}
        onClick={() => fileInputRef.current?.click()}
        className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400 bg-white px-4 py-5 text-sm font-medium text-blue-600 hover:border-blue-500 disabled:opacity-60"
      >
        <FileText size={16} aria-hidden="true" />
        {file ? <span className="break-all text-slate-800">{file.name}</span> : "Choose a PDF or CSV (max 10 MB)"}
      </button>

      {problem && (
        <p role="alert" className="text-sm text-red-600">
          {problem}
        </p>
      )}
      {error && <ErrorNotice error={error} onRetry={handleUpload} />}
      {busy && (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          Reading your statement. This can take up to a minute.
        </p>
      )}

      <button
        type="button"
        disabled={busy}
        onClick={handleUpload}
        className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
      >
        {busy ? "Uploading…" : "Upload"}
      </button>
    </SidePanel>
  );
};

export default UploadStatementPanel;
