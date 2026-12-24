import { useEffect } from "react";
import { Link } from "react-router-dom";
import { MARKETING_SITE_URL } from "../../utils/siteUrls";
import FontLogo from "../../assets/categorizrLogoOnLight.png";
import AuthNotice from "./AuthNotice";
import { SignInBrand, SignUpBrand } from "./AuthBrandPanels";
import { AuthFooter } from "./AuthFormParts";
import "./authDesign.css";

// Shared frame of the Sign In (/login) and Sign Up (/signup) pages: a "Back to Categorizr"
// button, and one card with a fixed brand panel on the left (hidden under 900px) and the
// tabs, any message, the form and the footer on the right. `active` says which tab is open;
// each tab is its own route, so the tabs are links.
const AuthPageLayout = ({ active = "login", children }) => {
  const isSignup = active === "signup";

  useEffect(() => {
    const previous = document.title;
    document.title = `${isSignup ? "Get started" : "Sign in"} · Categorizr`;
    return () => {
      document.title = previous;
    };
  }, [isSignup]);

  return (
    <div className="a2-root">
      <header className="a2-header">
        <a className="a2-back" href={MARKETING_SITE_URL}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Categorizr
        </a>
      </header>

      <main className="a2-main">
        <div className="a2-shell">
          <section className="a2-brand">
            {isSignup ? <SignUpBrand /> : <SignInBrand />}
          </section>

          <section className="a2-formside">
            <img className="a2-logo" src={FontLogo} alt="Categorizr" />

            <nav className="a2-tabs" aria-label="Account">
              <Link to="/login" aria-current={isSignup ? undefined : "page"}>
                Sign in
              </Link>
              <Link to="/signup" aria-current={isSignup ? "page" : undefined}>
                Get started
              </Link>
            </nav>

            <AuthNotice />
            {children}
            <AuthFooter />
          </section>
        </div>
      </main>
    </div>
  );
};

export default AuthPageLayout;
