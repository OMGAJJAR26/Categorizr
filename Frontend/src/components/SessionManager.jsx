// src/components/SessionManager.jsx
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { clearAuthLocalStorage } from "../utils/authStorage";
import { trackEvent } from "../utils/analytics";
import {
  idleNotice,
  idleTimeLeftMs,
  markActivity,
  nextCheckDelayMs,
} from "../utils/sessionPolicy";

// Signs the user out after a period without activity: 30 minutes, or 30 days when they ticked
// "Keep me signed in" (see utils/sessionPolicy.js). The time of the last activity lives in
// localStorage, so the limit still holds after the tab was closed, the computer slept, or
// the user worked in another tab.
const ACTIVITY_WRITE_EVERY_MS = 15 * 1000; // mouse moves fire constantly; save at most this often
const NO_TOKEN_CHECK_MS = 6 * 60 * 60 * 1000;

const SessionManager = ({ children }) => {
  const navigate = useNavigate();

  useEffect(() => {
    let timeoutId;
    let lastWrite = 0;

    const hasToken = () => !!localStorage.getItem("token");

    // Returns true when the session had run out and the user was sent to the login screen.
    const signOutIfIdle = () => {
      if (!hasToken() || idleTimeLeftMs() > 0) return false;
      const notice = idleNotice(); // read before the storage (and its "keep signed in" flag) is cleared
      trackEvent("session_expired");
      clearAuthLocalStorage();
      window.dispatchEvent(new CustomEvent("cat:session-expired"));
      navigate("/login", { replace: true, state: { notice } });
      return true;
    };

    const schedule = () => {
      clearTimeout(timeoutId);
      // Not signed in: nothing to time. Signing in announces itself with "cat:signed-in".
      const delay = hasToken() ? nextCheckDelayMs(idleTimeLeftMs()) : NO_TOKEN_CHECK_MS;
      timeoutId = setTimeout(check, delay);
    };

    function check() {
      if (!signOutIfIdle()) schedule();
    }

    const onActivity = () => {
      if (!hasToken()) return;
      const now = Date.now();
      if (now - lastWrite < ACTIVITY_WRITE_EVERY_MS) return;
      lastWrite = now;
      // Coming back after the limit (sleep, closed tab) must not revive the session.
      if (signOutIfIdle()) return;
      markActivity(now);
      schedule();
    };

    const onSignedIn = () => {
      lastWrite = Date.now();
      markActivity(lastWrite);
      schedule();
    };

    const activityEvents = [
      "mousemove",
      "keydown",
      "click",
      "scroll",
      "touchstart",
    ];

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") check();
    };

    activityEvents.forEach((event) =>
      window.addEventListener(event, onActivity, { passive: true })
    );
    window.addEventListener("cat:signed-in", onSignedIn);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    check();

    return () => {
      clearTimeout(timeoutId);
      activityEvents.forEach((event) =>
        window.removeEventListener(event, onActivity)
      );
      window.removeEventListener("cat:signed-in", onSignedIn);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [navigate]);

  return children;
};

export default SessionManager;
