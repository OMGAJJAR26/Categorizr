// Turns a Gmail scan reply (startScan / getScanStatus) into text and numbers for the screen.
import { formatSyncDate } from "./syncInfo.js";

export const isScanRunning = (scan) => scan?.status === "running";
export const isScanFinished = (scan) => scan?.status === "finished";
export const isScanFailed = (scan) => scan?.status === "failed";

/** 0 to 100 for the progress bar. */
export const scanPercent = (scan) => Math.max(0, Math.min(100, Number(scan?.percent) || 0));

/** What the scan is doing right now. The total is only known once the inbox list was read. */
export const scanProgressText = (scan) => {
  const total = Number(scan?.total_emails) || 0;
  if (!total) return "Scanning your inbox…";
  return `Scanning your inbox… ${Number(scan.processed_emails) || 0} of ${total} emails`;
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The result line. The server sends the text to show; the counts are only a fallback. */
export const scanSummaryText = (scan) => {
  if (scan?.summary) return scan.summary;
  const found = Number(scan?.receipts_found) || 0;
  const skipped = Number(scan?.duplicates_skipped) || 0;
  return `${plural(found, "receipt", "receipts")} found, ${plural(skipped, "duplicate", "duplicates")} skipped`;
};

/** A finished scan shown later, for example one the daily import made. */
export const lastScanText = (scan) => {
  const when = scan?.finished_at ? ` ${formatSyncDate(scan.finished_at)}` : "";
  return `Last scan${when}: ${scanSummaryText(scan)}`;
};

/** Why a scan could not start or continue, with the wait time when the server gave one. */
export const scanErrorText = (error) => {
  const message = error?.message || "The scan could not be started. Please try again.";
  const seconds = Number(error?.retryAfterSeconds) || 0;
  if (!seconds || /minute|second/i.test(message)) return message;
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `${message} Try again in about ${plural(minutes, "minute", "minutes")}.`;
};
