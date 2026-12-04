// How long a signed-in user can stay idle, and what the login screen remembers.
//
//  - Default: signed out after 30 minutes without activity.
//  - "Keep me signed in on this device": signed out after 30 days without activity.
//  - "Remember me": only the username/email the user typed is kept on this device, so the
//    login field is pre-filled. The password is never stored.
//
// "Activity" is any click, key press, scroll, touch or mouse move in any open tab. The time of
// the last activity is kept in localStorage (not just in a timer), so the limit still applies
// after the tab was closed, the computer slept, or a second tab was in use.
//
// The server's own token may expire sooner; when it does, DataContext signs the user out.

export const IDLE_LIMIT_MS = 30 * 60 * 1000; // 30 minutes
export const KEEP_SIGNED_IN_LIMIT_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const KEEP_KEY = "cat_keep_signed_in";
const ACTIVITY_KEY = "cat_last_activity";
export const REMEMBERED_USERNAME_KEY = "cat_remembered_username";

const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: the app still works, the limits just apply per tab */
  }
};
const remove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
};

export const isKeepSignedIn = () => read(KEEP_KEY) === "1";

export const setKeepSignedIn = (on) => {
  if (on) write(KEEP_KEY, "1");
  else remove(KEEP_KEY);
};

export const sessionLimitMs = () => (isKeepSignedIn() ? KEEP_SIGNED_IN_LIMIT_MS : IDLE_LIMIT_MS);

export const markActivity = (now = Date.now()) => write(ACTIVITY_KEY, String(now));

export const lastActivityMs = () => {
  const n = Number(read(ACTIVITY_KEY));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// Milliseconds left before the idle limit ends the session. A login with no activity record
// yet (signed in before this feature existed) starts its clock now.
export const idleTimeLeftMs = (now = Date.now()) => {
  const last = lastActivityMs();
  if (!last) {
    markActivity(now);
    return sessionLimitMs();
  }
  return last + sessionLimitMs() - now;
};

export const isIdleExpired = (now = Date.now()) => idleTimeLeftMs(now) <= 0;

// setTimeout stores its delay in 32 bits, so anything over ~24.8 days fires at once. Wait in
// slices of at most 6 hours and re-check the clock after each.
export const MAX_TIMER_SLICE_MS = 6 * 60 * 60 * 1000;
export const nextCheckDelayMs = (leftMs) => Math.max(1000, Math.min(leftMs, MAX_TIMER_SLICE_MS));

// What the "signed out" notice should say.
export const idleNotice = () =>
  isKeepSignedIn()
    ? { title: "You have been signed out", subtitle: "You were inactive for 30 days. Please log in again." }
    : { title: "You have been signed out", subtitle: "You were inactive for 30 minutes. Please log in again." };

// ── Remembered username ─────────────────────────────────────────────────────────────────

export const getRememberedUsername = () => (read(REMEMBERED_USERNAME_KEY) || "").trim();

export const setRememberedUsername = (name) => {
  const clean = String(name ?? "").trim();
  if (clean) write(REMEMBERED_USERNAME_KEY, clean);
  else remove(REMEMBERED_USERNAME_KEY);
};

export const clearRememberedUsername = () => remove(REMEMBERED_USERNAME_KEY);

// Decide what to do with the remembered username after a successful sign-in.
export const applyRememberChoice = (remember, userName) => {
  if (remember) setRememberedUsername(userName);
  else clearRememberedUsername();
};
