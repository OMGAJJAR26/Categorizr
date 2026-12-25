import { Link } from "react-router-dom";
import { isSessionError } from "./apiRequest";

/** An error from one of the APIs, with a retry button (or a sign-in link when the session expired). */
const ErrorNotice = ({ error, onRetry }) => (
  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
    <p>{error?.message || "Something went wrong. Please try again."}</p>
    <div className="mt-2 flex gap-3 font-semibold">
      {isSessionError(error) ? (
        <Link to="/login" className="underline">
          Sign in again
        </Link>
      ) : (
        onRetry && (
          <button type="button" onClick={onRetry} className="underline">
            Try again
          </button>
        )
      )}
    </div>
  </div>
);

export default ErrorNotice;
