import { useEffect, useState } from "react";
import { checkNewEmails, getGmailSyncHistory } from "./gmailSyncApi";
import { describeSync, isInactive } from "./syncInfo";

const PILL = {
  connected: { label: "Connected", style: "bg-[#84CEC3]/30 text-[#0F5F55] border-[#2E9E8E]" },
  reconnect: { label: "Reconnect needed", style: "bg-[#FFF1D6] text-[#8A5300] border-[#F5B54A]" },
  off: { label: "Disconnected", style: "bg-slate-100 text-slate-600 border-slate-300" },
};

const pillFor = (account) =>
  account.is_connected ? PILL.connected : account.needs_reconnect ? PILL.reconnect : PILL.off;

/** One connected inbox: status pill, last import, and a button that re-reads its sync status. */
const GmailAccountRow = ({ account }) => {
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [check, setCheck] = useState({ busy: false, error: null, done: false });
  const pill = pillFor(account);

  useEffect(() => {
    const controller = new AbortController();
    getGmailSyncHistory(account.gmail_email, { signal: controller.signal })
      .then(setInfo)
      .catch(() => !controller.signal.aborted && setLoadError(true));
    return () => controller.abort();
  }, [account.gmail_email]);

  const handleCheck = async () => {
    setCheck({ busy: true, error: null, done: false });
    try {
      setInfo(await checkNewEmails(account.gmail_email));
      setLoadError(false);
      setCheck({ busy: false, error: null, done: true });
    } catch (error) {
      setCheck({ busy: false, error, done: false });
    }
  };

  // Until the sync details load (or if they fail), fall back to what the status list already knows.
  const detail = info
    ? describeSync(info)
    : account.needs_reconnect || !account.is_connected
      ? account.status_message
      : loadError
        ? "Sync details aren't available right now."
        : "Loading sync details…";

  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-slate-300 bg-white font-bold text-red-600"
        >
          G
        </span>
        <div className="min-w-0 flex-1">
          <div className="break-all font-semibold text-slate-900">{account.gmail_email}</div>
          <div className="text-sm text-slate-500">{detail}</div>
        </div>
        <span className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${pill.style}`}>
          {pill.label}
        </span>
      </div>

      {account.is_connected && (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 pl-12">
          <button
            type="button"
            onClick={handleCheck}
            disabled={check.busy}
            className="rounded-lg border border-blue-600 px-3 py-1.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {check.busy ? "Checking…" : "Check sync status"}
          </button>
          {check.done && !isInactive(info) && (
            <span role="status" className="text-sm text-[#0F5F55]">
              Checked just now.
            </span>
          )}
          {check.done && isInactive(info) && (
            <span role="status" className="text-sm text-[#8A5300]">
              This Gmail isn&rsquo;t syncing right now.
            </span>
          )}
          {check.error && (
            <span role="alert" className="text-sm text-red-700">
              {check.error.message}
            </span>
          )}
        </div>
      )}
    </li>
  );
};

export default GmailAccountRow;
