// Google sign-in for "Connect Gmail", using Google Identity Services' authorization-code flow in a
// popup. The page only ever receives a one-time `code`; the backend swaps it for the tokens with
// the Google client secret, which never reaches the browser.

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const GSI_URL = "https://accounts.google.com/gsi/client";

/** kind: "closed" | "blocked" | "denied" | "scope" | "failed" */
export class GoogleSignInError extends Error {
  constructor(kind) {
    super(GOOGLE_MESSAGES[kind] || GOOGLE_MESSAGES.failed);
    this.name = "GoogleSignInError";
    this.kind = kind in GOOGLE_MESSAGES ? kind : "failed";
  }
}

const GOOGLE_MESSAGES = {
  closed: "The Google sign-in window was closed before it finished. Click Connect Gmail to try again.",
  blocked: "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.",
  denied: "Gmail wasn't connected because access wasn't allowed. Connecting needs permission to read your Gmail.",
  scope: "Gmail wasn't connected because the permission to read your email wasn't ticked. Try again and allow it.",
  failed: "Google sign-in didn't work. Please try again.",
};

/** Closing the window is the user's choice, not a failure. */
export const isQuietGoogleError = (error) => error instanceof GoogleSignInError && error.kind === "closed";

/**
 * Turns Google's reply to the sign-in into the one-time code, or throws a GoogleSignInError.
 * `hasAllScopes(response)` says whether the Gmail permission was really granted (the user can
 * untick it on Google's screen).
 */
export const codeFromGoogleResponse = (response, hasAllScopes = () => true) => {
  if (response?.error) {
    if (response.error === "access_denied") throw new GoogleSignInError("denied");
    if (response.error === "popup_closed_by_user" || response.error === "popup_closed") throw new GoogleSignInError("closed");
    throw new GoogleSignInError("failed");
  }
  if (!response?.code) throw new GoogleSignInError("failed");
  if (!hasAllScopes(response)) throw new GoogleSignInError("scope");
  return response.code;
};

/** What Google's error_callback reports when the popup can't finish. */
export const kindFromPopupError = (error) =>
  error?.type === "popup_closed" ? "closed" : error?.type === "popup_failed_to_open" ? "blocked" : "failed";

let scriptPromise = null;

/** Loads Google's sign-in library once. It must be ready before the click that opens the popup. */
export const loadGoogleScript = () => {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = GSI_URL;
      tag.async = true;
      tag.onload = () => resolve();
      tag.onerror = () => {
        scriptPromise = null; // let a later visit try again
        tag.remove();
        reject(new GoogleSignInError("failed"));
      };
      document.head.appendChild(tag);
    });
  }
  return scriptPromise;
};

/**
 * Opens Google's sign-in popup and resolves with the one-time code. Call it straight from a click
 * (after loadGoogleScript has finished), or the browser will block the popup.
 */
export const requestGoogleCode = (clientId) =>
  new Promise((resolve, reject) => {
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) return reject(new GoogleSignInError("failed"));
    const client = oauth2.initCodeClient({
      client_id: clientId,
      scope: GMAIL_SCOPE,
      ux_mode: "popup",
      // Ask for a long-lived (offline) grant and show the consent screen every time, so Google
      // returns a refresh token the backend can keep using.
      access_type: "offline",
      prompt: "consent",
      callback: (response) => {
        try {
          resolve(codeFromGoogleResponse(response, (r) => oauth2.hasGrantedAllScopes?.(r, GMAIL_SCOPE) ?? true));
        } catch (error) {
          reject(error);
        }
      },
      error_callback: (error) => reject(new GoogleSignInError(kindFromPopupError(error))),
    });
    client.requestCode();
  });
