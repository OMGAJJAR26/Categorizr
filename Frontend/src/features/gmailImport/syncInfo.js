// Turns a Gmail sync reply (getGmailSyncHistory / checkNewEmails) into text for the screen.

/** "2026-12-04 04:40:18" -> "Dec 4, 2026". Anything unreadable is shown as it came. */
export const formatSyncDate = (value) => {
  const date = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

/** One line about the last import of an account. */
export const describeSync = (info) => {
  if (!info || info.account_exists === false) return "This Gmail isn't connected yet.";
  if (info.gmail_status === 0) return "Disconnected.";
  if (info.gmail_status === 2) return "The Gmail permission expired. Connect this Gmail again.";
  if (info.is_first_sync || !info.last_successful_sync_at) return "No import has finished yet.";
  return `Last import ${formatSyncDate(info.last_successful_sync_at)}`;
};

/** True when the backend says this account is not syncing (disconnected or expired). */
export const isInactive = (info) =>
  Boolean(info) && (info.is_active === false || info.gmail_status === 0 || info.gmail_status === 2);
