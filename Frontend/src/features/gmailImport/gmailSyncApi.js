// The Gmail Sync API. A success is the data itself (no `code`); a failure is only {code, message},
// usually with HTTP 200, so any `code` in the body means an error.
import { ApiError, apiRequest } from "../shared/apiRequest.js";

const call = async (path, options) => {
  const body = await apiRequest(`gmailsync/${path}`, options);
  if (!body || typeof body !== "object" || body.code) {
    throw new ApiError(body?.message || "Something went wrong. Please try again.", body?.code ?? "500");
  }
  return body;
};

/** Read-only: every Gmail account of the user and whether it is connected. */
export const getGmailConnectionStatus = (options) => call("getGmailConnectionStatus", options);

/**
 * Writes to the live backend: connects (or reconnects) a Gmail account. Sends only the one-time
 * Google code; the backend swaps it for the tokens. No redirect_uri is sent, so the backend uses
 * its default, "postmessage", which is what the Google popup sign-in needs.
 */
export const connectGmailWithCode = (code, options) =>
  call("connectGmailWithCode", { method: "POST", json: { code }, ...options });
