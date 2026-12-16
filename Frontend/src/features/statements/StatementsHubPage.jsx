import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Upload } from "lucide-react";
import FeaturePage from "../shared/FeaturePage";
import Toast from "../../components/Toast";
import { useData } from "../../context/DataContext";
import AccountCard from "./AccountCard";
import UploadStatementPanel from "./UploadStatementPanel";
import { statementAccounts } from "./statementsModel";

const StatementsHubPage = () => {
  const { apiPaymentMethods, fetchApiPaymentMethods } = useData();
  const [loaded, setLoaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);

  // Reads the payment methods again so the dates and counts are current (read-only).
  useEffect(() => {
    let cancelled = false;
    Promise.resolve(fetchApiPaymentMethods()).finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [fetchApiPaymentMethods]);

  const accounts = useMemo(() => statementAccounts(apiPaymentMethods), [apiPaymentMethods]);

  const handleUploaded = (result) => {
    setUploading(false);
    setToast(result);
    fetchApiPaymentMethods(); // the card now has a new statement date and review count
  };

  const uploadButton = (
    <button
      type="button"
      disabled={accounts.length === 0}
      onClick={() => setUploading(true)}
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold shadow-sm hover:bg-blue-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:opacity-50"
    >
      <Upload size={16} aria-hidden="true" /> Upload statement
    </button>
  );

  return (
    <FeaturePage title="Statements Hub" actions={uploadButton}>
      {!loaded && accounts.length === 0 && (
        <p role="status" className="py-8 text-center text-sm text-slate-500">
          Loading your accounts…
        </p>
      )}
      {loaded && accounts.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">
          You have no payment methods yet. Add one in{" "}
          <Link to="/settings" className="font-semibold text-blue-600 underline">
            Settings
          </Link>{" "}
          to upload a statement.
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {accounts.map((account) => (
          <AccountCard key={account.id} account={account} />
        ))}
      </div>

      {uploading && (
        <UploadStatementPanel accounts={accounts} onDone={handleUploaded} onClose={() => setUploading(false)} />
      )}
      <Toast
        isVisible={Boolean(toast)}
        message={toast?.message}
        type={toast?.type}
        duration={toast?.type === "warning" ? 8000 : 3000}
        onClose={() => setToast(null)}
      />
    </FeaturePage>
  );
};

export default StatementsHubPage;
