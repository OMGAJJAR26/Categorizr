// What the backend says about the user's Gmail connection. Pure, so it can be tested.
//
//   GET {NODE}/api/integrations/gmail/status?fk_user_id=...
//   -> { success: true, connected: true|false, email: "name@gmail.com", lastScanAt: 1796000000 }
//
// `available` is false when the backend cannot answer yet (end point missing, error body,
// not JSON): the app then hides the prompt and shows "Coming soon" instead of a Connect
// button that would lead nowhere.
export function readGmailStatus(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { available: false, connected: false, email: "", lastScanAt: null };
  }
  const answered = data.success === true || data.success === 1 || data.connected !== undefined;
  if (!answered || data.error) return { available: false, connected: false, email: "", lastScanAt: null };
  const connected = data.connected === true || data.connected === 1 || data.connected === "1";
  const last = Number(data.lastScanAt);
  return {
    available: true,
    connected,
    email: connected && typeof data.email === "string" ? data.email : "",
    lastScanAt: connected && Number.isFinite(last) && last > 0 ? last : null,
  };
}

// The banner on the home page: shown only when the backend is ready, the user has not
// connected, and they have not dismissed it in the last `days` days.
export function shouldShowGmailPrompt({ status, dismissedAt, now = Date.now(), days = 30 }) {
  if (!status?.available || status.connected) return false;
  if (!dismissedAt) return true;
  return now - Number(dismissedAt) > days * 86400000;
}
