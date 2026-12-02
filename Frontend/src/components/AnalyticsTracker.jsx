import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { setAnalyticsUser, trackPageView } from "../utils/analytics";

// Reports a page view on every route change and keeps Google Analytics told which account
// (by internal id only) is signed in. Renders nothing.
const AnalyticsTracker = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    let userId = null;
    try {
      userId = localStorage.getItem("token") ? localStorage.getItem("fk_user_id") : null;
    } catch {
      /* storage unavailable */
    }
    setAnalyticsUser(userId);
    trackPageView(pathname);
  }, [pathname]);

  return null;
};

export default AnalyticsTracker;
