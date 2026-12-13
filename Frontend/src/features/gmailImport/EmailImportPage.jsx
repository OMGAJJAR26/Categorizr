import { useEffect, useRef, useState } from "react";
import FeaturePage from "../shared/FeaturePage";
import { mockGmailScan } from "../../mocks/statementsMock";

const SCAN_MS = 2200;

const Switch = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative h-6 w-11 flex-none rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${
      checked ? "bg-blue-600" : "bg-slate-300"
    }`}
  >
    <span
      className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
        checked ? "translate-x-5" : ""
      }`}
    />
  </button>
);

// UI only: "connecting" and "scanning" are timers, and the numbers come from the mock file.
// Nothing is sent to Google or to our servers.
const EmailImportPage = () => {
  const { email, months, found, duplicatesSkipped } = mockGmailScan;
  const [phase, setPhase] = useState("off"); // "off" | "scanning" | "done"
  const [filled, setFilled] = useState(false); // drives the progress bar's CSS transition
  const timers = useRef([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const handleToggle = (on) => {
    clearTimers();
    setFilled(false);
    if (!on) {
      setPhase("off");
      return;
    }
    setPhase("scanning");
    // Let the empty bar render first so it animates up to full.
    timers.current.push(setTimeout(() => setFilled(true), 50));
    timers.current.push(setTimeout(() => setPhase("done"), SCAN_MS + 50));
  };

  const connected = phase !== "off";

  return (
    <FeaturePage title="Email Import (Gmail)">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Connected inboxes</h2>
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 flex-none items-center justify-center rounded-md border border-slate-300 bg-white font-bold text-red-600"
          >
            G
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-slate-900">Gmail</div>
            <div className="break-words text-sm text-slate-500">
              {connected ? `${email} · Google sign-in done` : "Not connected"}
            </div>
          </div>
          <Switch checked={connected} onChange={handleToggle} label="Connect Gmail" />
        </div>

        {connected && (
          <div className="mt-4" aria-live="polite">
            <p className="text-sm text-slate-700">
              {phase === "scanning"
                ? `Scanning last ${months} months…`
                : `${found} receipts found, ${duplicatesSkipped} duplicates skipped`}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-blue-500 ease-linear motion-reduce:transition-none"
                style={{
                  width: phase === "done" || filled ? "100%" : "0%",
                  transitionProperty: "width",
                  transitionDuration: phase === "done" ? "0s" : `${SCAN_MS}ms`,
                }}
              />
            </div>
          </div>
        )}
      </section>

      <p className="mt-4 text-sm text-slate-500">
        Found receipts go to Needs Review, labelled &quot;Auto-Imported&quot;. You can still forward receipts to your
        @categorizr.com address.
      </p>
    </FeaturePage>
  );
};

export default EmailImportPage;
