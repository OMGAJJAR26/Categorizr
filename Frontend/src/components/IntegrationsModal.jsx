import { useState, useEffect } from "react";
import { Mail } from "lucide-react";
import { NODE_API_URL } from "../api/Axios";
import SimpleAlertModal from "./SimpleAlertModal";
import { getFkUserId, clearQbLinkedReceipts } from "../utils/qbStorage";
import { trackEvent } from "../utils/analytics";
import { connectGmail, disconnectGmail, getGmailState } from "../api/gmailClient";

const PRIVACY_URL = "https://categorizr.com/privacy-policy/";

const SAGE_APP_URL = "https://www.sageone.com/";
const XERO_APP_URL = "https://go.xero.com/";
// Canonical "open QuickBooks" landing for each environment. /app/homepage always
// resolves to the user's active company (or Intuit login), unlike deep paths that
// need company context and can show a blank/"unable to reach" page.
const QB_SANDBOX_OPEN_URL = "https://app.sandbox.qbo.intuit.com/app/homepage";
const QB_PRODUCTION_OPEN_URL = "https://app.qbo.intuit.com/app/homepage";

// Sign-up entry points for users who don't have a QuickBooks account yet.
// US and Canada QuickBooks are separate — send the user to the right one.
const QB_SIGNUP_US_URL = "https://quickbooks.intuit.com/signup/";
const QB_SIGNUP_CA_URL = "https://quickbooks.intuit.com/ca/pricing/";

const providers = [
  {
    id: "quickbooks",
    name: "QuickBooks Online",
    description: "Small business accounting software.",
    connectable: true,
  },
  {
    id: "sage-bc",
    name: "Sage",
    description: "Sage Business Cloud Accounting.",
    connectable: false,
    comingSoon: true,
  },
  {
    id: "xero",
    name: "Xero",
    description: "Beautiful accounting software.",
    connectable: false,
    comingSoon: true,
  },
  {
    id: "sage-intacct",
    name: "Sage Intacct",
    description: "Cloud financial management.",
    connectable: false,
    comingSoon: true,
  },
  {
    id: "freshbooks-classic",
    name: "FreshBooks Classic",
    description: "Accounting made for you.",
    connectable: false,
    comingSoon: true,
  },
];

const getConnectUrl = (id) => {
  switch (id) {
    case "quickbooks":
      return `${NODE_API_URL}/api/integrations/quickbooks/connect?fk_user_id=${encodeURIComponent(getFkUserId())}&return_url=${encodeURIComponent(window.location.origin)}`;
    case "xero":
      return `${NODE_API_URL}/api/integrations/xero/connect`;
    case "sage-bc":
      // For now, open Sage directly instead of a backend OAuth route
      return SAGE_APP_URL;
    case "freshbooks-classic":
      return `${NODE_API_URL}/api/integrations/freshbooks-classic/connect`;
    default:
      return "#";
  }
};

const IntegrationsModal = ({ open, onClose, onQuickBooksDisconnected }) => {
  const [alertMsg, setAlertMsg] = useState(null);
  const [quickbooksConnected, setQuickbooksConnected] = useState(false);
  const [quickbooksRealmId, setQuickbooksRealmId] = useState(null);
  const [quickbooksAppUrl, setQuickbooksAppUrl] = useState(QB_SANDBOX_OPEN_URL);
  const [quickbooksLoading, setQuickbooksLoading] = useState(false);
  // Gmail (read-only) for finding eReceipts, read straight from the browser. `available` is false
  // until the site has its Google client id.
  const [gmail, setGmail] = useState({ available: false, connected: false, email: "", lastScanAt: null });
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailConsent, setGmailConsent] = useState(false);
  const [xeroConnected, setXeroConnected] = useState(false);
  const [xeroLoading, setXeroLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const fetchQuickBooksStatus = async () => {
      setQuickbooksLoading(true);
      try {
        const res = await fetch(`${NODE_API_URL}/api/integrations/quickbooks/status?fk_user_id=${encodeURIComponent(getFkUserId())}`);
        const data = await res.json();
        if (data.success && data.connected) {
          setQuickbooksConnected(true);
          setQuickbooksRealmId(data.realmId || null);
          setQuickbooksAppUrl(
            data.appUrl ||
              (data.environment === "production" ? QB_PRODUCTION_OPEN_URL : QB_SANDBOX_OPEN_URL)
          );
        } else {
          setQuickbooksConnected(false);
          setQuickbooksRealmId(null);
        }
      } catch {
        setQuickbooksConnected(false);
        setQuickbooksRealmId(null);
      } finally {
        setQuickbooksLoading(false);
      }
    };
    const fetchXeroStatus = async () => {
      setXeroLoading(true);
      try {
        const res = await fetch(`${NODE_API_URL}/api/integrations/xero/status`);
        const data = await res.json();
        if (data.success && data.connected) {
          setXeroConnected(true);
        } else {
          setXeroConnected(false);
        }
      } catch {
        setXeroConnected(false);
      } finally {
        setXeroLoading(false);
      }
    };
    fetchQuickBooksStatus();
    fetchXeroStatus();
  }, [open]);

  const readGmail = () => {
    const st = getGmailState();
    setGmail({ available: st.configured, connected: st.connected, email: st.email, lastScanAt: st.lastScanAt });
  };

  useEffect(() => {
    if (!open) return;
    setGmailConsent(false);
    readGmail();
  }, [open]);

  const handleGmailContinue = async () => {
    if (!getFkUserId()) {
      setAlertMsg("Please log in again before connecting Gmail.");
      return;
    }
    trackEvent("gmail_connect_started");
    setGmailLoading(true);
    // Google's own window asks for read-only access.
    const result = await connectGmail();
    setGmailLoading(false);
    if (!result.ok) {
      setAlertMsg(result.error);
      return;
    }
    trackEvent("gmail_connected");
    setGmailConsent(false);
    readGmail();
    window.dispatchEvent(new CustomEvent("cat:gmail-scan-now")); // look for receipts right away
  };

  // Ask the home page to look for new receipt emails right now.
  const handleGmailCheckNow = () => {
    trackEvent("gmail_check_now");
    window.dispatchEvent(new CustomEvent("cat:gmail-scan-now"));
    setGmailLoading(true);
    // The check runs on the home page; read "last checked" again a moment later.
    setTimeout(() => {
      readGmail();
      setGmailLoading(false);
    }, 6000);
  };

  const handleGmailDisconnect = async () => {
    if (!window.confirm("Disconnect Gmail? Categorizr will stop looking for receipts in your inbox. Receipts already added stay in your account.")) {
      return;
    }
    setGmailLoading(true);
    const result = await disconnectGmail();
    setGmailLoading(false);
    trackEvent("integration_disconnected", { provider: "gmail" });
    readGmail();
    if (!result.revoked) {
      setAlertMsg("Gmail is disconnected here. To remove Categorizr's access completely, open your Google Account > Security > Third-party access and remove Categorizr.");
    }
  };

  const handleConnect = (provider) => {
    if (!provider.connectable) return;
    if (provider.id === "quickbooks" && !getFkUserId()) {
      setAlertMsg("Please log in again before connecting QuickBooks.");
      return;
    }
    const url = getConnectUrl(provider.id);
    trackEvent("integration_connect_clicked", { provider: provider.id });
      if (url && url !== "#") {
      // For OAuth-based integrations (QuickBooks, Xero, FreshBooks), redirect
      // the current tab so that the callback returns to the same Categorizr tab.
      if (url.includes("/api/integrations/")) {
        window.location.href = url;
      } else {
        // For pure external links like Sage UI, keep opening a new tab.
        window.open(url, "_blank", "noopener,noreferrer");
      }
    }
  };

  const handleOpenQuickBooks = () => {
    const url = quickbooksAppUrl || QB_SANDBOX_OPEN_URL;
    // Anchor-click opens a new tab more reliably than window.open (which some
    // popup blockers suppress even inside a click handler). Fall back to
    // navigating the current tab if the new tab is blocked outright.
    try {
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      const win = window.open(url, "_blank", "noopener,noreferrer");
      if (!win) window.location.href = url;
    }
  };

  const handleOpenXero = () => {
    window.open(XERO_APP_URL, "_blank", "noopener,noreferrer");
  };

  const handleDisconnectQuickBooks = async () => {
    if (!window.confirm("Are you sure you want to disconnect QuickBooks? You can reconnect anytime.")) {
      return;
    }
    
    setQuickbooksLoading(true);
    try {
      const url = `${NODE_API_URL}/api/integrations/quickbooks/disconnect?fk_user_id=${encodeURIComponent(getFkUserId())}`;
      const res = await fetch(url, { method: "DELETE" });
      const data = await res.json();
      
      if (data.success) {
        trackEvent("integration_disconnected", { provider: "quickbooks" });
        setQuickbooksConnected(false);
        setQuickbooksRealmId(null);
        clearQbLinkedReceipts();
        onQuickBooksDisconnected?.();
      } else {
        setAlertMsg(data.error || "Failed to disconnect QuickBooks");
      }
    } catch (err) {
      console.error("Disconnect error:", err);
      setAlertMsg("Failed to disconnect QuickBooks. Please try again.");
    } finally {
      setQuickbooksLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="w-full max-w-sm rounded-3xl bg-[#f5f4ef] shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full transition-colors"
            style={{ backgroundColor: "#000000" }}
            aria-label="Close"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
          <h2 className="text-2xl font-semibold text-slate-900">Integrations</h2>
        </div>

        {/* Email receipts: Gmail, read-only */}
        <div className="px-4 pb-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Email Receipts</p>
        </div>
        <div className="px-4 pb-4">
          <div className="flex flex-col gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-left">
                <span aria-hidden="true" className="shrink-0 w-9 h-9 rounded-full bg-red-50 text-red-600 inline-flex items-center justify-center">
                  <Mail size={18} />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Gmail</p>
                  <p className="text-xs text-gray-500">Find eReceipts in your inbox automatically.</p>
                </div>
              </div>
              {gmailLoading ? (
                <span className="text-xs text-gray-400">Checking...</span>
              ) : !gmail.available ? (
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500 whitespace-nowrap">Coming soon</span>
              ) : gmail.connected ? (
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">Connected</span>
              ) : null}
            </div>

            {gmail.available && gmail.connected && (
              <>
                <p className="text-xs text-slate-600">
                  Connected as <strong className="font-semibold text-slate-800 break-all">{gmail.email || "your Gmail account"}</strong>
                  {gmail.lastScanAt ? ` · last checked ${new Date(gmail.lastScanAt * 1000).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : ""}
                </p>
                <p className="text-xs text-slate-500">
                  New receipts are added under Needs Review as “Auto-Imported” for you to check and save.
                </p>
                <button
                  type="button"
                  onClick={handleGmailCheckNow}
                  disabled={gmailLoading}
                  className="w-full rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Check for new receipts now
                </button>
                <button
                  type="button"
                  onClick={handleGmailDisconnect}
                  disabled={gmailLoading}
                  className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Disconnect Gmail
                </button>
              </>
            )}

            {gmail.available && !gmail.connected && !gmailConsent && (
              <button
                type="button"
                onClick={() => {
                  trackEvent("gmail_connect_clicked");
                  setGmailConsent(true);
                }}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-gray-50"
              >
                Connect Gmail
              </button>
            )}

            {gmail.available && !gmail.connected && gmailConsent && (
              <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <p className="mb-2 font-semibold text-slate-800">Before you continue</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li><strong>Read-only.</strong> Categorizr can read your email to find receipts. It can never send, delete or change anything in your Gmail.</li>
                  <li><strong>Only receipts are kept.</strong> Your email is read in this browser and only the receipts we find are added to your account; the rest of your email is not stored. You may need to tap “Check Gmail” now and then so Google can renew access.</li>
                  <li><strong>You're in control.</strong> Disconnect any time here, or remove access in your Google Account settings.</li>
                </ul>
                <p className="mt-2">
                  <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:underline">
                    Read our Privacy Policy
                  </a>
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setGmailConsent(false)}
                    className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleGmailContinue}
                    className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                  >
                    Continue to Google
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section label */}
        <div className="px-4 pb-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
            Business Accounting
          </p>
        </div>

        {alertMsg && <SimpleAlertModal message={alertMsg} onClose={() => setAlertMsg(null)} />}

        {/* Providers list */}
        <div className="px-4 pb-5 space-y-2">
          {providers.map((provider) => {
            const isQuickBooks = provider.id === "quickbooks";
            const isXero = provider.id === "xero";
            const isQBConnected = isQuickBooks && quickbooksConnected;
            const comingSoon = !!provider.comingSoon;
            const isXeroConnected = !comingSoon && isXero && xeroConnected;
            const isLoading = (isQuickBooks && quickbooksLoading) || (!comingSoon && isXero && xeroLoading);

            return (
              <div
                key={provider.id}
                className="flex flex-col gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div className="text-left">
                    <p className="text-sm font-semibold text-slate-900">
                      {provider.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {provider.description}
                    </p>
                  </div>
                  {comingSoon ? (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500 whitespace-nowrap">
                      Coming soon
                    </span>
                  ) : isLoading ? (
                    <span className="text-xs text-gray-400">Checking...</span>
                  ) : isQBConnected || isXeroConnected ? (
                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                      Connected
                    </span>
                  ) : (
                    <span className="text-lg text-gray-400">›</span>
                  )}
                </div>
                {isQuickBooks && quickbooksConnected && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleOpenQuickBooks}
                      className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Open QuickBooks
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectQuickBooks}
                      disabled={quickbooksLoading}
                      className="flex-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {quickbooksLoading ? "Disconnecting..." : "Disconnect"}
                    </button>
                  </div>
                )}
                {isXeroConnected && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleOpenXero}
                      className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
                    >
                      Open Xero
                    </button>
                  </div>
                )}
                {!isQBConnected && !isXeroConnected && provider.connectable && (
                  <button
                    type="button"
                    onClick={() => handleConnect(provider)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-gray-50"
                  >
                    Connect
                  </button>
                )}
                {isQuickBooks && !isQBConnected && (
                  <p className="mt-2 text-center text-xs text-slate-500">
                    New to QuickBooks?{" "}
                    <a
                      href={QB_SIGNUP_US_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-600 hover:underline"
                    >
                      Sign up (US)
                    </a>
                    <span className="mx-1 text-slate-300">|</span>
                    <a
                      href={QB_SIGNUP_CA_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-600 hover:underline"
                    >
                      Canada
                    </a>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default IntegrationsModal;