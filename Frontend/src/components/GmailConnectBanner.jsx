import { useEffect, useState } from "react";
import { Mail, X } from "lucide-react";
import { getGmailState } from "../api/gmailClient";
import { shouldShowGmailPrompt } from "../utils/gmailStatus";
import { trackEvent } from "../utils/analytics";

const dismissKey = () => `gmail_prompt_dismissed_${localStorage.getItem("fk_user_id") || "anon"}`;

// A gentle, dismissible invitation on the home page to connect Gmail so eReceipts are found
// automatically. It only appears once the backend can answer the status call, and it comes back
// at most once a month if dismissed. Connecting happens in the Integrations window.
const GmailConnectBanner = ({ onConnect }) => {
  const [show, setShow] = useState(false);

  // Gmail is connected, but Google needs a click to renew access (see useGmailAutoImport).
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    const st = getGmailState();
    let dismissedAt = null;
    try {
      dismissedAt = Number(localStorage.getItem(dismissKey())) || null;
    } catch {
      /* storage unavailable */
    }
    if (shouldShowGmailPrompt({ status: { available: st.configured, connected: st.connected }, dismissedAt })) {
      setShow(true);
      trackEvent("gmail_prompt_shown");
    }
    const onNeedsAuth = (e) => setNeedsAuth(!!e.detail);
    // Connecting (in the Integrations window) starts a check: the invitation is no longer needed.
    const onConnected = () => {
      if (getGmailState().connected) setShow(false);
    };
    window.addEventListener("cat:gmail-needs-auth", onNeedsAuth);
    window.addEventListener("cat:gmail-scan-now", onConnected);
    return () => {
      window.removeEventListener("cat:gmail-needs-auth", onNeedsAuth);
      window.removeEventListener("cat:gmail-scan-now", onConnected);
    };
  }, []);

  if (needsAuth) {
    return (
      <aside aria-label="Check Gmail" className="mx-3 sm:mx-4 md:mx-6 mb-3 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3">
        <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full bg-white text-blue-700 inline-flex items-center justify-center shadow-sm">
          <Mail size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[#14203f]">Check Gmail for new receipts</p>
          <p className="text-xs text-slate-600">Google needs a quick tap to renew access before we can look for new receipts.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            trackEvent("gmail_check_gmail_clicked");
            window.dispatchEvent(new CustomEvent("cat:gmail-scan-now"));
          }}
          className="m-0 shrink-0 h-10 px-4 rounded-xl bg-[#14203f] text-sm font-semibold text-white hover:bg-[#1d2d57] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          Check Gmail
        </button>
      </aside>
    );
  }

  if (!show) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(dismissKey(), String(Date.now()));
    } catch {
      /* storage unavailable: it may show again next visit */
    }
    trackEvent("gmail_prompt_dismissed");
    setShow(false);
  };

  return (
    <aside
      aria-label="Connect Gmail"
      className="mx-3 sm:mx-4 md:mx-6 mb-3 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3"
    >
      <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full bg-white text-blue-700 inline-flex items-center justify-center shadow-sm">
        <Mail size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-[#14203f]">Get your eReceipts automatically</p>
        <p className="text-xs text-slate-600">Connect Gmail (read-only) and we'll find receipts in your inbox and add them for you.</p>
      </div>
      <button
        type="button"
        onClick={() => {
          trackEvent("gmail_prompt_connect_clicked");
          onConnect();
        }}
        className="m-0 shrink-0 h-10 px-4 rounded-xl bg-[#14203f] text-sm font-semibold text-white hover:bg-[#1d2d57] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        Connect
      </button>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Not now"
        title="Not now"
        className="m-0 p-0 shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-full text-slate-400 hover:bg-white hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X size={16} />
      </button>
    </aside>
  );
};

export default GmailConnectBanner;
