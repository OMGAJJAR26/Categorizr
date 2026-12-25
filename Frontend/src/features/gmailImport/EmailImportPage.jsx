import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import FeaturePage from "../shared/FeaturePage";
import ErrorNotice from "../shared/ErrorNotice";
import GmailAccountRow, { GmailSwitch } from "./GmailAccountRow";
import { connectGmailWithCode, getGmailConnectionStatus } from "./gmailSyncApi";
import { isQuietGoogleError, loadGoogleScript, requestGoogleCode } from "./googleSignIn";

// Public Google OAuth client ID (not a secret). Must be the same client the backend uses.
const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || "").trim();

// Shows which Gmail accounts are connected, and connects another with Google sign-in. The browser
// only gets a one-time code from Google and hands it to the backend, which does the rest.
const EmailImportPage = () => {
  const [state, setState] = useState({ status: "loading", data: null, error: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [connect, setConnect] = useState({ busy: false, error: null, done: false });
  const [googleReady, setGoogleReady] = useState(false);
  const [autoScanFor, setAutoScanFor] = useState(null);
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
      const connected = await connectGmailWithCode(code);
      if (!mounted.current) return;
      setAutoScanFor(connected.gmail_email || null); // like the design: connecting starts the first scan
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
  const connectDisabled = !GOOGLE_CLIENT_ID || !googleReady || connect.busy;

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
            <section className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-slate-300 bg-white font-bold text-red-600"
              >
                G
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-slate-900">Gmail</div>
                <p className="text-sm text-slate-500">{state.data.message || "Not connected"}</p>
              </div>
              <GmailSwitch
                checked={false}
                disabled={connectDisabled}
                onClick={handleConnect}
                label="Connect Gmail"
              />
            </section>
          ) : (
            <ul className="flex flex-col gap-2">
              {accounts.map((account) => (
                <GmailAccountRow
                  key={account.gmail_email}
                  account={account}
                  onConnect={handleConnect}
                  canConnect={!connectDisabled}
                  onChanged={() => setReloadKey((n) => n + 1)}
                  autoStart={account.gmail_email === autoScanFor}
                  onAutoStarted={() => setAutoScanFor(null)}
                />
              ))}
            </ul>
          )}
          {accounts.length > 0 && (
            <button
              type="button"
              onClick={handleConnect}
              disabled={connectDisabled}
              className="mt-4 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {connect.busy ? "Connecting…" : "Connect another Gmail"}
            </button>
          )}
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
        Found receipts go to Needs Review, labelled {'"Auto-Imported"'}. You can still forward receipts to your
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
