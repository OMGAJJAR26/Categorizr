import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import FeaturePage from "../shared/FeaturePage";
import Toast from "../../components/Toast";
import AccountCard from "./AccountCard";
import { countUnreconciled, useStatements } from "./statementsStore";

const StatementsHubPage = () => {
  const { accounts, transactions } = useStatements();
  const fileInputRef = useRef(null);
  const [message, setMessage] = useState("");

  // UI only: the file is not read or sent anywhere.
  const handleFileChosen = (event) => {
    const file = event.target.files?.[0];
    if (file) setMessage(`"${file.name}" selected. Uploading isn't available yet.`);
    event.target.value = ""; // allow choosing the same file again
  };

  const uploadButton = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.csv"
        className="hidden"
        onChange={handleFileChosen}
      />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold shadow-sm hover:bg-blue-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
      >
        <Upload size={16} aria-hidden="true" /> Upload statement
      </button>
    </>
  );

  return (
    <FeaturePage title="Statements Hub" actions={uploadButton}>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {accounts.map((account) => (
          <AccountCard
            key={account.id}
            account={account}
            unreconciled={countUnreconciled(transactions, account.id)}
          />
        ))}
      </div>
      <Toast
        isVisible={Boolean(message)}
        message={message}
        type="info"
        onClose={() => setMessage("")}
      />
    </FeaturePage>
  );
};

export default StatementsHubPage;
