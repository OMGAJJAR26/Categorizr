import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FeaturePage from "../shared/FeaturePage";
import ErrorNotice from "../shared/ErrorNotice";
import { connectGmailWithCode, getGmailConnectionStatus } from "./gmailSyncApi";
import { isQuietGoogleError, loadGoogleScript, requestGoogleCode } from "./googleSignIn";

// Public Google OAuth client ID (not a secret). Must be the same client the backend uses.
const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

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

// Shows which Gmail accounts are connected, and connects another with Google sign-in. The browser
// only gets a one-time code from Google and hands it to the backend, which does the rest.
const EmailImportPage = () => {
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [connect, setConnect] = useState({ busy: false, error: null, done: false });
  const [googleReady, setGoogleReady] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Load Google's library ahead of the click: a popup only opens if the click opens it straight away.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    loadGoogleScript()
      .then(() => mounted.current && setGoogleReady(true))
      .catch(() => {});
  }, []);

  const handleConnect = async () => {
    setConnect({ busy: true, error: null, done: false });
    try {
      const code = await requestGoogleCode(GOOGLE_CLIENT_ID);
      await connectGmailWithCode(code);
      if (!mounted.current) return;
      setConnect({ busy: false, error: null, done: true });
      setReloadKey((n) => n + 1); // reload the list with getGmailConnectionStatus
    } catch (error) {
      if (!mounted.current) return;
      // Closing the window is the user's choice, so it only resets the button.
      setConnect({ busy: false, error: isQuietGoogleError(error) ? null : error, done: false });
    }
  };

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
            onClick={handleConnect}
            disabled={!GOOGLE_CLIENT_ID || !googleReady || connect.busy}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {connect.busy ? "Connecting…" : accounts.length ? "Connect another Gmail" : "Connect Gmail"}
          </button>
          {!GOOGLE_CLIENT_ID && (
            <p className="mt-1 text-xs text-slate-500">
              Connecting Gmail isn&rsquo;t set up yet. The Google client ID is missing.
            </p>
          )}
          {connect.done && (
            <p role="status" className="mt-2 text-sm font-medium text-[#0F5F55]">
              Gmail connected.
            </p>
          )}
          {connect.error && (
            <div className="mt-2">
              <ErrorNotice error={connect.error} onRetry={handleConnect} />
            </div>
          )}
        </>
      )}

      <p className="mt-4 text-sm text-slate-500">
        Connect your Gmail so receipts that arrive in your inbox can be found. You can also forward receipts to your
        @categorizr.com address.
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
