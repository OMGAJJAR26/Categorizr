import { MARKETING_SITE_URL } from "../../utils/siteUrls";

// Small building blocks shared by the Sign In and Sign Up forms. All styling lives in
// authDesign.css (classes starting with `a2-`).

export const authInputClass = "a2-input";
// `has-eye-toggle` (see index.css) hides the browser's own reveal / autofill icons that
// would otherwise draw on top of the eye.
export const authPasswordInputClass = "a2-input a2-has-eye has-eye-toggle";
export const authErrorClass = "a2-error";

export const AuthLabel = ({ htmlFor, children }) => (
  <label className="a2-label" htmlFor={htmlFor}>
    {children}
  </label>
);

// The "Forgot …?" link under a field. It opens a popup, so it is a button that looks like
// the design's link.
export const AuthTextLink = ({ onClick, children }) => (
  <div className="a2-fl">
    <button type="button" className="a2-linkbtn" onClick={onClick}>
      {children}
    </button>
  </div>
);

export const AuthPrimaryButton = ({ type = "submit", onClick, children }) => (
  <button type={type} onClick={onClick} className="a2-btn">
    {children}
  </button>
);

const iconProps = {
  width: 22,
  height: 22,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export const AuthPasswordToggle = ({ showPassword, onToggle }) => (
  <button
    type="button"
    className="a2-eye"
    onClick={onToggle}
    aria-label={showPassword ? "Hide password" : "Show password"}
  >
    <svg {...iconProps}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {showPassword && <path d="M3 3l18 18" />}
    </svg>
  </button>
);

// The red message above the form when the server turns a sign-in down.
export const AuthErrorBanner = ({ title, subtitle }) => (
  <div role="alert" className="a2-banner">
    <p>
      <strong>{title}</strong>
    </p>
    {subtitle && <p>{subtitle}</p>}
  </div>
);

export const AuthFooter = () => (
  <p className="a2-fine">
    Having trouble signing in?{" "}
    <a
      href={`${MARKETING_SITE_URL}#contactus`}
      target="_blank"
      rel="noopener noreferrer"
    >
      Contact Customer Care
    </a>
    <br />
    By continuing, you agree to our{" "}
    <a
      href={`${MARKETING_SITE_URL}privacy-policy/`}
      target="_blank"
      rel="noopener noreferrer"
    >
      Privacy Policy
    </a>
  </p>
);
