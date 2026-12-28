import { useEffect, useState } from "react";
import { useData } from "../../context/DataContext";
import { rememberReceiptsBeforeImport } from "../receiptLabels/freshImports";
import { checkNewEmails, disconnectGmail, getGmailSyncHistory } from "./gmailSyncApi";
import { describeSync, isInactive } from "./syncInfo";
import { isScanFailed, isScanFinished, lastScanText, scanErrorText, scanPercent, scanProgressText, scanSummaryText } from "./scanModel";
import { useGmailScan } from "./useGmailScan";

const PILL = {
  connected: { label: "Connected", style: "bg-[#84CEC3]/30 text-[#0F5F55] border-[#2E9E8E]" },
  reconnect: { label: "Reconnect needed", style: "bg-[#FFF1D6] text-[#8A5300] border-[#F5B54A]" },
  off: { label: "Disconnected", style: "bg-slate-100 text-slate-600 border-slate-300" },
};

const pillFor = (account) =>
  account.is_connected ? PILL.connected : account.needs_reconnect ? PILL.reconnect : PILL.off;

// The on/off switch of the design's Email Import screen. On = connected.
export const GmailSwitch = ({ checked, disabled, onClick, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onClick}
    className="relative h-6 w-10 flex-none rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
  >
    <span
      aria-hidden="true"
      className={`absolute left-0.5 top-[5px] h-3.5 w-9 rounded-full transition-colors ${checked ? "bg-[#9FA8DA]" : "bg-[#C5CAE9]"}`}
    />
    <span
      aria-hidden="true"
      className={`absolute top-px h-[22px] w-[22px] rounded-full shadow transition-all ${
        checked ? "left-[18px] bg-[#161699]" : "left-0 bg-[#FAFAFA]"
      }`}
    />
  </button>
);

/** The design's progress bar: grey track, blue fill. */
const ScanBar = ({ percent }) => (
  <div
    role="progressbar"
    aria-label="Scan progress"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={percent}
    className="mt-2 h-1.5 overflow-hidden rounded-[3px] bg-[#E6E6E6]"
  >
    <div className="h-full bg-[#2979FF] transition-[width] duration-500" style={{ width: `${percent}%` }} />
  </div>
);

/**
 * One Gmail inbox, as in the design: the status, a switch (on = connected), a scan with its
 * progress bar and result. Turning the switch on connects with Google again; turning it off
 * disconnects after a confirm. `autoStart` begins a scan once, right after connecting.
 */
const GmailAccountRow = ({ account, onConnect, canConnect, onChanged, autoStart, onAutoStarted }) => {
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [check, setCheck] = useState({ busy: false, error: null, done: false });
  const [off, setOff] = useState({ asking: false, busy: false, error: null });
  const pill = pillFor(account);
  const email = account.gmail_email;

  const refreshInfo = () =>
    getGmailSyncHistory(email)
      .then(setInfo)
      .catch(() => {});

  const { silentRefreshData, receipts } = useData();

  // A finished scan that saved receipts: re-read the receipts so they show up in the list,
  // labelled Auto-Imported and in Needs Review.
  const handleScanDone = (done) => {
    refreshInfo();
    if (isScanFinished(done) && Number(done.receipts_found) > 0) {
      Promise.resolve(silentRefreshData(0)).catch(() => {});
    }
  };

  const scan = useGmailScan(email, { onDone: handleScanDone });

  // Remember what the receipts list shows now, so receipts the scan adds can slide in later.
  const startScanNow = () => {
    rememberReceiptsBeforeImport(receipts);
    scan.start();
  };
  const scanning = scan.phase === "starting" || scan.phase === "running";

  useEffect(() => {
    const controller = new AbortController();
    getGmailSyncHistory(email, { signal: controller.signal })
      .then(setInfo)
      .catch(() => !controller.signal.aborted && setLoadError(true));
    return () => controller.abort();
  }, [email]);

  useEffect(() => {
    if (!autoStart || !account.is_connected) return;
    startScanNow();
    onAutoStarted?.();
    // Only when autoStart turns on: `scan.start` changes as the scan moves along.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const handleCheck = async () => {
    setCheck({ busy: true, error: null, done: false });
    try {
      setInfo(await checkNewEmails(email));
      setLoadError(false);
      setCheck({ busy: false, error: null, done: true });
    } catch (error) {
      setCheck({ busy: false, error, done: false });
    }
  };

  const handleDisconnect = async () => {
    setOff({ asking: true, busy: true, error: null });
    try {
      await disconnectGmail(email);
      setOff({ asking: false, busy: false, error: null });
      onChanged?.();
    } catch (error) {
      setOff({ asking: true, busy: false, error });
    }
  };

  const handleSwitch = () => {
    if (account.is_connected) setOff({ asking: true, busy: false, error: null });
    else onConnect?.();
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
          <div className="break-all font-semibold text-slate-900">{email}</div>
          <div className="text-sm text-slate-500">{detail}</div>
        </div>
        <span className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${pill.style}`}>
          {pill.label}
        </span>
        <GmailSwitch
          checked={account.is_connected}
          disabled={off.busy || (!account.is_connected && !canConnect)}
          onClick={handleSwitch}
          label={`Gmail ${email}`}
        />
      </div>

      {off.asking && (
        <div role="alertdialog" aria-label="Disconnect Gmail" className="mt-3 rounded-lg bg-slate-50 p-3 pl-12">
          <p className="text-sm text-slate-700">
            Disconnect this Gmail? New receipts will stop being found. Receipts already imported are kept.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={off.busy}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:opacity-50"
            >
              {off.busy ? "Disconnecting…" : "Disconnect"}
            </button>
            <button
              type="button"
              onClick={() => setOff({ asking: false, busy: false, error: null })}
              disabled={off.busy}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
          {off.error && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {off.error.message}
            </p>
          )}
        </div>
      )}

      {account.is_connected && (
        <div className="mt-3 pl-12">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={startScanNow}
              disabled={scanning}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {scanning ? "Scanning…" : "Scan inbox"}
            </button>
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

          <div aria-live="polite" className="mt-2 text-sm">
            {scanning && (
              <>
                <div className="text-slate-700">{scanProgressText(scan.scan)}</div>
                <ScanBar percent={scanPercent(scan.scan)} />
              </>
            )}
            {scan.phase === "finished" && isScanFinished(scan.scan) && (
              <div className="font-medium text-[#0F5F55]">
                {scanSummaryText(scan.scan)}
                {scan.scan.has_more && " More emails are waiting. Scan again to read them."}
              </div>
            )}
            {scan.phase === "failed" && isScanFailed(scan.scan) && (
              <div role="alert" className="text-red-700">
                {scan.scan.message || "The scan could not finish. Please try again."}
              </div>
            )}
            {scan.phase === "idle" && scan.scan && !scan.error && (
              <div className="text-slate-500">{lastScanText(scan.scan)}</div>
            )}
            {scan.error && (
              <div role="alert" className="text-red-700">
                {scanErrorText(scan.error)}
              </div>
            )}
          </div>
        </div>
      )}
    </li>
  );
};

export default GmailAccountRow;
