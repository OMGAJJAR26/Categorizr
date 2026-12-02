import { NODE_API_URL } from "./Axios";
import { readGmailStatus } from "../utils/gmailStatus";
import { getFkUserId } from "../utils/qbStorage";

// Gmail (read-only) connection, handled by the Node service like the other integrations:
//   GET    /api/integrations/gmail/connect?fk_user_id=&return_url=   (redirects to Google)
//   GET    /api/integrations/gmail/status?fk_user_id=
//   DELETE /api/integrations/gmail/disconnect?fk_user_id=
const base = `${NODE_API_URL}/api/integrations/gmail`;
const uid = () => encodeURIComponent(getFkUserId());

export const gmailConnectUrl = () =>
  `${base}/connect?fk_user_id=${uid()}&return_url=${encodeURIComponent(window.location.origin)}`;

// { available, connected, email, lastScanAt }. `available` is false until the backend has it.
export async function getGmailStatus() {
  try {
    const res = await fetch(`${base}/status?fk_user_id=${uid()}`);
    if (!res.ok) return readGmailStatus(null);
    return readGmailStatus(await res.json());
  } catch {
    return readGmailStatus(null);
  }
}

// Resolves { ok, error }.
export async function disconnectGmail() {
  try {
    const res = await fetch(`${base}/disconnect?fk_user_id=${uid()}`, { method: "DELETE" });
    const data = await res.json();
    return data && data.success ? { ok: true } : { ok: false, error: data?.error || "Could not disconnect Gmail." };
  } catch {
    return { ok: false, error: "Could not disconnect Gmail. Please try again." };
  }
}
