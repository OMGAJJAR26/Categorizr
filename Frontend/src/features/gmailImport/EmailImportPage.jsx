import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import FeaturePage from "../shared/FeaturePage";
import ErrorNotice from "../shared/ErrorNotice";
import { getGmailConnectionStatus } from "./gmailSyncApi";

const PILL = {
  connected: { label: "Connected", style: "bg-[#84CEC3]/30 text-[#0F5F55] border-[#2E9E8E]" },
  reconnect: { label: "Reconnect needed", style: "bg-[#FFF1D6] text-[#8A5300] border-[#F5B54A]" },
  off: { label: "Disconnected", style: "bg-slate-100 text-slate-600 border-slate-300" },
};

const pillFor = (account) =>
  account.is_connected ? PILL.connected : account.needs_reconnect ? PILL.reconnect : PILL.off;

const lastSync = (value) => {
  if (!value) return "Not synced yet";
  const date = new Date(value.replace(" ", "T"));
  return Number.isNaN(date.getTime())
    ? `Last synced ${value}`
    : `Last synced ${date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
};

// Shows which Gmail accounts are connected (read-only). Connecting a Gmail account isn't built
// yet: it needs a Google sign-in that returns a refresh token, which we don't have.
const EmailImportPage = () => {
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading", data: null, error: null });
    getGmailConnectionStatus({ signal: controller.signal })
      .then((data) => setState({ status: "ready", data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setState({ status: "error", data: null, error });
      });
    return () => controller.abort();
  }, [reloadKey]);

  const accounts = state.data?.accounts ?? [];

  return (
    <FeaturePage title="Email Import">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Connected inboxes</h2>

      {state.status === "loading" && (
        <p role="status" className="py-6 text-center text-sm text-slate-500">
          Checking your Gmail connection…
        </p>
      )}
      {state.status === "error" && (
        <ErrorNotice error={state.error} onRetry={() => setReloadKey((n) => n + 1)} />
      )}

      {state.status === "ready" && (
        <>
          {accounts.length === 0 ? (
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="font-semibold text-slate-900">Gmail</div>
              <p className="text-sm text-slate-500">{state.data.message}</p>
            </section>
          ) : (
            <ul className="flex flex-col gap-2">
              {accounts.map((account) => {
                const pill = pillFor(account);
                return (
                  <li
                    key={account.gmail_email}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-slate-300 bg-white font-bold text-red-600"
                    >
                      G
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="break-all font-semibold text-slate-900">{account.gmail_email}</div>
                      <div className="text-sm text-slate-500">
                        {account.needs_reconnect || !account.is_connected
                          ? account.status_message
                          : lastSync(account.last_successful_sync_at)}
                      </div>
                    </div>
                    <span className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${pill.style}`}>
                      {pill.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <button
            type="button"
            disabled
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white opacity-50"
          >
            {accounts.length ? "Connect another Gmail" : "Connect Gmail"}
          </button>
          <p className="mt-1 text-xs text-slate-500">Connecting a Gmail account isn&rsquo;t available yet.</p>
        </>
      )}

      <p className="mt-4 text-sm text-slate-500">
        Receipts found in your Gmail will be added automatically once connecting is available. You can still forward
        receipts to your @categorizr.com address.
      </p>
      <p className="mt-2 text-sm">
        <Link to="/settings" className="text-blue-600 underline">
          Back to Settings
        </Link>
      </p>
    </FeaturePage>
  );
};

export default EmailImportPage;
